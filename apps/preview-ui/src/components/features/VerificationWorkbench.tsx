import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import {
  PagePreview,
  ReactCodePreview,
} from "@/components/features/ReactCodePreview";
import { useSyncScroll } from "@/hooks/useSyncScroll";
import { Button } from "@/components/ui/button";
import {
  Code2,
  Eye,
  FolderOpen,
  ExternalLink,
  Columns,
  Rows,
  Split,
  RefreshCw,
  Sparkles,
  Image,
  FileCode,
  Download,
} from "lucide-react";
import { ExportDialog } from "./ExportDialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
// Imports
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Editor from "@monaco-editor/react";
import { useTheme } from "@/context/ThemeContext";
import {
  ZoomPanContainer,
  ZoomPanSyncGroup,
  ZoomPanContainerRef,
} from "@/components/ui/zoom-pan-container";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";

interface VerificationWorkbenchProps {
  apiPrefix?: string;
}

export function VerificationWorkbench({
  apiPrefix = "/api/project-files",
}: VerificationWorkbenchProps) {
  const { theme } = useTheme();

  // --- State ---
  const [devMode, setDevMode] = useState(false);
  const [mainMode, setMainMode] = useState<
    "comparison" | "dev-html" | "dev-react"
  >("comparison");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  type ViewMode = "figma" | "baseline" | "generated" | "optimized";

  const [layoutMode, setLayoutMode] = useState<"horizontal" | "vertical" | "swipe">(
    "horizontal"
  );
  const [swipePos, setSwipePos] = useState(50);
  const [isResizingSwipe, setIsResizingSwipe] = useState(false);
  const swipeContainerRef = useRef<HTMLDivElement>(null);

  // 双侧视图模式状态
  const [leftViewMode, setLeftViewMode] = useState<ViewMode>("figma");
  const [rightViewMode, setRightViewMode] = useState<ViewMode>("generated");

  const [hasOptimized, setHasOptimized] = useState(false);
  const [optimizedPageCode, setOptimizedPageCode] = useState<string>("");
  const [optimizedComponents, setOptimizedComponents] = useState<any[]>([]);
  const [optimizedComponentCodes, setOptimizedComponentCodes] = useState<Record<string, string>>({});

  const [figmaRenderUrl, setFigmaRenderUrl] = useState<string>("");

  // 这里的 baselineMode 和 reactSourceMode 引用将在重构过程中被 leftViewMode/rightViewMode 替代

  // Data State
  const [htmlContent, setHtmlContent] = useState<string>("");
  const [cssContent, setCssContent] = useState<string>("");
  const [pageCode, setPageCode] = useState<string>("");

  // Refs for ZoomPanContainers
  const leftContainerRef = useRef<ZoomPanContainerRef>(null);
  const rightContainerRef = useRef<ZoomPanContainerRef>(null);

  // Dev State
  const [activeHtmlFile, setActiveHtmlFile] = useState<
    "index.html" | "styles.css"
  >("index.html");
  const [activeReactFile, setActiveReactFile] = useState<string>("Page.tsx");
  const [components, setComponents] = useState<any[]>([]);
  const [componentCodes, setComponentCodes] = useState<Record<string, string>>(
    {}
  );

  // --- Effects ---

  // Auto-fit when content loads
  useEffect(() => {
    if (htmlContent && leftContainerRef.current) {
      setTimeout(() => leftContainerRef.current?.fitToScreen(), 100);
    }
  }, [htmlContent]);

  useEffect(() => {
    if (pageCode && rightContainerRef.current) {
      setTimeout(() => rightContainerRef.current?.fitToScreen(), 100);
    }
  }, [pageCode]);

  // 当关闭 Dev Mode 时，如果处于 dev 模式则切回 comparison
  useEffect(() => {
    if (!devMode && (mainMode === "dev-html" || mainMode === "dev-react")) {
      setMainMode("comparison");
    }
  }, [devMode, mainMode]);

  // 当关闭 Dev Mode 时，如果左侧或右侧显示 HTML 则切回设计稿
  useEffect(() => {
    if (!devMode) {
      if (leftViewMode === "baseline") setLeftViewMode("figma");
      if (rightViewMode === "baseline") setRightViewMode("figma");
    }
  }, [devMode, leftViewMode, rightViewMode]);

  // 自动切换到优化版逻辑
  useEffect(() => {
    if (hasOptimized) {
      setRightViewMode("optimized");
    }
  }, [hasOptimized]);

  const refreshData = useCallback(() => {
    const ts = Date.now();
    console.log("[VerificationWorkbench] Refreshing data...", ts);

    // 1. Load HTML Baseline (使用相对路径，通过 Vite 代理)
    fetch(`/output/index.html?t=${ts}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((html) => {
        let injectedHtml = html.replace(
          "<head>",
          '<head><base href="/output/" />'
        );
        injectedHtml = injectedHtml.replace(
          /window\.addEventListener\('DOMContentLoaded'[\s\S]*?fit\(\)[\s\S]*?\}\);/gi,
          "/* Auto-scaling disabled */"
        );
        setHtmlContent(injectedHtml);
        console.log("[VerificationWorkbench] HTML loaded");
      })
      .catch((e) => console.warn("[VerificationWorkbench] Failed to load index.html (可能尚未导出)", e.message));

    // 2. Load CSS (使用相对路径，通过 Vite 代理)
    fetch(`/output/styles.css?t=${ts}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((css) => setCssContent(css))
      .catch((e) => console.warn("[VerificationWorkbench] Failed to load styles.css (可能尚未导出)", e.message));

    // 3. Load React Page (Generated)
    fetch(`${apiPrefix}/src/generated/Page.tsx?t=${ts}`)
      .then((res) => res.json())
      .then((data) => {
        setPageCode(data.content);
        console.log("[VerificationWorkbench] React Page.tsx loaded");
      })
      .catch((e) => console.error("Failed to load Page.tsx", e));

    // 4. Load Component List (Generated)
    fetch(`${apiPrefix}/src/generated/extraction-report.json?t=${ts}`)
      .then((res) => res.json())
      .then((data) => {
        try {
          const list = JSON.parse(data.content);
          setComponents(list);
        } catch (e) {
          console.error("Failed to parse extraction report", e);
        }
      })
      .catch((e) => console.error("Failed to load extraction report", e));

    // 5. Check and Load Optimized Code (if exists)
    fetch(`${apiPrefix}/src/optimized/Page.tsx?t=${ts}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        setOptimizedPageCode(data.content);
        setHasOptimized(true);
        console.log("[VerificationWorkbench] Optimized Page.tsx loaded");
      })
      .catch(() => {
        setHasOptimized(false);
        setOptimizedPageCode("");
      });

    // 6. Load Optimized Component List (if exists)
    fetch(`${apiPrefix}/src/optimized/optimization-report.json?t=${ts}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        try {
          const report = JSON.parse(data.content);
          // optimization-report.json 使用 newComponents 数组，每个元素包含 name 属性
          if (report.newComponents && Array.isArray(report.newComponents)) {
            const componentNames = report.newComponents.map(
              (c: { name: string }) => c.name
            );
            setOptimizedComponents(componentNames);
          } else if (report.components) {
            // 向后兼容：旧格式直接使用 components 数组
            setOptimizedComponents(report.components);
          }
        } catch (e) {
          console.error("Failed to parse optimization report", e);
        }
      })
      .catch(() => {
        setOptimizedComponents([]);
      });

    // 7. Check and Load Figma Render PNG (使用相对路径，通过 Vite 代理)
    const pngPath = `/output/figma-render.png?t=${ts}`;
    fetch(pngPath, { method: "HEAD" })
      .then((res) => {
        if (res.ok) {
          setFigmaRenderUrl(pngPath);
          console.log("[VerificationWorkbench] figma-render.png available");
        } else {
          setFigmaRenderUrl("");
        }
      })
      .catch((e) => {
        console.warn("[VerificationWorkbench] figma-render.png not available (可能尚未导出)", e.message);
        setFigmaRenderUrl("");
      });
  }, [apiPrefix]);

  const refreshDataRef = useRef(refreshData);
  refreshDataRef.current = refreshData;

  useEffect(() => {
    refreshDataRef.current();
  }, []); // Only on mount

  // Debug: Monitor baselineMode and figmaRenderUrl changes
  useEffect(() => {
    console.log("[VerificationWorkbench] State changed:", {
      leftViewMode,
      figmaRenderUrl,
    });
  }, [leftViewMode, figmaRenderUrl]);

  // SSE Auto Refresh - 监听服务器的 composition 事件 (使用相对路径，通过 Vite 代理)
  useEffect(() => {
    const evtSource = new EventSource("/events");

    // 监听命名事件 'composition' - 服务器发送的是 event: composition
    evtSource.addEventListener("composition", (event) => {
      console.log("[VerificationWorkbench] SSE composition event received");
      refreshDataRef.current();
    });

    // 监听初始 ready 事件
    evtSource.addEventListener("ready", () => {
      console.log("[VerificationWorkbench] SSE ready event received");
    });

    // 备用：监听默认 message 事件（用于初始数据）
    evtSource.onmessage = (event) => {
      console.log("[VerificationWorkbench] SSE message received");
      refreshDataRef.current();
    };

    evtSource.onerror = (e) => {
      console.warn("[VerificationWorkbench] SSE connection error (服务可能未启动)", e);
    };

    return () => {
      evtSource.close();
    };
  }, []);

  // Fetch component code on demand
  useEffect(() => {
    if (activeReactFile !== "Page.tsx" && !componentCodes[activeReactFile]) {
      fetch(`${apiPrefix}/src/generated/components/${activeReactFile}.tsx`)
        .then((res) => res.json())
        .then((data) => {
          setComponentCodes((prev) => ({
            ...prev,
            [activeReactFile]: data.content,
          }));
        })
        .catch((e) => console.error(`Failed to load ${activeReactFile}`, e));
    }
  }, [activeReactFile, apiPrefix, componentCodes]);

  // Live HTML Preview
  const getHtmlPreview = () => {
    if (!htmlContent) return "";
    return htmlContent.replace(
      "</head>",
      `<style>${cssContent}</style></head>`
    );
  };

  // --- Actions ---
  const handleOpen = async (target: string, type: "file" | "url") => {
    try {
      console.log("[VerificationWorkbench] Opening target:", { target, type });
      const response = await fetch("/api/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, type }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
        console.error("[VerificationWorkbench] Server error:", errorData);
        alert(`打开文件夹失败: ${errorData.error || response.statusText}`);
        return;
      }

      const result = await response.json();
      console.log("[VerificationWorkbench] Open successful:", result);
    } catch (e) {
      console.error("[VerificationWorkbench] Failed to open:", e);
      if (e instanceof TypeError && e.message.includes("fetch")) {
        alert("无法连接到后端服务器，请确保 bridge-server 正在运行");
      } else {
        alert(`打开文件夹失败: ${e}`);
      }
    }
  };

  const openHtmlFolder = () => handleOpen("output", "file");
  const openHtmlBrowser = () =>
    handleOpen("http://localhost:7788/output/index.html", "url");

  // React Folder: 根据 mainMode 和 reactSourceMode 打开对应的文件夹
  const openReactFolder = () => {
    // Dev (React) 模式下总是打开 generated，Comparison 模式下根据 reactSourceMode 决定
    const folder = mainMode === "dev-react" || rightViewMode === "generated"
      ? "output/react-code/src/generated"
      : "output/react-code/src/optimized";
    console.log("[VerificationWorkbench] Opening React folder:", { mainMode, rightViewMode, folder });
    handleOpen(folder, "file");
  };
  const openReactBrowser = () =>
    handleOpen("http://localhost:5188/", "url");

  const handleExportOptimized = async (targetPath: string, folderName: string) => {
    try {
      const response = await fetch("/api/export/optimized", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPath, folderName }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "导出失败");
      }

      const result = await response.json();
      alert(`导出成功！路径: ${result.path}`);
    } catch (e: any) {
      alert(`导出错误: ${e.message}`);
      throw e;
    }
  };

  // --- Render Helpers ---
  const renderView = (mode: ViewMode) => {
    console.log("[VerificationWorkbench] renderView:", { mode, figmaRenderUrl });
    switch (mode) {
      case "figma":
        if (!figmaRenderUrl) {
          return (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-muted/20">
              <Image className="h-8 w-8 mb-2 opacity-20" />
              <span className="text-xs">未找到设计稿渲染图 (figma-render.png)</span>
            </div>
          );
        }
        return (
          <img
            src={figmaRenderUrl}
            alt="Figma Design"
            className="w-full h-full object-contain"
          />
        );
      case "baseline":
        return (
          <iframe
            srcDoc={getHtmlPreview()}
            className="w-full h-full border-none pointer-events-none"
            title="HTML Baseline"
          />
        );
      case "generated":
        return (
          <PagePreview
            filePath="Page.tsx"
            code={pageCode}
            componentBasePath="src/generated"
            className="h-full w-full"
          />
        );
      case "optimized":
        return (
          <PagePreview
            filePath="Page.tsx"
            code={optimizedPageCode}
            componentBasePath="src/optimized"
            className="h-full w-full"
          />
        );
      default:
        return null;
    }
  };

  const ViewModeSelector = ({ 
    value, 
    onValueChange, 
    side 
  }: { 
    value: ViewMode, 
    onValueChange: (v: ViewMode) => void,
    side: "left" | "right"
  }) => (
    <div className="flex bg-background/80 backdrop-blur rounded border shadow-sm p-0.5 pointer-events-auto shrink-0">
      <Select value={value} onValueChange={(v) => onValueChange(v as ViewMode)}>
        <SelectTrigger className="h-7 min-w-[110px] w-auto text-xs border-none bg-transparent gap-1 focus:ring-0">
          <SelectValue placeholder="选择模式" className="whitespace-nowrap" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="figma" className="text-xs">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Image className="h-3 w-3" /> 🎨 设计稿
            </div>
          </SelectItem>
          <SelectItem value="baseline" className="text-xs" disabled={!devMode}>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <FileCode className="h-3 w-3" /> 🌐 HTML 预览
            </div>
          </SelectItem>
          <SelectItem value="generated" className="text-xs">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Code2 className="h-3 w-3" /> 🤖 生成版 React
            </div>
          </SelectItem>
          <SelectItem value="optimized" className="text-xs" disabled={!hasOptimized}>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Sparkles className="h-3 w-3" /> ✨ 优化版 React
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
      {value === "optimized" && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-primary hover:text-primary hover:bg-primary/10 ml-0.5"
              onClick={(e) => {
                e.stopPropagation();
                setExportDialogOpen(true);
              }}
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>导出此优化版本</TooltipContent>
        </Tooltip>
      )}
    </div>
  );

  // --- Views ---

  // --- Stats Calculation ---
  const htmlStats = useMemo(() => {
    if (!htmlContent) return null;
    const lines = htmlContent.split("\n").length;
    const chars = htmlContent.length;
    const resourceMatches =
      htmlContent.match(/(?:src="|href="|url\()['"]?([^'"()]+)/g) || [];
    const resources = resourceMatches.length;
    return { lines, chars, resources };
  }, [htmlContent]);

  const reactStats = useMemo(() => {
    // 根据左右两侧选中的模式决定统计哪部分
    // 优先显示右侧由于它是主要的预览区
    const activeMode = rightViewMode === "optimized" || rightViewMode === "generated" ? rightViewMode : leftViewMode;
    const code = activeMode === "optimized" ? optimizedPageCode : pageCode;
    const comps = activeMode === "optimized" ? optimizedComponents : components;
    
    if (!code || (activeMode !== "optimized" && activeMode !== "generated")) return null;

    const lines = code.split("\n").length;
    const chars = code.length;
    const componentCount = comps.length;
    const resourceMatches =
      code.match(/(?:src="|url\()['"]?([^'"()]+)/g) || [];
    const resources = resourceMatches.length;
    
    return { lines, chars, componentCount, resources };
  }, [pageCode, components, optimizedPageCode, optimizedComponents, leftViewMode, rightViewMode]);

  // Debug: Monitor reactSourceMode and reactStats changes
  useEffect(() => {
    console.log("[VerificationWorkbench] React mode/stats changed:", {
      rightViewMode,
      reactStats,
      hasOptimized
    });
  }, [rightViewMode, reactStats, hasOptimized]);

  const getComparisonView = () => {
    if (layoutMode === "swipe") {
      return (
        <div className="comparison-view h-full flex flex-col">
          <div
            ref={swipeContainerRef}
            className={cn(
              "comparison-view-content flex-1 overflow-hidden relative group",
              isResizingSwipe && "cursor-col-resize select-none"
            )}
            onMouseMove={(e) => {
              if (isResizingSwipe && swipeContainerRef.current) {
                const rect = swipeContainerRef.current.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const pos = Math.max(0, Math.min(100, (x / rect.width) * 100));
                setSwipePos(pos);
              }
            }}
            onMouseUp={() => setIsResizingSwipe(false)}
            onMouseLeave={() => setIsResizingSwipe(false)}
          >
            <ZoomPanSyncGroup>
              {/* Bottom Layer: Left Layer */}
              <div className="absolute inset-0">
                <ZoomPanContainer
                  className="w-full h-full bg-preview bg-[url('/bg-grid.svg')] pointer-events-none"
                  contentClassName="flex items-center justify-center inset-0 pointer-events-auto"
                  disablePan={true}
                  fixedCenter={true}
                  showToolbar={false}
                >
                  <div className="relative w-[1000px] h-[600px] shadow-lg bg-white box-border shrink-0 overflow-hidden">
                    <div className="absolute inset-0">
                      {renderView(leftViewMode)}
                    </div>
                  </div>
                </ZoomPanContainer>
              </div>

              {/* Top Layer: Right Layer (Clipped) */}
              <div
                className="absolute inset-0"
                style={{
                  clipPath: `inset(0 0 0 ${swipePos}%)`,
                }}
              >
                <ZoomPanContainer
                  className="w-full h-full bg-transparent pointer-events-none"
                  contentClassName="flex items-center justify-center inset-0 pointer-events-auto"
                  disablePan={true}
                  fixedCenter={true}
                  showToolbar={true}
                >
                  <div className="relative w-[1000px] h-[600px] shadow-lg bg-white box-border shrink-0 overflow-hidden">
                    {renderView(rightViewMode)}
                  </div>
                </ZoomPanContainer>
              </div>
            </ZoomPanSyncGroup>

            {/* Overlay Header - Floating for Swipe Mode */}
            <div className="absolute top-2 left-2 z-20 right-2 flex items-start justify-between pointer-events-none">
              <ViewModeSelector 
                value={leftViewMode} 
                onValueChange={setLeftViewMode} 
                side="left" 
              />
              <ViewModeSelector 
                value={rightViewMode} 
                onValueChange={setRightViewMode} 
                side="right" 
              />
            </div>

            {/* Slider Divider Hit Area */}
            <div
              className="absolute top-0 bottom-0 z-30 w-10 -ml-5 cursor-col-resize flex justify-center group/divider"
              style={{ left: `${swipePos}%` }}
              onMouseDown={(e) => {
                e.preventDefault();
                setIsResizingSwipe(true);
              }}
            >
              {/* Visual 1px Line */}
              <div
                className={cn(
                  "w-[1px] h-full bg-primary/20 group-hover/divider:bg-primary transition-colors",
                  isResizingSwipe && "bg-primary"
                )}
              />
              
              {/* Draggable Circle Button */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-primary rounded-full shadow-lg flex items-center justify-center text-primary-foreground pointer-events-none group-active/divider:scale-95 transition-transform">
                <Split className="h-4 w-4 rotate-90" />
              </div>
            </div>

            {/* Labels */}
            <div
              className="absolute bottom-4 left-4 z-20 px-2 py-1 bg-background/80 backdrop-blur rounded text-[10px] text-muted-foreground border shadow-sm pointer-events-none transition-opacity group-hover:opacity-100 opacity-40"
              style={{ display: swipePos > 10 ? "block" : "none" }}
            >
              ← {leftViewMode === "figma" ? "设计稿" : leftViewMode === "baseline" ? "HTML" : leftViewMode === "optimized" ? "优化版" : "生成版"}
            </div>
            <div
              className="absolute bottom-4 right-4 z-20 px-2 py-1 bg-background/80 backdrop-blur rounded text-[10px] text-muted-foreground border shadow-sm pointer-events-none transition-opacity group-hover:opacity-100 opacity-40"
              style={{ display: swipePos < 90 ? "block" : "none" }}
            >
              {rightViewMode === "figma" ? "设计稿" : rightViewMode === "baseline" ? "HTML" : rightViewMode === "optimized" ? "优化版" : "生成版"} →
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="comparison-view h-full flex flex-col">
        <div className="comparison-view-content flex-1 overflow-hidden relative">
          <ZoomPanSyncGroup>
            <ResizablePanelGroup direction={layoutMode as "horizontal" | "vertical"}>
              <ResizablePanel
                defaultSize={50}
                minSize={20}
                className="comparison-panel-html relative bg-preview border-r overflow-hidden"
              >
                <div className="comparison-panel-header absolute top-2 left-2 z-10 right-2 flex items-start justify-between pointer-events-none flex-nowrap">
                  <div className="flex flex-row items-center gap-2 flex-nowrap min-w-0">
                    <ViewModeSelector 
                      value={leftViewMode} 
                      onValueChange={setLeftViewMode} 
                      side="left" 
                    />
                    
                    {leftViewMode === "baseline" && htmlStats && (
                      <div className="bg-background/80 backdrop-blur px-2 py-1 rounded text-[10px] text-muted-foreground border shadow-sm flex flex-row items-center gap-2 pointer-events-auto">
                        <Tooltip>
                          <TooltipTrigger className="hover:text-foreground cursor-help">
                            {htmlStats.lines} lines
                          </TooltipTrigger>
                          <TooltipContent>Total Lines of Code</TooltipContent>
                        </Tooltip>
                        <span>•</span>
                        <Tooltip>
                          <TooltipTrigger className="hover:text-foreground cursor-help">
                            {htmlStats.resources} res
                          </TooltipTrigger>
                          <TooltipContent>Total Resources</TooltipContent>
                        </Tooltip>
                        <span>•</span>
                        <Tooltip>
                          <TooltipTrigger className="hover:text-foreground cursor-help">
                            {htmlStats.chars} ch
                          </TooltipTrigger>
                          <TooltipContent>Total Character Count</TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                  {/* Actions - 仅在选中的是 baseline 或 React 模式时显示相关操作 */}
                  <div className="comparison-panel-actions flex gap-1 pointer-events-auto bg-background/80 backdrop-blur p-1 rounded border shadow-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={leftViewMode === "baseline" ? openHtmlFolder : openReactFolder}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open Folder</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={leftViewMode === "baseline" ? openHtmlBrowser : openReactBrowser}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open in Browser</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
                <ZoomPanContainer
                  ref={leftContainerRef}
                  className="w-full h-full bg-preview bg-[url('/bg-grid.svg')]"
                  contentClassName="flex items-center justify-center"
                >
                  <div className="comparison-preview-html w-[1000px] h-[600px] shadow-lg bg-white box-border shrink-0">
                    {renderView(leftViewMode)}
                  </div>
                </ZoomPanContainer>
              </ResizablePanel>

              <ResizableHandle withHandle />

              <ResizablePanel
                defaultSize={50}
                minSize={20}
                className="comparison-panel-react relative bg-preview overflow-hidden"
              >
                <div className="comparison-panel-header absolute top-2 left-2 z-10 right-2 flex items-start justify-between pointer-events-none flex-nowrap">
                  <div className="flex flex-row items-center gap-2 flex-nowrap min-w-0">
                    <ViewModeSelector 
                      value={rightViewMode} 
                      onValueChange={setRightViewMode} 
                      side="right" 
                    />
                    
                    {(rightViewMode === "optimized" || rightViewMode === "generated") && reactStats && (
                      <div className="bg-background/80 backdrop-blur px-2 py-1 rounded text-[10px] text-muted-foreground border shadow-sm flex flex-row items-center gap-2 pointer-events-auto">
                        <Tooltip>
                          <TooltipTrigger className="hover:text-foreground cursor-help">
                            {reactStats.lines} lines
                          </TooltipTrigger>
                          <TooltipContent>Total Lines of Code</TooltipContent>
                        </Tooltip>
                        <span>•</span>
                        <Tooltip>
                          <TooltipTrigger className="hover:text-foreground cursor-help">
                            {reactStats.componentCount} comp
                          </TooltipTrigger>
                          <TooltipContent>Components Count</TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                  {/* Actions */}
                  <div className="comparison-panel-actions flex gap-1 pointer-events-auto bg-background/80 backdrop-blur p-1 rounded border shadow-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={rightViewMode === "baseline" ? openHtmlFolder : openReactFolder}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open Folder</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={rightViewMode === "baseline" ? openHtmlBrowser : openReactBrowser}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open in Browser</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
                <ZoomPanContainer
                  ref={rightContainerRef}
                  className="w-full h-full bg-preview bg-[url('/bg-grid.svg')]"
                  contentClassName="flex items-center justify-center"
                >
                  <div className="comparison-preview-react w-[1000px] h-[600px] shadow-lg bg-white box-border overflow-hidden shrink-0">
                    {renderView(rightViewMode)}
                  </div>
                </ZoomPanContainer>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ZoomPanSyncGroup>
        </div>
      </div>
    );
  };

  const getDevView = (type: "html" | "react") => {
    const isHtml = type === "html";

    // HTML Props
    const htmlCode = activeHtmlFile === "index.html" ? htmlContent : cssContent;
    const htmlLanguage = activeHtmlFile === "index.html" ? "html" : "css";
    const updateHtmlCode = (val: string | undefined) => {
      if (!val) return;
      if (activeHtmlFile === "index.html") setHtmlContent(val);
      else setCssContent(val);
    };

    // React Props
    const reactCode =
      activeReactFile === "Page.tsx"
        ? pageCode
        : componentCodes[activeReactFile] || "// Loading...";

    return (
      <ResizablePanelGroup direction="horizontal">
        {/* Code Pane */}
        <ResizablePanel
          defaultSize={33}
          minSize={20}
          className="relative border-r flex flex-col"
        >
          {/* File Toolbar */}
          <div className="h-10 border-b bg-muted/20 flex items-center px-2 z-10 flex-shrink-0 gap-2">
            <Code2 className="h-4 w-4 text-muted-foreground mr-1" />

            {isHtml ? (
              <div className="flex bg-muted/50 rounded p-1 gap-1">
                <button
                  onClick={() => setActiveHtmlFile("index.html")}
                  className={cn(
                    "px-2 py-0.5 text-xs rounded transition-colors",
                    activeHtmlFile === "index.html"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  index.html
                </button>
                <button
                  onClick={() => setActiveHtmlFile("styles.css")}
                  className={cn(
                    "px-2 py-0.5 text-xs rounded transition-colors",
                    activeHtmlFile === "styles.css"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  styles.css
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveReactFile("Page.tsx")}
                  className={cn(
                    "px-2 py-1 text-xs rounded border transition-colors",
                    activeReactFile === "Page.tsx"
                      ? "bg-background border-primary/50 text-foreground"
                      : "bg-transparent border-transparent text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  Page.tsx
                </button>
                <div className="h-4 w-[1px] bg-border mx-1" />
                <Select
                  value={activeReactFile === "Page.tsx" ? "" : activeReactFile}
                  onValueChange={setActiveReactFile}
                >
                  <SelectTrigger className="h-7 w-[200px] text-xs">
                    <SelectValue
                      placeholder={`Components (${components.length})`}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {components.map((c) => (
                      <SelectItem
                        key={c.name}
                        value={c.name}
                        className="text-xs"
                      >
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex-1" />
            {/* Open Actions for Code? Maybe just Folder */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={isHtml ? openHtmlFolder : openReactFolder}
                >
                  <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Open Source Folder</TooltipContent>
            </Tooltip>
          </div>

          <div className="flex-1 overflow-hidden">
            <Editor
              height="100%"
              language={isHtml ? htmlLanguage : "typescript"}
              value={isHtml ? htmlCode : reactCode}
              theme={theme === "dark" ? "vs-dark" : "light"}
              onChange={(val) => isHtml && updateHtmlCode(val)}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                readOnly: !isHtml,
                wordWrap: "off",
              }}
            />
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Preview Pane */}
        <ResizablePanel
          defaultSize={67}
          minSize={20}
          className="relative flex flex-col highlight-checkers"
        >
          <div className="h-10 border-b bg-muted/20 flex items-center px-4 text-xs font-medium text-muted-foreground z-10 flex-shrink-0 justify-between">
            <div className="flex items-center">
              <Eye className="h-4 w-4 mr-2" />
              {isHtml
                ? "实时预览"
                : activeReactFile === "Page.tsx"
                  ? "页面预览"
                  : `${activeReactFile} 预览`}
            </div>
            <div className="flex gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={isHtml ? openHtmlBrowser : openReactBrowser}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>在浏览器中打开</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="absolute top-12 left-2 z-10 flex flex-col items-start gap-1 pointer-events-none">
            {/* Stats Overlay */}
            {isHtml && htmlStats && (
              <div className="bg-background/80 backdrop-blur px-2 py-1 rounded text-[10px] text-muted-foreground border shadow-sm flex gap-2 pointer-events-auto">
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {htmlStats.lines} lines
                  </TooltipTrigger>
                  <TooltipContent>总行数</TooltipContent>
                </Tooltip>
                <span>•</span>
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {htmlStats.resources} res
                  </TooltipTrigger>
                  <TooltipContent>总资源数 (图片等)</TooltipContent>
                </Tooltip>
                <span>•</span>
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {htmlStats.chars} ch
                  </TooltipTrigger>
                  <TooltipContent>总字符数</TooltipContent>
                </Tooltip>
              </div>
            )}
            {!isHtml && activeReactFile === "Page.tsx" && reactStats && (
              <div className="bg-background/80 backdrop-blur px-2 py-1 rounded text-[10px] text-muted-foreground border shadow-sm flex gap-2 pointer-events-auto">
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {reactStats.lines} lines
                  </TooltipTrigger>
                  <TooltipContent>总行数</TooltipContent>
                </Tooltip>
                <span>•</span>
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {reactStats.resources} res
                  </TooltipTrigger>
                  <TooltipContent>
                    Total Resources (Images, etc.)
                  </TooltipContent>
                </Tooltip>
                <span>•</span>
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {reactStats.chars} ch
                  </TooltipTrigger>
                  <TooltipContent>Total Characters</TooltipContent>
                </Tooltip>
                <span>•</span>
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {reactStats.componentCount} comp
                  </TooltipTrigger>
                  <TooltipContent>组件数量</TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>

          <ZoomPanContainer
            className="dev-preview-container flex-1 bg-preview bg-[url('/bg-grid.svg')]"
            contentClassName="flex items-center justify-center p-20"
          >
            {/* Content Wrapper for Shadow/Sizing */}
            <div className="bg-white shadow-sm inline-block shrink-0">
              {isHtml ? (
                <div className="w-[1000px] h-[600px]">
                  <iframe
                    srcDoc={getHtmlPreview()}
                    className="w-full h-full border-none pointer-events-none"
                    title="HTML Preview"
                  />
                </div>
              ) : activeReactFile === "Page.tsx" ? (
                <div className="w-[1000px] h-[600px] overflow-hidden">
                  <PagePreview
                    filePath="Page.tsx"
                    code={pageCode}
                    className="h-full pointer-events-none"
                  />
                </div>
              ) : (
                <div className="min-w-[50px] min-h-[50px]">
                  <ReactCodePreview
                    code={componentCodes[activeReactFile] || ""}
                    loading={!componentCodes[activeReactFile]}
                    className="h-full bg-transparent"
                  />
                </div>
              )}
            </div>
          </ZoomPanContainer>
        </ResizablePanel>
      </ResizablePanelGroup>
    );
  };

  return (
    <div className="verification-workbench flex flex-col h-full w-full bg-background">
      {/* Top Navigation Tab Bar */}
      <div className="flex items-center justify-between border-b px-4 h-12 flex-shrink-0">
        <div className="w-[100px]" /> {/* Spacer */}
        <Tabs
          value={mainMode}
          onValueChange={(v) => {
            setMainMode(v as any);
          }}
          className={devMode ? "w-[400px]" : "w-[200px]"}
        >
          <TabsList className={cn("grid w-full", devMode ? "grid-cols-3" : "grid-cols-1")}>
            <TabsTrigger value="comparison">对比</TabsTrigger>
            {devMode && (
              <>
                <TabsTrigger value="dev-html">Dev (HTML)</TabsTrigger>
                <TabsTrigger value="dev-react">Dev (React)</TabsTrigger>
              </>
            )}
          </TabsList>
        </Tabs>
        <div className="w-[100px] flex justify-end items-center gap-2">
          {/* Dev Mode Switch */}
          <div className="dev-mode-switch flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Dev</span>
                  <Switch
                    checked={devMode}
                    onCheckedChange={setDevMode}
                    className="h-5 w-9"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {devMode ? "关闭 Dev 模式" : "开启 Dev 模式（显示 HTML 和 React 开发视图）"}
              </TooltipContent>
            </Tooltip>
          </div>
          {/* Refresh Button */}
          <div className="flex bg-muted/50 rounded p-1 gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={refreshData}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>刷新数据</TooltipContent>
            </Tooltip>
          </div>
          {/* Layout Toggle */}
          {mainMode === "comparison" && (
            <div className="flex bg-muted/50 rounded p-1 gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={
                      layoutMode === "horizontal" ? "secondary" : "ghost"
                    }
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setLayoutMode("horizontal")}
                  >
                    <Columns className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>水平拆分</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={layoutMode === "vertical" ? "secondary" : "ghost"}
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setLayoutMode("vertical")}
                  >
                    <Rows className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>垂直拆分</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={layoutMode === "swipe" ? "secondary" : "ghost"}
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setLayoutMode("swipe")}
                  >
                    <Split className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>滑动对比</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {mainMode === "comparison" && getComparisonView()}
        {mainMode === "dev-html" && getDevView("html")}
        {mainMode === "dev-react" && getDevView("react")}
      </div>
      <ExportDialog 
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        onExport={handleExportOptimized}
      />
    </div>
  );
}
