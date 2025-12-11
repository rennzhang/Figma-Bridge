import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { FolderOpen, Copy, Check } from "lucide-react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

interface CodeViewProps {
  filePath: string | null;
}

function getLanguage(filePath: string): string {
  if (filePath.endsWith(".tsx") || filePath.endsWith(".ts"))
    return "typescript";
  if (filePath.endsWith(".jsx") || filePath.endsWith(".js"))
    return "javascript";
  if (filePath.endsWith(".css")) return "css";
  if (filePath.endsWith(".json")) return "json";
  if (filePath.endsWith(".html")) return "html";
  return "text";
}

export function CodeView({ filePath }: CodeViewProps) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    if (!filePath) {
      setContent(null);
      return;
    }

    setLoading(true);
    // Extract filename from path
    const filename = filePath.split("/").pop();
    fetch(`/api/files/${filename}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load file");
        return res.text();
      })
      .then((text) => setContent(text))
      .catch((err) => {
        console.error("Failed to load file content", err);
        setContent(null);
      })
      .finally(() => setLoading(false));
  }, [filePath]);

  const handleOpenDirectory = async () => {
    try {
      await fetch("/api/open-directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath }),
      });
    } catch (err) {
      console.error("Failed to open directory", err);
    }
  };

  const handleCopyCode = async () => {
    if (content) {
      try {
        await navigator.clipboard.writeText(content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error("Failed to copy code", err);
      }
    }
  };

  if (!filePath) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/20 text-muted-foreground">
        {t("translations.files.selectFile")}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-muted/20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-muted/20">
      <div className="flex items-center justify-between border-b bg-background px-4 py-2">
        <div className="text-sm font-medium text-muted-foreground truncate">
          {filePath}
        </div>
        <div className="flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={handleOpenDirectory}
                >
                  <FolderOpen className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {t("translations.toolbar.openDirectory")}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={handleCopyCode}
                >
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {copied
                  ? t("translations.toolbar.copied")
                  : t("translations.toolbar.copyCode")}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-4">
        <div className="rounded-md border bg-background shadow-sm overflow-hidden">
          <SyntaxHighlighter
            language={getLanguage(filePath || "")}
            style={vscDarkPlus}
            customStyle={{ margin: 0, borderRadius: "0.375rem" }}
            showLineNumbers={true}
          >
            {content || ""}
          </SyntaxHighlighter>
        </div>
      </div>
    </div>
  );
}
