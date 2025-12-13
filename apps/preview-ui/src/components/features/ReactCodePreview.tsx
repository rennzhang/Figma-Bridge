import React, {
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
  memo,
  Fragment,
} from "react";
import { LiveProvider, LiveError, LivePreview } from "react-live";
import { transform } from "sucrase";
import { Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const TAILWIND_CDN = "https://cdn.tailwindcss.com";

/**
 * 确保预览所需的样式和脚本已加载
 */
function ensurePreviewStyles() {
  if (typeof document === "undefined") return;
  const head = document.head;

  // Tailwind 配置（禁用 preflight 避免样式冲突）
  if (!head.querySelector("script[data-bridge-tailwind-config]")) {
    const configScript = document.createElement("script");
    configScript.dataset.bridgeTailwindConfig = "true";
    configScript.innerHTML =
      "window.tailwind = window.tailwind || {}; window.tailwind.config = { corePlugins: { preflight: false } };";
    head.prepend(configScript);
  }

  // Tailwind CDN
  if (!head.querySelector("script[data-bridge-tailwind]")) {
    const script = document.createElement("script");
    script.dataset.bridgeTailwind = "true";
    script.src = TAILWIND_CDN;
    script.async = true;
    head.appendChild(script);
  }

  // 输出目录的样式文件
  if (!head.querySelector("link[data-bridge-preview-style]")) {
    const link = document.createElement("link");
    link.dataset.bridgePreviewStyle = "true";
    link.rel = "stylesheet";
    link.href = "/output/styles.css";
    head.appendChild(link);
  }
}

/**
 * 将相对路径转换为绝对路径
 */
function normalizeAssetPaths(source: string): string {
  return source
    .replace(/(['"])(?:\.\/)?images\//g, "$1/images/")
    .replace(/(['"])(?:\.\/)?svgs\//g, "$1/svgs/")
    .replace(/url\((['"]?)(?:\.\/)?images\//g, "url($1/images/")
    .replace(/url\((['"]?)(?:\.\/)?svgs\//g, "url($1/svgs/");
}

/**
 * 从代码中提取组件名称
 */
function extractComponentName(code: string): string | null {
  // 匹配 export function ComponentName 或 function ComponentName
  const match = code.match(/(?:export\s+)?function\s+(\w+)/);
  return match ? match[1] : null;
}

/**
 * 从代码中提取导入的组件列表
 * 匹配格式:
 * - import { ComponentName } from "./components/ComponentName" (Page.tsx)
 * - import { ComponentName } from "./ComponentName" (组件间引用)
 * 支持任意组件名（包括语义化命名如 Btn, HasWrapper, Main 等）
 */
function extractImports(code: string): string[] {
  const imports: string[] = [];
  // 匹配两种路径格式：
  // 1. "./components/ComponentName" (Page.tsx 引用组件)
  // 2. "./ComponentName" (组件间相互引用)
  // 组件名格式：大写字母开头，可包含字母、数字、下划线
  const regex =
    /import\s+\{\s*([A-Z][A-Za-z0-9_]*)\s*\}\s+from\s+["']\.\/(?:components\/)?([A-Z][A-Za-z0-9_]*)["']/g;
  let match;
  while ((match = regex.exec(code)) !== null) {
    imports.push(match[2]);
  }
  return imports;
}

/**
 * 拓扑排序依赖组件
 * 确保被依赖的组件在依赖它的组件之前定义
 */
function topologicalSort(dependencies: Record<string, string>): string[] {
  const graph = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  // 初始化所有节点
  for (const name of Object.keys(dependencies)) {
    graph.set(name, []);
    inDegree.set(name, 0);
  }

  // 构建依赖边：如果 A 依赖 B，则 B -> A
  for (const [name, code] of Object.entries(dependencies)) {
    const imports = extractImports(code);
    for (const dep of imports) {
      if (dependencies[dep]) {
        // dep 被 name 依赖，所以 dep 要先定义
        graph.get(dep)!.push(name);
        inDegree.set(name, (inDegree.get(name) || 0) + 1);
      }
    }
  }

  // Kahn's algorithm
  const queue: string[] = [];
  const result: string[] = [];

  // 找出所有入度为 0 的节点（没有依赖其他组件）
  for (const [name, degree] of inDegree) {
    if (degree === 0) {
      queue.push(name);
    }
  }

  while (queue.length > 0) {
    const node = queue.shift()!;
    result.push(node);

    for (const neighbor of graph.get(node) || []) {
      const newDegree = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) {
        queue.push(neighbor);
      }
    }
  }

  // 如果有循环依赖，可能有节点未被处理，添加剩余节点
  for (const name of Object.keys(dependencies)) {
    if (!result.includes(name)) {
      result.push(name);
    }
  }

  return result;
}

interface ReactCodePreviewProps {
  /** 主组件代码 */
  code: string;
  /** 组件名称（可选，会自动提取） */
  name?: string;
  /** 依赖组件的代码映射 { ComponentName: code } */
  dependencies?: Record<string, string>;
  /** 是否显示加载状态 */
  loading?: boolean;
  /** 预览容器的宽高（用于整页预览） */
  viewportSize?: { width: number; height: number };
  /** 滚动容器的Ref */
  scrollRef?: React.RefObject<HTMLDivElement>;
  /** 自定义类名 */
  className?: string;
}

export function ReactCodePreview({
  code,
  name,
  dependencies = {},
  loading = false,
  viewportSize,
  scrollRef,
  className,
}: ReactCodePreviewProps) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensurePreviewStyles();
  }, []);

  const scope = useMemo(
    () => ({
      React,
      useState,
      useEffect,
      useRef,
      useCallback,
      useMemo,
      memo,
      Fragment,
    }),
    []
  );

  const transformedCode = useMemo(() => {
    if (!code) return "";
    setError(null);

    try {
      // 1. 提取组件名
      const componentName = name || extractComponentName(code);
      if (!componentName) {
        setError("无法识别组件名称");
        return "";
      }
      console.log("[ReactCodePreview] Component name:", componentName);

      // 2. 规范化资源路径
      let processedCode = normalizeAssetPaths(code);

      // 3. 移除 import 语句
      processedCode = processedCode.replace(
        /import\s+.*?from\s+['"].*?['"];?\n?/g,
        ""
      );

      // 4. 移除 export 关键字
      processedCode = processedCode
        .replace(/export\s+default\s+function/g, "function")
        .replace(/export\s+function/g, "function");

      // 5. 修复 props.data-layer-id 被解析为减法运算的问题
      // props.data-layer-id -> props["data-layer-id"]
      processedCode = processedCode.replace(
        /props\.data-layer-id/g,
        'props["data-layer-id"]'
      );

      // 6. 处理依赖组件（按拓扑排序，被依赖的组件先定义）
      let dependencyCode = "";
      const depKeys = Object.keys(dependencies);
      console.log("[ReactCodePreview] Processing dependencies:", depKeys);

      // 构建依赖图并拓扑排序
      const sortedDeps = topologicalSort(dependencies);
      console.log("[ReactCodePreview] Sorted dependencies:", sortedDeps);

      for (const depName of sortedDeps) {
        const depCode = dependencies[depName];
        if (!depCode) continue;

        let depProcessed = normalizeAssetPaths(depCode);
        // 移除 import
        depProcessed = depProcessed.replace(
          /import\s+.*?from\s+['"].*?['"];?\n?/g,
          ""
        );
        // 移除 export
        depProcessed = depProcessed
          .replace(/export\s+default\s+function/g, "function")
          .replace(/export\s+function/g, "function");
        // 修复 props.data-layer-id
        depProcessed = depProcessed.replace(
          /props\.data-layer-id/g,
          'props["data-layer-id"]'
        );
        dependencyCode += depProcessed + "\n";
      }

      // 7. 合并代码并添加 render 调用
      const fullCode = dependencyCode + processedCode;

      // 8. 添加 render 调用（根据是否有 viewportSize 决定样式）
      const wrapperStyle = viewportSize
        ? `style={{ width: '${viewportSize.width}px', minHeight: '${viewportSize.height}px', position: 'relative' }}`
        : `className="react-code-preview-wrapper w-full h-full relative"`;

      const renderCall = `\nrender(<div ${wrapperStyle}><${componentName} /></div>);`;
      const codeWithRender = fullCode + renderCall;

      // 9. 使用 sucrase 转换 TSX -> JS
      const jsCode = transform(codeWithRender, {
        transforms: ["typescript", "jsx"],
        production: true,
        filePath: `${componentName}.tsx`,
      }).code;

      console.log("[ReactCodePreview] Transformed code length:", jsCode.length);
      console.log("[ReactCodePreview] Dependencies count:", depKeys.length);
      // 调试：输出完整代码（用于排查问题）
      console.log("[ReactCodePreview] Full transformed code:\n", jsCode);
      return jsCode;
    } catch (e: any) {
      console.error("[ReactCodePreview] Transform error:", e);
      setError(e.message || String(e));
      return "";
    }
  }, [code, name, dependencies, viewportSize]);

  if (loading) {
    return (
      <div className="react-code-preview-loading flex h-full items-center justify-center bg-preview">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="react-code-preview-error flex h-full flex-col items-center justify-center p-4 bg-destructive/5">
        <AlertCircle className="h-8 w-8 text-destructive mb-2" />
        <p className="font-medium text-destructive mb-2">转换错误</p>
        <pre className="w-full max-w-lg whitespace-pre-wrap rounded bg-muted/50 p-3 text-xs text-destructive overflow-auto">
          {error}
        </pre>
      </div>
    );
  }

  if (!transformedCode) {
    return (
      <div className="react-code-preview-empty flex h-full items-center justify-center text-muted-foreground">
        无预览内容
      </div>
    );
  }

  return (
    <div
      className={cn(
        "react-code-preview-container flex flex-col h-full bg-background",
        className
      )}
    >
      <LiveProvider code={transformedCode} scope={scope} noInline={true}>
        <div
          ref={scrollRef}
          className={cn(
            "react-code-preview-content flex-1 flex justify-center items-start",
            // If viewportSize is provided, we assume external layout management (ZoomPanContainer), so no padding/scroll here
            viewportSize
              ? "overflow-visible"
              : "overflow-auto p-4 bg-[url('/bg-grid.svg')] bg-repeat"
          )}
        >
          {/* If viewportSize, just render LivePreview directly or in minimal wrapper. 
               Else, use the framed look. */}
          {viewportSize ? (
            <LivePreview />
          ) : (
            <div className="react-code-preview-frame border border-dashed border-muted-foreground/30 bg-background shadow-sm rounded overflow-hidden">
              <LivePreview />
            </div>
          )}
        </div>
        {!viewportSize && (
          <div className="react-code-preview-errors border-t bg-muted/20 max-h-[100px] overflow-auto">
            <LiveError className="text-xs text-destructive p-2 font-mono" />
          </div>
        )}
      </LiveProvider>
    </div>
  );
}

/**
 * 用于整页预览的组件（Page.tsx / PageRaw.tsx）
 * 自动加载所有依赖组件
 */
interface PagePreviewProps {
  /** 文件路径 */
  filePath: string;
  /** 主代码 */
  code: string;
  /** API 前缀用于获取依赖组件 */
  apiPrefix?: string;
  /** 滚动容器的Ref */
  scrollRef?: React.RefObject<HTMLDivElement>;
  /** 自定义类名 */
  className?: string;
}

export function PagePreview({
  filePath,
  code,
  apiPrefix = "/api/project-files",
  scrollRef,
  className,
}: PagePreviewProps) {
  const [dependencies, setDependencies] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  // 检查代码中是否有组件导入，如果有则初始状态为 loading
  const hasImports = useMemo(() => {
    if (!code) return false;
    return extractImports(code).length > 0;
  }, [code]);

  const [loading, setLoading] = useState(true); // 初始为 true，等待依赖加载

  // 提取并加载依赖组件
  useEffect(() => {
    if (!code) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    setError(null);
    setDependencies({}); // 重置依赖

    const imports = extractImports(code);

    // 如果没有导入，直接设置 loading 为 false
    if (imports.length === 0) {
      console.log("[PagePreview] No component imports found");
      setLoading(false);
      return;
    }

    setLoading(true);

    const loadAllDependencies = async () => {
      try {
        const loadedDeps: Record<string, string> = {};
        const visited = new Set<string>();
        let queue: string[] = [...imports];

        while (queue.length > 0) {
          // Filter unique unvisited components for this batch
          const batch = Array.from(new Set(queue)).filter(
            (c) => !visited.has(c)
          );
          // Clear queue for next generation of imports
          queue = [];

          if (batch.length === 0) break;

          // Mark current batch as visited
          batch.forEach((c) => visited.add(c));

          console.log(`[PagePreview] Loading batch: ${batch.join(", ")}`);

          await Promise.all(
            batch.map(async (componentName) => {
              const path = `src/generated/components/${componentName}.tsx`;

              try {
                const res = await fetch(`${apiPrefix}/${path}`);
                if (!res.ok) {
                  console.warn(
                    `[PagePreview] Failed to load ${componentName}: ${res.status}`
                  );
                  return;
                }
                const data = await res.json();
                const content = data.content;

                loadedDeps[componentName] = content;

                // Extract imports from this component's code and add to queue
                const nestedImports = extractImports(content);
                queue.push(...nestedImports);
              } catch (err) {
                console.error(
                  `[PagePreview] Error loading ${componentName}`,
                  err
                );
              }
            })
          );
        }

        if (isMounted) {
          console.log(
            "[PagePreview] Loaded all dependencies:",
            Object.keys(loadedDeps)
          );
          setDependencies(loadedDeps);
        }
      } catch (e: any) {
        console.error("[PagePreview] Failed to load dependencies:", e);
        if (isMounted) setError(`加载依赖组件失败: ${e.message}`);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAllDependencies();

    return () => {
      isMounted = false;
    };
  }, [code, apiPrefix]);

  if (error) {
    return (
      <div className="page-preview-error flex h-full flex-col items-center justify-center p-4 bg-destructive/5">
        <AlertCircle className="h-8 w-8 text-destructive mb-2" />
        <p className="font-medium text-destructive mb-2">加载失败</p>
        <p className="text-sm text-destructive/80">{error}</p>
      </div>
    );
  }

  // 从 Page 组件推断尺寸（简单方案：固定 1000x600）
  const viewportSize = { width: 1000, height: 600 };

  return (
    <ReactCodePreview
      code={code}
      dependencies={dependencies}
      loading={loading}
      viewportSize={viewportSize}
      scrollRef={scrollRef}
      className={className}
    />
  );
}
