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
}

export function FilesView({ filePath, files, onSelectFile }: FilesViewProps) {
  const [content, setContent] = useState<string>("");
  const [initialContent, setInitialContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { state } = usePreview();

  const [previewContent, setPreviewContent] = useState<string>("");
  const currentPreviewSource = useRef<string>("");
  const containerRef = useRef<HTMLDivElement>(null);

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
    return html.replace("<head>", '<head><base href="/output/">');
  };

  useEffect(() => {
    if (!filePath) {
      setContent("");
      setInitialContent("");
      return;
    }

    setLoading(true);
    const filename = filePath.split("/").pop();

    // Fetch editor content
    fetch(`/api/files/${filename}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load file");
        return res.json();
      })
      .then((data) => {
        const text = data.content;
        setContent(text);
        setInitialContent(text);

        // If it's an HTML file, update preview immediately
        if (filename?.endsWith(".html")) {
          setPreviewContent(injectBaseUrl(text));
          currentPreviewSource.current = filename;
        } else {
          // If not HTML, try to load index.html for preview
          // Optimization: If we are already previewing index.html, don't reload to avoid flickering
          if (currentPreviewSource.current === "index.html") {
            return;
          }

          fetch("/api/files/index.html")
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
  }, [filePath]);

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
    const filename = filePath.split("/").pop();
    if (!filename) return;
    window.open(`/output/${filename}`, "_blank");
  };

  const handleOpenInFileManager = () => {
    if (!filePath) return;
    fetch("/api/open-directory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ filePath }),
    }).catch((err) => console.error("Failed to open directory", err));
  };

  if (!filePath) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/20 text-muted-foreground">
        {t("translations.files.selectFile")}
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-background">
      <ResizablePanelGroup direction="horizontal">
        <ResizablePanel defaultSize={30} minSize={20}>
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
            <div className="flex-1 overflow-hidden">
              <PreviewArea
                html={previewContent}
                hideToolbar={true}
                baseWidth={state.baseWidth}
                baseHeight={state.baseHeight}
              />
            </div>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
