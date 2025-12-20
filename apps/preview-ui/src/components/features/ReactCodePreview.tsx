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

  // rem 单位预览说明：
  // 基准：html { font-size: 16px }（浏览器默认，与 Tailwind CSS 一致）
  // 公式：rem = px / 16
  // 示例：1000px → 62.5rem，16px → 1rem，32px → 2rem
  // 无需特殊设置，浏览器默认即为 16px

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

  // 输出目录的样式文件 (添加容错处理，文件可能不存在)
  if (!head.querySelector("link[data-bridge-preview-style]")) {
    const link = document.createElement("link");
    link.dataset.bridgePreviewStyle = "true";
    link.rel = "stylesheet";
    link.href = "/output/styles.css";
    link.onerror = () => {
      // 静默处理：文件可能尚未导出，这是正常情况
      console.debug("[ReactCodePreview] /output/styles.css not available yet");
    };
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
  // 匹配 export function ComponentName 或 function ComponentName 或 const ComponentName = (supported types)
  const match = code.match(/(?:export\s+)?(?:function\s+(\w+)|const\s+(\w+)(?:[^=]*)=)/);
  return match ? (match[1] || match[2]) : null;
}

/**
 * 从代码中提取导入的组件和数据列表
 * 支持格式:
 * - import { A } from "./ComponentName"
 * - import { A, B, C } from "./path"
 * - import { A } from "./components/ComponentName"
 * - import { A, B } from "./sections"
 * - import { defaultData } from "./mockData" (小写数据导入)
 *
 * 排除:
 * - import type { ... } from "..." (TypeScript 类型导入)
 * - import { type A, B } from "..." (混合导入中的类型)
 */
function extractImports(code: string): { names: string[]; path: string }[] {
  const imports: { names: string[]; path: string }[] = [];
  // 匹配所有 import { ... } from './...' 格式 (支持多行)
  // 使用负向前瞻排除 "import type" 语法
  const regex = /import\s+(?!type\s+)\{([\s\S]*?)\}\s+from\s+["'](\.[^"']+)["']/g;
  let match;
  while ((match = regex.exec(code)) !== null) {
    const names = match[1]
      .split(",")
      .map((n) => n.trim())
      // 排除 "type Xxx" 格式的混合类型导入，保留所有有效导入（组件和数据）
      .filter((n) => n.length > 0 && !n.startsWith("type "));
    const path = match[2];
    if (names.length > 0) {
      imports.push({ names, path });
    }
  }
  return imports;
}

/**
 * 规范化路径，处理 ../ 和 ./ 引用
 * 例如: "src/optimized/components/composites" + "../atoms/TabItem"
 *    => "src/optimized/components/atoms/TabItem"
 */
