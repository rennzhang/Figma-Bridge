import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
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
  RefreshCw,
  Sparkles,
  Image,
  FileCode,
} from "lucide-react";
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

interface VerificationWorkbenchProps {
  apiPrefix?: string;
}

export function VerificationWorkbench({
  apiPrefix = "/api/project-files",
}: VerificationWorkbenchProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  // --- State ---
  const [mainMode, setMainMode] = useState<
    "comparison" | "dev-html" | "dev-react"
  >("comparison");

  const [layoutMode, setLayoutMode] = useState<"horizontal" | "vertical">(
    "horizontal"
  );

  // React Source Mode: generated (原始生成) vs optimized (AI优化后)
  const [reactSourceMode, setReactSourceMode] = useState<"generated" | "optimized">("generated");
  const [hasOptimized, setHasOptimized] = useState(false);
  const [optimizedPageCode, setOptimizedPageCode] = useState<string>("");
  const [optimizedComponents, setOptimizedComponents] = useState<any[]>([]);
  const [optimizedComponentCodes, setOptimizedComponentCodes] = useState<Record<string, string>>({});

  // Baseline Mode: html (渲染预览) vs png (原始设计稿)
  const [baselineMode, setBaselineMode] = useState<"html" | "png">("html");
  const [hasFigmaRender, setHasFigmaRender] = useState(false);
  const [figmaRenderUrl, setFigmaRenderUrl] = useState<string>("");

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

  const refreshData = useCallback(() => {
    // ... existing refresh logic ...
    const ts = Date.now();
    console.log("[VerificationWorkbench] Refreshing data...", ts);

    // 1. Load HTML Baseline
    fetch(`http://localhost:7788/output/index.html?t=${ts}`)
      .then((res) => res.text())
      .then((html) => {
        let injectedHtml = html.replace(
          "<head>",
          '<head><base href="http://localhost:7788/output/" />'
        );
        injectedHtml = injectedHtml.replace(
          /window\.addEventListener\('DOMContentLoaded'[\s\S]*?fit\(\)[\s\S]*?\}\);/gi,
          "/* Auto-scaling disabled */"
        );
        setHtmlContent(injectedHtml);
        console.log("[VerificationWorkbench] HTML loaded");
      })
      .catch((e) => console.error("Failed to load index.html", e));

    // 2. Load CSS
    fetch(`http://localhost:7788/output/styles.css?t=${ts}`)
      .then((res) => res.text())
      .then((css) => setCssContent(css))
      .catch((e) => console.error("Failed to load styles.css", e));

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

    // 7. Check and Load Figma Render PNG (if exists)
    const pngUrl = `http://localhost:7788/output/figma-render.png?t=${ts}`;
    fetch(pngUrl, { method: "HEAD" })
      .then((res) => {
        if (res.ok) {
          setHasFigmaRender(true);
          setFigmaRenderUrl(pngUrl);
          console.log("[VerificationWorkbench] figma-render.png available");
        } else {
          setHasFigmaRender(false);
          setFigmaRenderUrl("");
        }
      })
      .catch(() => {
        setHasFigmaRender(false);
        setFigmaRenderUrl("");
      });
  }, [apiPrefix]);

  const refreshDataRef = useRef(refreshData);
  refreshDataRef.current = refreshData;

  useEffect(() => {
    refreshDataRef.current();
  }, []); // Only on mount

  // SSE Auto Refresh - 监听服务器的 composition 事件
  useEffect(() => {
    const evtSource = new EventSource("http://localhost:7788/events");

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
      console.error("[VerificationWorkbench] SSE error", e);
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
      await fetch("http://localhost:7788/api/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, type }),
      });
    } catch (e) {
      console.error("Failed to open", e);
    }
  };

  const openHtmlFolder = () => handleOpen("output", "file");
  const openHtmlBrowser = () =>
    handleOpen("http://localhost:7788/output/index.html", "url");

  // React Folder:
  const openReactFolder = () => handleOpen("dist-react/src/generated", "file");
  const openReactBrowser = () =>
    handleOpen("http://localhost:7788/preview", "url");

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
    const code = reactSourceMode === "optimized" ? optimizedPageCode : pageCode;
    const comps = reactSourceMode === "optimized" ? optimizedComponents : components;
    if (!code) return null;
    const lines = code.split("\n").length;
    const chars = code.length;
    const componentCount = comps.length;
    const resourceMatches =
      code.match(/(?:src="|url\()['"]?([^'"()]+)/g) || [];
    const resources = resourceMatches.length;
    return { lines, chars, componentCount, resources };
  }, [pageCode, components, optimizedPageCode, optimizedComponents, reactSourceMode]);

  // --- Helper Functions (Not Components) ---
  const getComparisonView = () => (
    <div className="comparison-view h-full flex flex-col">
      <div className="comparison-view-content flex-1 overflow-hidden relative">
        <ZoomPanSyncGroup>
          <ResizablePanelGroup direction={layoutMode}>
            <ResizablePanel
              defaultSize={50}
              minSize={20}
              className="comparison-panel-html relative bg-preview border-r"
            >
              <div className="comparison-panel-header absolute top-2 left-2 z-10 right-2 flex items-start justify-between pointer-events-none">
                <div className="flex flex-row items-center gap-2">
                  {/* Baseline Mode Toggle: HTML vs PNG */}
                  <div className="baseline-mode-toggle flex bg-background/80 backdrop-blur rounded border shadow-sm p-0.5 gap-0.5 pointer-events-auto">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => setBaselineMode("html")}
                          className={cn(
                            "px-2 py-1 text-xs rounded transition-colors flex items-center gap-1",
                            baselineMode === "html"
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                          )}
                        >
                          <FileCode className="h-3 w-3" />
                          HTML
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>HTML 渲染预览</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => hasFigmaRender && setBaselineMode("png")}
                          disabled={!hasFigmaRender}
                          className={cn(
                            "px-2 py-1 text-xs rounded transition-colors flex items-center gap-1",
                            baselineMode === "png"
                              ? "bg-primary text-primary-foreground"
                              : hasFigmaRender
                                ? "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                : "text-muted-foreground/40 cursor-not-allowed"
                          )}
                        >
                          <Image className="h-3 w-3" />
                          Design
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {hasFigmaRender ? "Figma 原始设计稿" : "尚无设计稿图片"}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  {htmlStats && (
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
                {/* Actions */}
                <div className="comparison-panel-actions flex gap-1 pointer-events-auto bg-background/80 backdrop-blur p-1 rounded border shadow-sm">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={openHtmlFolder}
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Open Output Folder</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={openHtmlBrowser}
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
                  {baselineMode === "html" ? (
                    <iframe
                      srcDoc={getHtmlPreview()}
                      className="w-full h-full border-none pointer-events-none"
                      title="HTML Baseline"
                    />
                  ) : (
                    <img
                      src={figmaRenderUrl}
                      alt="Figma Design"
                      className="figma-design-preview w-full h-full object-contain"
                      style={{
                        imageRendering: 'crisp-edges',
                        WebkitFontSmoothing: 'antialiased',
                        filter: 'contrast(1.02) brightness(1.005)',
                      }}
                    />
                  )}
                </div>
              </ZoomPanContainer>
            </ResizablePanel>

            <ResizableHandle withHandle />

            <ResizablePanel
              defaultSize={50}
              minSize={20}
              className="comparison-panel-react relative bg-preview"
            >
              <div className="comparison-panel-header absolute top-2 left-2 z-10 right-2 flex items-start justify-between pointer-events-none">
                <div className="flex flex-row items-center gap-2">
                  {/* Source Mode Toggle: Generated vs Optimized */}
                  <div className="react-source-toggle flex bg-background/80 backdrop-blur rounded border shadow-sm p-0.5 gap-0.5 pointer-events-auto">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => setReactSourceMode("generated")}
                          className={cn(
                            "px-2 py-1 text-xs rounded transition-colors flex items-center gap-1",
                            reactSourceMode === "generated"
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                          )}
                        >
                          <Code2 className="h-3 w-3" />
                          Generated
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>原始机器生成代码</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => hasOptimized && setReactSourceMode("optimized")}
                          disabled={!hasOptimized}
                          className={cn(
                            "px-2 py-1 text-xs rounded transition-colors flex items-center gap-1",
                            reactSourceMode === "optimized"
                              ? "bg-primary text-primary-foreground"
                              : hasOptimized
                                ? "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                : "text-muted-foreground/40 cursor-not-allowed"
                          )}
                        >
                          <Sparkles className="h-3 w-3" />
                          Optimized
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {hasOptimized ? "AI 优化后代码" : "尚无优化版本 (使用 figma-layout-optimizer skill 生成)"}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  {reactStats && (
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
                        <TooltipContent>
                          Extracted Components Count
                        </TooltipContent>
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
                        onClick={openReactFolder}
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Open Source Folder</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={openReactBrowser}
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
                  <PagePreview
                    filePath="Page.tsx"
                    code={reactSourceMode === "optimized" ? optimizedPageCode : pageCode}
                    componentBasePath={reactSourceMode === "optimized" ? "src/optimized" : "src/generated"}
                    className="h-full w-full pointer-events-none"
                  />
                </div>
              </ZoomPanContainer>
            </ResizablePanel>
          </ResizablePanelGroup>
        </ZoomPanSyncGroup>
      </div>
    </div>
  );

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
                ? "Live Preview"
                : activeReactFile === "Page.tsx"
                  ? "Page Preview"
                  : `${activeReactFile} Preview`}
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
                <TooltipContent>Open in Browser</TooltipContent>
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
            {!isHtml && activeReactFile === "Page.tsx" && reactStats && (
              <div className="bg-background/80 backdrop-blur px-2 py-1 rounded text-[10px] text-muted-foreground border shadow-sm flex gap-2 pointer-events-auto">
                <Tooltip>
                  <TooltipTrigger className="hover:text-foreground cursor-help">
                    {reactStats.lines} lines
                  </TooltipTrigger>
                  <TooltipContent>Total Lines of Code</TooltipContent>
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
                  <TooltipContent>Extracted Components Count</TooltipContent>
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
    <div className="flex flex-col h-full w-full bg-background">
      {/* Top Navigation Tab Bar */}
      <div className="flex items-center justify-between border-b px-4 h-12 flex-shrink-0">
        <div className="w-[100px]" /> {/* Spacer */}
        <Tabs
          value={mainMode}
          onValueChange={(v) => {
            setMainMode(v as any);
          }}
          className="w-[400px]"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="comparison">Comparison</TabsTrigger>
            <TabsTrigger value="dev-html">Dev (HTML)</TabsTrigger>
            <TabsTrigger value="dev-react">Dev (React)</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="w-[100px] flex justify-end">
          <div className="flex bg-muted/50 rounded p-1 gap-1 mr-2">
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
              <TooltipContent>Refresh Data</TooltipContent>
            </Tooltip>
          </div>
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
                <TooltipContent>Horizontal Split</TooltipContent>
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
                <TooltipContent>Vertical Split</TooltipContent>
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
    </div>
  );
}
