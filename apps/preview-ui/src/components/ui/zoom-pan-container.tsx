import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useImperativeHandle,
  forwardRef,
  createContext,
  useContext,
} from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Minus, Plus, RotateCcw, Maximize, Scan } from "lucide-react";

export interface Transform {
  x: number;
  y: number;
  scale: number;
}

// 同步组上下文 - 用于多个容器之间的实时同步
interface SyncGroupContextValue {
  transform: React.MutableRefObject<Transform>;
  subscribers: Set<(t: Transform) => void>;
  broadcast: (t: Transform, sender: object) => void;
}

const SyncGroupContext = createContext<SyncGroupContextValue | null>(null);

/** 同步组容器 - 包裹需要同步的多个 ZoomPanContainer */
export function ZoomPanSyncGroup({
  children,
  initialTransform = { x: 0, y: 0, scale: 1 },
}: {
  children: React.ReactNode;
  initialTransform?: Transform;
}) {
  const transformRef = useRef<Transform>({ ...initialTransform });
  const subscribersRef = useRef(new Set<(t: Transform) => void>());

  const broadcast = useCallback((t: Transform, sender: object) => {
    transformRef.current = { ...t };
    subscribersRef.current.forEach((callback) => {
      callback(t);
    });
  }, []);

  const value: SyncGroupContextValue = {
    transform: transformRef,
    subscribers: subscribersRef.current,
    broadcast,
  };

  return (
    <SyncGroupContext.Provider value={value}>
      {children}
    </SyncGroupContext.Provider>
  );
}

export interface ZoomPanContainerRef {
  getTransform: () => Transform;
  setTransform: (t: Transform) => void;
  reset: () => void;
  fitToScreen: () => void;
}

interface ZoomPanContainerProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  initialTransform?: Transform;
  onTransformChange?: (t: Transform) => void;
  minScale?: number;
  maxScale?: number;
  sensitivity?: number;
  disablePan?: boolean;
  fixedCenter?: boolean;
  showToolbar?: boolean;
}

export const ZoomPanContainer = forwardRef<
  ZoomPanContainerRef,
  ZoomPanContainerProps
