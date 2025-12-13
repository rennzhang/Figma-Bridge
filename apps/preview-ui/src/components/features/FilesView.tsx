import { useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Loader2,
  ExternalLink,
  FolderOpen,
  FileCode,
  FileJson,
  FileType2,
  File,
} from "lucide-react";
import Editor from "@monaco-editor/react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { usePreview } from "@/context/PreviewContext";
import { PreviewArea } from "@/components/features/PreviewArea";
import {
  ReactCodePreview,
  PagePreview,
} from "@/components/features/ReactCodePreview";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface FilesViewProps {
  filePath: string | null;
  files: any[];
  onSelectFile: (path: string) => void;
  apiPrefix?: string;
  previewBaseUrl?: string;
  showPreview?: boolean;
  useProjectPreview?: boolean;
}

export function FilesView({
  filePath,
  files,
  onSelectFile,
  apiPrefix = "/api/files",
  previewBaseUrl = "/output/",
  showPreview = true,
  useProjectPreview = false,
}: FilesViewProps) {
  const [content, setContent] = useState<string>("");
  const [initialContent, setInitialContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { state, updateState, setSelectedLayerId, selectedLayerId } =
    usePreview();

  const [previewContent, setPreviewContent] = useState<string>("");
  const currentPreviewSource = useRef<string>("");
  const containerRef = useRef<HTMLDivElement>(null);
  const extractionReport = useRef<any[] | null>(null);

  // Fetch report once if needed
  useEffect(() => {
    if (useProjectPreview && !extractionReport.current) {
      fetch("/api/project-files/src/generated/extraction-report.json")
        .then((res) => res.json())
        .then((data) => {
          extractionReport.current = data;
        })
        .catch((e) => console.warn("Failed to load report", e));
    }
  }, [useProjectPreview]);

  // Backward Sync: Selection -> File
  useEffect(() => {
    if (!selectedLayerId || !useProjectPreview || !extractionReport.current)
      return;

    // Find component containing this instance
    const report = extractionReport.current;

    // Debug log
    // console.log("Searching for component with instance:", selectedLayerId);

    const component = report.find(
      (c: any) => c.instanceIds && c.instanceIds.includes(selectedLayerId)
    );

    if (component) {
      const targetPath = `src/generated/components/${component.name}.tsx`;
      // Only switch if not already selected to avoid loop/jitter
      // We check if filePath contains the component name, assuming unique names
      if (!filePath?.endsWith(targetPath)) {
        // console.log("Auto-switching to:", targetPath);
        onSelectFile(targetPath);
      }
    }
  }, [selectedLayerId, useProjectPreview, filePath]);

  useEffect(() => {
    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;
    const prevHtmlOverscroll = htmlStyle.overscrollBehaviorX;
    const prevBodyOverscroll = bodyStyle.overscrollBehaviorX;

    htmlStyle.overscrollBehaviorX = "none";
    bodyStyle.overscrollBehaviorX = "none";

    return () => {
      htmlStyle.overscrollBehaviorX = prevHtmlOverscroll;
      bodyStyle.overscrollBehaviorX = prevBodyOverscroll;
    };
  }, []);

  useEffect(() => {
    const handleGlobalWheel = (e: WheelEvent) => {
      const container = containerRef.current;
      if (!container) return;
      if (!container.contains(e.target as Node)) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;

      const target = e.target as HTMLElement | null;
      const isEditorArea =
        target?.closest(".monaco-scrollable-element") ||
        target?.closest(".monaco-editor");

      // Allow Monaco to handle its own scroll; block other horizontal swipes
      if (isEditorArea) return;

      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener("wheel", handleGlobalWheel, {
      passive: false,
      capture: true,
    });

    return () => {
      window.removeEventListener("wheel", handleGlobalWheel, true);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditorArea =
        target?.closest(".monaco-scrollable-element") ||
        target?.closest(".monaco-editor");

      if (isEditorArea) {
        return;
      }

      // Prevent browser back/forward navigation on horizontal scroll outside editor
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
      }
    };

    container.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, []);

  const injectBaseUrl = (html: string) => {
    if (!html) return "";
    if (html.includes("<base")) return html;
    // ensure previewBaseUrl ends with /
    const base = previewBaseUrl.endsWith("/")
      ? previewBaseUrl
      : `${previewBaseUrl}/`;
    return html.replace("<head>", `<head><base href="${base}">`);
  };

  useEffect(() => {
    if (!filePath) {
      setContent("");
      setInitialContent("");
      return;
    }

    setLoading(true);

    let fetchPath = "";
    if (apiPrefix === "/api/files") {
      fetchPath = `${apiPrefix}/${filePath.split("/").pop()}`;
    } else {
      // Quick hack: remove the first directory component from filePath
      const parts = filePath.split("/");
      const displayPath = parts.slice(1).join("/");
      fetchPath = `${apiPrefix}/${displayPath}`;
    }

    // If it's a project file (starts with src/generated/components/Component_), load report and highlight
    const isComponent =
      apiPrefix === "/api/project-files" &&
      filePath.includes("src/generated/components/Component_");

    fetch(fetchPath)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load file");
        return res.json();
      })
      .then((data) => {
        const text = data.content;
        setContent(text);
        setInitialContent(text);

        // If it's an HTML file, update preview immediately
        if (filePath?.endsWith(".html")) {
          setPreviewContent(injectBaseUrl(text));
          currentPreviewSource.current = filePath;
        } else if (isComponent) {
          // It's a component. Try to find exampleInstanceId from report.
          // Fetch report
          fetch("/api/project-files/src/generated/extraction-report.json")
            .then((res) => res.json())
            .then((report) => {
              if (!extractionReport.current) {
                extractionReport.current = report;
              }
            })
            .catch((e) => console.warn("Failed to load report", e));
        } else {
          // If not HTML, try to load index.html for preview
          if (currentPreviewSource.current === "index.html") {
            return;
          }

          const indexPath =
            apiPrefix === "/api/files"
              ? `${apiPrefix}/index.html`
              : `${apiPrefix}/index.html`;

          fetch(indexPath)
            .then((res) => {
              if (res.ok) return res.json();
              throw new Error("No index.html");
            })
            .then((data) => {
              setPreviewContent(injectBaseUrl(data.content));
              currentPreviewSource.current = "index.html";
            })
            .catch(() => {
              // If index.html fails, maybe keep previous preview or show nothing
            });
        }
      })
      .catch((err) => {
        console.error("Failed to load file content", err);
        setContent("");
        setInitialContent("");
      })
      .finally(() => setLoading(false));
  }, [filePath, apiPrefix]);

  // Update preview when content changes (for HTML files)
  useEffect(() => {
    if (filePath?.endsWith(".html")) {
      const timer = setTimeout(() => {
        setPreviewContent(injectBaseUrl(content));
      }, 500); // Debounce for 500ms to avoid too many re-renders
      return () => clearTimeout(timer);
    }
  }, [content, filePath]);

  const getLanguage = (path: string) => {
    if (path.endsWith(".html")) return "html";
    if (path.endsWith(".css")) return "css";
    if (path.endsWith(".js") || path.endsWith(".jsx")) return "javascript";
    if (path.endsWith(".ts") || path.endsWith(".tsx")) return "typescript";
    if (path.endsWith(".json")) return "json";
    return "plaintext";
  };

  const getFileIcon = (path: string) => {
    if (path.endsWith(".html"))
      return <FileCode className="h-4 w-4 text-orange-500" />;
    if (path.endsWith(".css"))
      return <FileType2 className="h-4 w-4 text-blue-500" />;
    if (path.endsWith(".js") || path.endsWith(".jsx"))
      return <FileCode className="h-4 w-4 text-yellow-500" />;
    if (path.endsWith(".ts") || path.endsWith(".tsx"))
      return <FileCode className="h-4 w-4 text-blue-400" />;
    if (path.endsWith(".json"))
      return <FileJson className="h-4 w-4 text-green-500" />;
    return <File className="h-4 w-4 text-muted-foreground" />;
  };

  const handleOpenInBrowser = () => {
    if (!filePath) return;
    const parts = filePath.split("/");
    const relative = parts.slice(1).join("/");
    window.open(`${previewBaseUrl}${relative}`, "_blank");
  };

  const handleOpenInFileManager = () => {
    if (!filePath) return;
    fetch("/api/open-directory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filePath:
          apiPrefix === "/api/project-files"
            ? filePath
            : filePath.split("/").pop(),
      }),
    }).catch((err) => console.error("Failed to open directory", err));
  };

  if (!filePath) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/20 text-muted-foreground">
        {t("translations.files.selectFile")}
      </div>
    );
  }

  const EditorPane = (
    <div className="flex h-full flex-col">
      {/* Tabs Bar */}
      <div className="flex items-center border-b bg-muted/20 overflow-x-auto no-scrollbar">
        {files.map((file) => (
          <button
            key={file.path}
            onClick={() => onSelectFile(file.path)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-sm border-r border-border min-w-fit transition-all hover:bg-background/50",
              filePath === file.path
                ? "bg-background font-medium text-foreground border-t-2 border-t-primary"
                : "text-muted-foreground bg-transparent border-t-2 border-t-transparent opacity-70 hover:opacity-100"
            )}
          >
            {getFileIcon(file.path)}
            {file.name}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="flex-1 overflow-hidden relative overscroll-x-none"
        style={{ overscrollBehaviorX: "none" }}
      >
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}
        <Editor
          height="100%"
          language={getLanguage(filePath)}
          value={content}
          theme={theme === "dark" ? "vs-dark" : "light"}
          onChange={(value) => setContent(value || "")}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            wordWrap: "off",
            scrollBeyondLastLine: false,
            scrollbar: {
              horizontal: "auto",
            },
          }}
        />
      </div>
    </div>
  );

  if (!showPreview) {
    return <div className="h-full w-full bg-background">{EditorPane}</div>;
  }

  return (
    <div className="h-full w-full bg-background">
      <ResizablePanelGroup direction="horizontal">
        <ResizablePanel defaultSize={30} minSize={20}>
          {EditorPane}
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel defaultSize={70} minSize={30} collapsible>
          <div className="flex h-full flex-col">
            {/* Preview Header */}
            <div className="flex items-center justify-end gap-1 border-b bg-muted/20 px-2 py-1">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={handleOpenInBrowser}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("translations.files.openInBrowser")}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={handleOpenInFileManager}
                    >
                      <FolderOpen className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("translations.files.openInFileManager")}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <div className="files-view-preview-content flex-1 overflow-hidden">
              {useProjectPreview ? (
                // React 项目预览：根据文件类型选择预览方式
                filePath?.includes("Page.tsx") ||
                filePath?.includes("PageRaw.tsx") ? (
                  // 整页预览（Page/PageRaw）
                  <PagePreview
                    filePath={filePath || ""}
                    code={content}
                    apiPrefix={apiPrefix}
                    componentBasePath={filePath?.includes("optimized") ? "src/optimized" : "src/generated"}
                  />
                ) : filePath?.includes("components/Component_") ? (
                  // 单组件预览
                  <ReactCodePreview
                    code={content}
                    name={
                      filePath.split("/").pop()?.replace(".tsx", "") ||
                      "Component"
                    }
                  />
                ) : (
                  // 其他源文件（不可预览）
                  <div className="files-view-source-only flex h-full flex-col items-center justify-center p-8 text-center text-muted-foreground bg-muted/10">
                    <div className="files-view-source-icon mb-4 rounded-full bg-muted/20 p-4">
                      <FileCode className="h-8 w-8 opacity-50" />
                    </div>
                    <h3 className="files-view-source-title mb-2 text-lg font-medium text-foreground">
                      {t("translations.files.sourceCodeOnly")}
                    </h3>
                    <p className="files-view-source-hint max-w-xs text-sm">
                      选择 Page.tsx、PageRaw.tsx 或 Component_xxx.tsx
                      文件查看预览
                    </p>
                  </div>
                )
              ) : filePath?.includes("components/Component_") ? (
                <ReactCodePreview
                  code={content}
                  name={
                    filePath.split("/").pop()?.replace(".tsx", "") ||
                    "Component"
                  }
                />
              ) : filePath?.includes("src/generated") ? (
                <div className="files-view-source-only flex h-full flex-col items-center justify-center p-8 text-center text-muted-foreground bg-muted/10">
                  <div className="files-view-source-icon mb-4 rounded-full bg-muted/20 p-4">
                    <FileCode className="h-8 w-8 opacity-50" />
                  </div>
                  <h3 className="files-view-source-title mb-2 text-lg font-medium text-foreground">
                    {t("translations.files.sourceCodeOnly")}
                  </h3>
                  <p className="files-view-source-hint max-w-xs text-sm">
                    {t("translations.files.selectComponentHint")}
                  </p>
                </div>
              ) : (
                <PreviewArea
                  html={previewContent}
                  hideToolbar={true}
                  baseWidth={state.baseWidth}
                  baseHeight={state.baseHeight}
                />
              )}
            </div>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