function normalizePath(basePath: string, relativePath: string): string {
  // 移除开头的 ./
  let cleanRelative = relativePath.replace(/^\.\//, "");

  // 如果不包含 ../，直接拼接
  if (!cleanRelative.includes("../")) {
    return `${basePath}/${cleanRelative}`;
  }

  // 分割基础路径
  const baseParts = basePath.split("/").filter(Boolean);

  // 处理 ../ 引用
  while (cleanRelative.startsWith("../")) {
    baseParts.pop(); // 返回上一级目录
    cleanRelative = cleanRelative.slice(3); // 移除 ../
  }

  // 移除可能残留的 ./
  cleanRelative = cleanRelative.replace(/^\.\//, "");

  return [...baseParts, cleanRelative].join("/");
}

/**
 * 根据导入路径和基础路径，解析实际文件路径
 * 支持 ../ 相对路径解析
 */
function resolveImportPath(
  importPath: string,
  componentBasePath: string
): string[] {
  // 规范化路径（处理 ../ 引用）
  const normalizedPath = normalizePath(componentBasePath, importPath);

  console.log(`[resolveImportPath] basePath=${componentBasePath}, importPath=${importPath} => ${normalizedPath}`);

  // 构建可能的文件路径列表
  const paths: string[] = [];

  // 尝试作为文件导入 (优先 .tsx，然后 .ts)
  paths.push(`${normalizedPath}.tsx`);
  paths.push(`${normalizedPath}.ts`);

  // 尝试作为目录导入 (barrel export)
  paths.push(`${normalizedPath}/index.ts`);
  paths.push(`${normalizedPath}/index.tsx`);

  return paths;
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
    // 从所有导入中提取组件名
    for (const imp of imports) {
      for (const depName of imp.names) {
        if (dependencies[depName]) {
          // dep 被 name 依赖，所以 dep 要先定义
          graph.get(depName)!.push(name);
          inDegree.set(name, (inDegree.get(name) || 0) + 1);
        }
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
  useEffect(() => {
    ensurePreviewStyles();
  }, []);

  // 使用一个状态来存储转换后的结果，包括错误信息，避免在 useMemo 中调用 setError
  const [transformationResult, setTransformationResult] = useState<{
    jsCode: string;
    error: string | null;
  }>({ jsCode: "", error: null });

  useEffect(() => {
    if (!code) {
      setTransformationResult({ jsCode: "", error: null });
      return;
    }

    try {
      // 1. 提取组件名
      const componentName = name || extractComponentName(code);
      if (!componentName) {
        setTransformationResult({ jsCode: "", error: "无法识别组件名称" });
        return;
      }

      // 2. 规范化资源路径
      let processedCode = normalizeAssetPaths(code);

      // 3. 移除 import 语句
      processedCode = processedCode.replace(
        /import\s+[\s\S]*?from\s+['"].*?['"];?\n?/g,
        ""
      );

      // 4. 移除所有 export 语句
      processedCode = processedCode
        .replace(/export\s+default\s+function/g, "function")
        .replace(/export\s+function/g, "function")
        .replace(/export\s+const/g, "const")
        .replace(/\nexport\s+default\s+\w+\s*;?/g, "")
        .replace(/export\s+\{[^}]*\}\s*;?\n?/g, "");

      // 5. 修复 props.data-layer-id
      processedCode = processedCode.replace(
        /props\.data-layer-id/g,
        'props["data-layer-id"]'
      );

      // 6. 处理依赖
      const sortedDeps = topologicalSort(dependencies);
      let dependencyCode = "";
      const processedContents = new Set<string>();

      for (const depName of sortedDeps) {
        const depCode = dependencies[depName];
        if (!depCode || processedContents.has(depCode)) continue;
        processedContents.add(depCode);

        let depProcessed = normalizeAssetPaths(depCode);
        depProcessed = depProcessed.replace(/import\s+[\s\S]*?from\s+['"].*?['"];?\n?/g, "");
        depProcessed = depProcessed
          .replace(/export\s+default\s+function/g, "function")
          .replace(/export\s+function/g, "function")
          .replace(/export\s+const/g, "const")
          .replace(/\nexport\s+default\s+\w+\s*;?/g, "")
          .replace(/export\s+\{[^}]*\}\s*;?\n?/g, "");
        depProcessed = depProcessed.replace(/props\.data-layer-id/g, 'props["data-layer-id"]');
        dependencyCode += depProcessed + "\n";
      }

      // 7. 合并并添加 render 调用
      const fullCode = dependencyCode + processedCode;
      const wrapperStyle = viewportSize
        ? `style={{ width: '${viewportSize.width}px', minHeight: '${viewportSize.height}px', position: 'relative' }}`
        : `className="react-code-preview-wrapper w-full h-full relative"`;

      const renderCall = `\nrender(<div ${wrapperStyle}><${componentName} /></div>);`;
      const codeWithRender = fullCode + renderCall;

      // 8. 转换
      const jsCode = transform(codeWithRender, {
        transforms: ["typescript", "jsx"],
        production: true,
        filePath: `${componentName}.tsx`,
      }).code;

      setTransformationResult({ jsCode, error: null });
    } catch (e: any) {
      console.error("[ReactCodePreview] Transform error:", e);
      setTransformationResult({ jsCode: "", error: e.message || String(e) });
    }
  }, [code, name, dependencies, viewportSize]);

  const { jsCode: transformedCode, error: transformationError } = transformationResult;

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

  if (loading) {
    const Icon = Loader2;
    return (
      <div className="react-code-preview-loading flex h-full items-center justify-center bg-preview">
        <Icon className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (transformationError) {
    const Icon = AlertCircle;
    return (
      <div className="react-code-preview-error flex h-full flex-col items-center justify-center p-4 bg-destructive/5">
        <Icon className="h-8 w-8 text-destructive mb-2" />
        <p className="font-medium text-destructive mb-2">转换错误</p>
        <pre className="w-full max-w-lg whitespace-pre-wrap rounded bg-muted/50 p-3 text-xs text-destructive overflow-auto">
          {transformationError}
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
        <div className={cn(
          "react-code-preview-errors border-t bg-muted/20 max-h-[100px] overflow-auto",
          viewportSize && "absolute bottom-0 left-0 right-0 z-50 bg-destructive/90"
        )}>
          <LiveError className="text-xs text-destructive p-2 font-mono" />
        </div>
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
  /** 组件目录基础路径（默认为 src/generated/components） */
  componentBasePath?: string;
  /** 滚动容器的Ref */
  scrollRef?: React.RefObject<HTMLDivElement>;
  /** 预览比例 */
  viewportSize?: { width: number; height: number };
  /** 自定义类名 */
  className?: string;
}

export function PagePreview({
  filePath,
  code: initialCode,
  apiPrefix = "/api/project-files",
  componentBasePath = "src/generated",
  scrollRef,
  viewportSize: initialViewportSize,
  className,
}: PagePreviewProps) {
  const [dependencies, setDependencies] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  /** 本地代码状态：null 表示尚未加载完毕，"" 表示加载完毕但内容为空 */
  const [code, setCode] = useState<string | null>(initialCode || null);
  const [loading, setLoading] = useState(true);

  // 1. 如果没有代码，尝试加载
  useEffect(() => {
    // 如果提供了初始代码，直接使用
    if (initialCode) {
      console.log(`[PagePreview] Using provided initialCode for ${filePath}`);
      setCode(initialCode);
      return;
    }

    // 如果没有路径也无法加载
    if (!filePath) {
      console.warn(`[PagePreview] No filePath or initialCode provided`);
      setLoading(false);
      return;
    }

    const loadPageCode = async () => {
      try {
        setLoading(true);
        const fullPath = `${componentBasePath}/${filePath}`;
        const ts = Date.now();
        console.log(`[PagePreview] Loading Page code from: ${apiPrefix}/${fullPath}`);
        const res = await fetch(`${apiPrefix}/${fullPath}?t=${ts}`);
        if (res.ok) {
          const data = await res.json();
          console.log(`[PagePreview] Success loaded main code for ${filePath}, length:`, data.content?.length || 0);
          setCode(data.content || "");
        } else if (res.status === 404) {
          console.warn(`[PagePreview] Code not found (404) for ${filePath}`);
          setError(`暂无预览内容：该页面尚未生成或导出到 ${componentBasePath} 目录`);
        } else {
          console.error(`[PagePreview] Failed to load main code: ${res.status}`);
          setError(`加载页面代码失败: ${res.statusText} (${res.status})`);
        }
      } catch (e: any) {
        console.error(`[PagePreview] Internal error loading main code:`, e);
        setError(`加载页面代码错误: ${e.message}`);
      }
    };

    loadPageCode();
  }, [initialCode, filePath, componentBasePath, apiPrefix]);

  // 2. 当代码就绪且存在导入时，加载依赖
  useEffect(() => {
    // 如果 code 还是 null，说明第一步还在进行中
    if (code === null) return;

    let isMounted = true;
    setError(null);
    setDependencies({});

    const imports = extractImports(code);
    console.log(`[PagePreview] Code ready for ${filePath}, found ${imports.length} imports`);
    
    if (imports.length === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const loadAllDependencies = async () => {
      try {
        const loadedDeps: Record<string, string> = {};
        const visited = new Set<string>();
        
        type QueueItem = {
          name: string;
          importPath: string;
          basePath: string;
        };
        let queue: QueueItem[] = [];

        for (const imp of imports) {
          for (const name of imp.names) {
            queue.push({ name, importPath: imp.path, basePath: componentBasePath });
          }
        }

        while (queue.length > 0) {
          const batch = queue.filter((item) => !visited.has(item.name));
          queue = [];
          if (batch.length === 0) break;
          batch.forEach((item) => visited.add(item.name));

          await Promise.all(
            batch.map(async (item) => {
              const { name, importPath, basePath } = item;
              const possiblePaths = resolveImportPath(importPath, basePath);
              let content: string | null = null;
              let successPath: string | null = null;

              for (const tryPath of possiblePaths) {
                try {
                  const ts = Date.now();
                  const res = await fetch(`${apiPrefix}/${tryPath}?t=${ts}`);
                  if (res.ok) {
                    const data = await res.json();
                    content = data.content;
                    successPath = tryPath;
                    break;
                  }
                } catch {}
              }

              if (!content) return;

              if (successPath?.includes("index.")) {
                const reExportRegex = /export\s+\{\s*(\w+)\s*\}\s+from\s+["']\.\/(\w+)["']/g;
                let reMatch;
                const reExports: Record<string, string> = {};
                while ((reMatch = reExportRegex.exec(content)) !== null) {
                  reExports[reMatch[1]] = reMatch[2];
                }
                if (reExports[name]) {
                  const actualPath = successPath.replace(/index\.(ts|tsx)$/, `${reExports[name]}.tsx`);
                  try {
                    const ts = Date.now();
                    const actualRes = await fetch(`${apiPrefix}/${actualPath}?t=${ts}`);
                    if (actualRes.ok) {
                      const actualData = await actualRes.json();
                      if (actualData.content) content = actualData.content;
                    }
                  } catch {}
                }
              }

              if (!content) return;
              loadedDeps[name] = content;

              const nestedImports = extractImports(content);
              const currentDir = successPath ? successPath.substring(0, successPath.lastIndexOf("/")) : basePath;

              for (const nestedImp of nestedImports) {
                for (const nestedName of nestedImp.names) {
                  if (!visited.has(nestedName) && !loadedDeps[nestedName]) {
                    queue.push({ name: nestedName, importPath: nestedImp.path, basePath: currentDir });
                  }
                }
              }
            })
          );
        }

        if (isMounted) setDependencies(loadedDeps);
      } catch (e: any) {
        if (isMounted) setError(`加载依赖组件失败: ${e.message}`);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAllDependencies();
    return () => { isMounted = false; };
  }, [code, apiPrefix, componentBasePath]);

  if (error) {
    const Icon = AlertCircle;
    return (
      <div className="page-preview-error flex h-full flex-col items-center justify-center p-4 bg-destructive/5">
        <Icon className="h-8 w-8 text-destructive mb-2" />
        <p className="font-medium text-destructive mb-2">加载失败</p>
        <p className="text-sm text-destructive/80">{error}</p>
      </div>
    );
  }

  // 从 Page 组件推断尺寸（如果未提供，则使用固定尺寸）
  const viewportSize = initialViewportSize || { width: 1000, height: 600 };

  return (
    <ReactCodePreview
      code={code || ""}
      dependencies={dependencies}
      loading={loading}
      viewportSize={viewportSize}
      scrollRef={scrollRef}
      className={className}
    />
  );
}