>(function ZoomPanContainer(
  {
    children,
    className,
    contentClassName,
    initialTransform = { x: 0, y: 0, scale: 1 },
    onTransformChange,
    minScale = 0.1,
    maxScale = 10,
    sensitivity = 0.003,
    disablePan = false,
    fixedCenter = false,
    showToolbar = true,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const instanceId = useRef({});

  // 同步组上下文
  const syncGroup = useContext(SyncGroupContext);

  // 内部 transform 状态
  const transformRef = useRef<Transform>(
    syncGroup ? { ...syncGroup.transform.current } : { ...initialTransform }
  );
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });

  // 显示缩放百分比
  const [displayScale, setDisplayScale] = useState(
    syncGroup ? syncGroup.transform.current.scale : initialTransform.scale
  );

  // 直接更新 DOM
  const applyTransformToDOM = useCallback(() => {
    if (!contentRef.current) return;
    const { x, y, scale } = transformRef.current;
    contentRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  }, []);

  // 订阅同步组的更新
  useEffect(() => {
    if (!syncGroup) return;

    const handleSync = (t: Transform) => {
      transformRef.current = { ...t };
      applyTransformToDOM();
      setDisplayScale(t.scale);
    };

    syncGroup.subscribers.add(handleSync);

    // 初始同步
    transformRef.current = { ...syncGroup.transform.current };
    applyTransformToDOM();
    setDisplayScale(syncGroup.transform.current.scale);

    return () => {
      syncGroup.subscribers.delete(handleSync);
    };
  }, [syncGroup, applyTransformToDOM]);

  // 广播变换到同步组
  const broadcastTransform = useCallback(() => {
    if (syncGroup) {
      syncGroup.broadcast(transformRef.current, instanceId.current);
    }
    onTransformChange?.({ ...transformRef.current });
  }, [syncGroup, onTransformChange]);

  const fitToScreen = useCallback(() => {
    if (!containerRef.current || !contentRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const contentEl = contentRef.current.firstElementChild;
    if (!contentEl) return;

    const contentWidth = (contentEl as HTMLElement).offsetWidth || 1000; // Fallback
    const contentHeight = (contentEl as HTMLElement).offsetHeight || 600; // Fallback

    const padding = 60; // Extra padding
    const availableWidth = Math.max(0, containerRect.width - padding);
    const availableHeight = Math.max(0, containerRect.height - padding);

    if (availableWidth === 0 || availableHeight === 0) return;

    const scaleX = availableWidth / contentWidth;
    const scaleY = availableHeight / contentHeight;

    let newScale = Math.min(scaleX, scaleY);
    // Clamp scale
    newScale = Math.min(Math.max(newScale, minScale), maxScale);

    // Reset position to center (0,0) and applying new scale
    transformRef.current = { x: 0, y: 0, scale: newScale };

    applyTransformToDOM();
    broadcastTransform();
    setDisplayScale(newScale);
  }, [minScale, maxScale, applyTransformToDOM, broadcastTransform]);

  // 暴露方法
  useImperativeHandle(ref, () => ({
    getTransform: () => ({ ...transformRef.current }),
    setTransform: (t: Transform) => {
      transformRef.current = { ...t };
      setDisplayScale(t.scale);
      applyTransformToDOM();
      broadcastTransform();
    },
    reset: () => {
      transformRef.current = { x: 0, y: 0, scale: 1 };
      setDisplayScale(1);
      applyTransformToDOM();
      broadcastTransform();
    },
    fitToScreen,
  }));

  // 滚轮事件
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();

      let { x, y, scale } = transformRef.current;

      if (e.ctrlKey || e.metaKey) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          const delta = -e.deltaY;
          const newScale = Math.min(
            Math.max(scale + delta * sensitivity, minScale),
            maxScale
          );
          const scaleRatio = newScale / scale;

          x = fixedCenter ? 0 : mouseX - (mouseX - x) * scaleRatio;
          y = fixedCenter ? 0 : mouseY - (mouseY - y) * scaleRatio;
          scale = newScale;
        }
      } else if (!disablePan) {
        x -= e.deltaX;
        y -= e.deltaY;
      }

      transformRef.current = { x, y, scale };
      applyTransformToDOM();
      broadcastTransform();
      setDisplayScale(scale);
    },
    [sensitivity, minScale, maxScale, fixedCenter, disablePan, applyTransformToDOM, broadcastTransform]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("wheel", handleWheel, { passive: false });

    const preventDefault = (e: Event) => e.preventDefault();
    container.addEventListener("gesturestart", preventDefault);
    container.addEventListener("gesturechange", preventDefault);
    container.addEventListener("gestureend", preventDefault);

    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("gesturestart", preventDefault);
      container.removeEventListener("gesturechange", preventDefault);
      container.removeEventListener("gestureend", preventDefault);
    };
  }, [handleWheel]);

  // 鼠标拖拽
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!disablePan && (e.button === 0 || e.button === 1 || e.button === 2)) {
      isDragging.current = true;
      dragStart.current = { x: e.clientX, y: e.clientY };
    }
  }, [disablePan]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging.current) return;

      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;

      transformRef.current.x += dx;
      transformRef.current.y += dy;
      dragStart.current = { x: e.clientX, y: e.clientY };

      applyTransformToDOM();
      broadcastTransform();
    },
    [applyTransformToDOM, broadcastTransform]
  );

  const handleMouseUp = useCallback(() => {
    if (isDragging.current) {
      isDragging.current = false;
    }
  }, []);

  // 工具栏
  const adjustScale = useCallback(
    (delta: number) => {
      const newScale = Math.min(
        Math.max(transformRef.current.scale + delta, minScale),
        maxScale
      );
      transformRef.current.scale = newScale;
      applyTransformToDOM();
      broadcastTransform();
      setDisplayScale(newScale);
    },
    [minScale, maxScale, applyTransformToDOM, broadcastTransform]
  );

  const resetView = useCallback(() => {
    transformRef.current = { x: 0, y: 0, scale: 1 };
    applyTransformToDOM();
    broadcastTransform();
    setDisplayScale(1);
  }, [applyTransformToDOM, broadcastTransform]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "zoom-pan-container relative overflow-hidden cursor-grab active:cursor-grabbing bg-preview",
        className
      )}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div
        ref={contentRef}
        className={cn(
          "zoom-pan-content absolute origin-center w-full h-full",
          fixedCenter && "flex items-center justify-center inset-0",
          contentClassName
        )}
        style={{
          transform: `translate3d(${initialTransform.x}px, ${initialTransform.y}px, 0) scale(${initialTransform.scale})`,
          willChange: "transform",
        }}
      >
        {children}
      </div>

      {showToolbar && (
        <div
          className="zoom-pan-toolbar absolute bottom-4 right-4 flex items-center gap-1 rounded-full bg-background/90 p-1 shadow-md border backdrop-blur-sm z-50 transition-opacity hover:opacity-100 opacity-80 pointer-events-auto"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full hover:bg-muted"
            onClick={() => adjustScale(-0.1)}
            title="缩小"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-[3rem] text-center text-xs font-medium tabular-nums select-none">
            {Math.round(displayScale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full hover:bg-muted"
            onClick={() => adjustScale(0.1)}
            title="放大"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <div className="mx-1 h-3 w-[1px] bg-border" />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full hover:bg-muted"
            onClick={fitToScreen}
            title="适应屏幕"
          >
            <Scan className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full hover:bg-muted"
            onClick={resetView}
            title="重置视图 (100%)"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
});
