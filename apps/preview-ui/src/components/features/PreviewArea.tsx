import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Moon, Sun, LayoutGrid, PanelLeft, PanelRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/context/ThemeContext";

interface PreviewAreaProps {
  html: string | null;
  debugHtml?: string | null;
  debugCss?: string | null;
  baseWidth?: number;
  baseHeight?: number;
  className?: string;
  hideToolbar?: boolean;
}

export function PreviewArea({
  html,
  debugHtml,
  debugCss,
  baseWidth,
  baseHeight,
  className,
  hideToolbar,
}: PreviewAreaProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const { theme, setTheme } = useTheme();
  const [showGrid, setShowGrid] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    if (iframeRef.current && html) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        let content = html;
        if (showGrid && debugHtml) {
          // Inject debug HTML before closing body tag
          content = content.replace("</body>", `${debugHtml}</body>`);
        }
        if (showGrid && debugCss) {
          // Inject debug CSS before closing head tag
          content = content.replace(
            "</head>",
            `<style>${debugCss}</style></head>`
          );
        }
        doc.write(content);
        doc.close();
      }
    }
  }, [html, debugHtml, debugCss, showGrid]);

  const isFixedSize = baseWidth !== undefined && baseHeight !== undefined;

  return (
    <div className={cn("flex h-full flex-col bg-muted/20", className)}>
      {!hideToolbar && (
        <div className="flex items-center justify-between border-b bg-background px-4 py-2">
          <div className="flex items-center gap-2">
            {isFixedSize && (
              <span className="text-xs text-muted-foreground">
                {baseWidth} x {baseHeight} ({Math.round(scale * 100)}%)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn("h-8 w-8", showGrid && "bg-accent")}
                    onClick={() => setShowGrid(!showGrid)}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("translations.toolbar.debug")}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      )}

      <div
        className={cn(
          "flex-1 overflow-auto",
          isFixedSize ? "p-8 flex items-center justify-center" : "bg-white"
        )}
      >
        <div
          className={cn(
            "relative bg-white shadow-sm transition-all duration-200",
            !isFixedSize && "h-full w-full"
          )}
          style={
            isFixedSize
              ? {
                  width: baseWidth,
                  height: baseHeight,
                  transform: `scale(${scale})`,
                  transformOrigin: "center center",
                }
              : undefined
          }
        >
          <iframe
            ref={iframeRef}
            className="h-full w-full border-0"
            title="Preview"
            sandbox="allow-same-origin allow-scripts"
          />
        </div>
      </div>
    </div>
  );
}
