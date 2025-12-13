import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LayoutGrid, Minus, Plus, RotateCcw, RefreshCw } from "lucide-react";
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
  onRefresh?: () => void;
  /** 当前选中的图层 ID，用于高亮显示 */
  selectedLayerId?: string | null;
}

export function PreviewArea({
  html,
  debugHtml,
  debugCss,
  baseWidth,
  baseHeight,
  className,
  hideToolbar,
  onRefresh,
  selectedLayerId,
}: PreviewAreaProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { t } = useTranslation();
  const { theme } = useTheme();

  // State for UI sync
  const [scaleDisplay, setScaleDisplay] = useState(1);
  const [showGrid, setShowGrid] = useState(true);

  // Refs for performance (Direct DOM manipulation)
  const transform = useRef({ x: 0, y: 0, scale: 1 });
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const updateTimeout = useRef<ReturnType<typeof setTimeout>>();
  const willChangeTimeout = useRef<ReturnType<typeof setTimeout>>();

  const isFixedSize =
    baseWidth !== undefined &&
    baseHeight !== undefined &&
    baseWidth > 0 &&
    baseHeight > 0;

  // Throttled UI update for scale label
  const updateUi = () => {
    if (updateTimeout.current) clearTimeout(updateTimeout.current);
    updateTimeout.current = setTimeout(() => {
      setScaleDisplay(transform.current.scale);
    }, 100);
  };

  const setInteracting = (interacting: boolean) => {
    if (!contentRef.current) return;

    if (interacting) {
      if (willChangeTimeout.current) clearTimeout(willChangeTimeout.current);
      contentRef.current.style.willChange = "transform";
    } else {
      if (willChangeTimeout.current) clearTimeout(willChangeTimeout.current);
      willChangeTimeout.current = setTimeout(() => {
        if (contentRef.current) {
          contentRef.current.style.willChange = "auto";
        }
      }, 300); // 300ms debounce to restore clarity
    }
  };

  const applyTransform = () => {
    if (contentRef.current && isFixedSize) {
      const { x, y, scale } = transform.current;
      contentRef.current.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${scale})`;
    }
  };

  /* Reset view helper */
  const resetView = () => {
    transform.current = { x: 0, y: 0, scale: 1 };
    applyTransform();
    setScaleDisplay(1);
    setInteracting(false); // Force crisp immediately
  };

  // Helper to change scale programmatically (buttons)
  const adjustScale = (delta: number) => {
    let newScale = transform.current.scale + delta;
    newScale = Math.min(Math.max(newScale, 0.1), 10);
    transform.current.scale = newScale;

    // Programmatic change: momentarily enable optimization then clear
    setInteracting(true);
    applyTransform();
    setScaleDisplay(newScale);
    setInteracting(false);
  };

  useEffect(() => {
    if (iframeRef.current && html) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        let content = html;
        if (showGrid && debugHtml) {
          content = content.replace("</body>", `${debugHtml}</body>`);
        }
        if (showGrid && debugCss) {
          content = content.replace(
            "</head>",
            `<style>${debugCss}</style></head>`
          );
        }
        doc.write(content);
        doc.close();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, debugHtml, debugCss, showGrid]);

  // 高亮选中图层的 useEffect
  useEffect(() => {
    if (!iframeRef.current) return;
    const doc = iframeRef.current.contentDocument;
    if (!doc) return;

    const HIGHLIGHT_STYLE_ID = "bridge-layer-highlight-style";
    const HIGHLIGHT_CLASS = "bridge-layer-highlighted";

    // 移除旧的高亮样式
    const existingStyle = doc.getElementById(HIGHLIGHT_STYLE_ID);
    if (existingStyle) {
      existingStyle.remove();
    }

    // 移除旧的高亮 class
    const oldHighlighted = doc.querySelectorAll(`.${HIGHLIGHT_CLASS}`);
    oldHighlighted.forEach((el) => el.classList.remove(HIGHLIGHT_CLASS));

    // 如果没有选中图层，退出
    if (!selectedLayerId) return;

    // 查找选中的元素
    const targetElement = doc.querySelector(
      `[data-layer-id="${selectedLayerId}"]`
    );
    if (!targetElement) return;

    // 添加高亮 class
    targetElement.classList.add(HIGHLIGHT_CLASS);

    // 注入高亮样式
    const styleEl = doc.createElement("style");
    styleEl.id = HIGHLIGHT_STYLE_ID;
    styleEl.textContent = `
      .${HIGHLIGHT_CLASS} {
        outline: 2px solid #ef4444 !important;
        outline-offset: 1px !important;
        box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.2) !important;
      }
    `;
    doc.head.appendChild(styleEl);

    // 滚动到高亮元素（可选）
    targetElement.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selectedLayerId, html]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Initialize transform or reset
    if (isFixedSize) {
      applyTransform();
    } else {
      if (contentRef.current) {
        contentRef.current.style.transform = "";
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();

      // Start interaction
      setInteracting(true);

      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const delta = -e.deltaY;
        const factor = 0.001 * 3;
        let newScale = transform.current.scale + delta * factor;
        newScale = Math.min(Math.max(newScale, 0.1), 10);
        transform.current.scale = newScale;
      } else {
        // Pan
        transform.current.x -= e.deltaX;
        transform.current.y -= e.deltaY;
      }
      applyTransform();
      updateUi();

      // Schedule end interaction
      setInteracting(false);
    };

    // Prevent native gestures (Mac Pinch)
    const onGestureStart = (e: any) => e.preventDefault();
    const onGestureChange = (e: any) => e.preventDefault();
    const onGestureEnd = (e: any) => e.preventDefault();

    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("gesturestart", onGestureStart);
    container.addEventListener("gesturechange", onGestureChange);
    container.addEventListener("gestureend", onGestureEnd);

    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("gesturestart", onGestureStart);
      container.removeEventListener("gesturechange", onGestureChange);
      container.removeEventListener("gestureend", onGestureEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseWidth, baseHeight, isFixedSize]);

  /* Drag Handlers */
  const onMouseDown = (e: React.MouseEvent) => {
    // Left drag (primary) or Middle/Right/Shift+Left
    if (e.button === 0 || e.button === 1 || e.button === 2) {
      isDragging.current = true;
      dragStart.current = { x: e.clientX, y: e.clientY };
      setInteracting(true);
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;

    transform.current.x += dx;
    transform.current.y += dy;

    dragStart.current = { x: e.clientX, y: e.clientY };
    applyTransform();

    // Refresh interaction timeout
    setInteracting(true);
    setInteracting(false);
  };

  const onMouseUp = () => {
    isDragging.current = false;
    setInteracting(false);
  };

  return (
    <div
      className={cn(
        "preview-area flex h-full flex-col bg-preview",
        className
      )}
    >
      {!hideToolbar && (
        <div className="flex items-center justify-between border-b bg-background px-4 py-2 z-10">
          <div className="flex items-center gap-2">
            {isFixedSize && (
              <span className="text-xs text-muted-foreground mr-2">
                {baseWidth} x {baseHeight}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onRefresh}
              title={t("Refresh Data")}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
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
        ref={containerRef}
        className={cn(
          "preview-container flex-1 overflow-hidden relative cursor-grab active:cursor-grabbing",
          isFixedSize ? "" : "bg-background"
        )}
        style={{ touchAction: "none" }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        // Prevent default drag behavior on images/iframes
        onDragStart={(e) => e.preventDefault()}
      >
        <div
          ref={contentRef}
          className={cn(
            "preview-content absolute origin-center",
            isFixedSize ? "shadow-sm bg-background" : "w-full h-full"
          )}
          style={{
            width: isFixedSize ? baseWidth : "100%",
            height: isFixedSize ? baseHeight : "100%",
            left: isFixedSize ? "50%" : "0",
            top: isFixedSize ? "50%" : "0",
          }}
        >
          <iframe
            ref={iframeRef}
            className="w-full h-full border-0 pointer-events-none"
            title="Preview"
            sandbox="allow-same-origin allow-scripts"
          />
        </div>

        {/* Floating Zoom Controls */}
        <div
          className="absolute bottom-6 right-6 flex items-center gap-1 rounded-full bg-background/90 p-1.5 shadow-md border backdrop-blur-sm z-50 transition-opacity hover:opacity-100 opacity-80"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full hover:bg-muted"
            onClick={() => adjustScale(-0.1)}
            title={t("Zoom Out")}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="min-w-[3rem] text-center text-xs font-medium tabular-nums select-none">
            {Math.round(scaleDisplay * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full hover:bg-muted"
            onClick={() => adjustScale(0.1)}
            title={t("Zoom In")}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <div className="mx-1 h-4 w-[1px] bg-border" />
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full hover:bg-muted"
            onClick={resetView}
            title={t("Reset View")}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
