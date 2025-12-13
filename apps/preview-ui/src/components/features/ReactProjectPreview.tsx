import { useEffect, useState, useCallback } from "react";
import { Loader2, Play, Square, RefreshCw, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ReactPreviewStatus {
  status: "stopped" | "starting" | "running" | "error";
  port: number | null;
  error: string | null;
  url: string | null;
}

interface ReactProjectPreviewProps {
  onReady?: (url: string) => void;
}

export function ReactProjectPreview({ onReady }: ReactProjectPreviewProps) {
  const [status, setStatus] = useState<ReactPreviewStatus>({
    status: "stopped",
    port: null,
    error: null,
    url: null,
  });
  const [iframeKey, setIframeKey] = useState(0);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("http://localhost:7788/api/react-preview/status");
      const data = await res.json();
      setStatus(data);
      if (data.status === "running" && data.url && onReady) {
        onReady(data.url);
      }
    } catch (e) {
      console.error("Failed to fetch preview status", e);
    }
  }, [onReady]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(() => {
      if (status.status === "starting") {
        fetchStatus();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [fetchStatus, status.status]);

  useEffect(() => {
    const handleProjectRebuilt = () => {
      setIframeKey((k) => k + 1);
    };
    window.addEventListener("project-rebuilt", handleProjectRebuilt);
    return () =>
      window.removeEventListener("project-rebuilt", handleProjectRebuilt);
  }, []);

  const handleStart = async () => {
    setStatus((s) => ({ ...s, status: "starting", error: null }));
    try {
      const res = await fetch("http://localhost:7788/api/react-preview/start", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        setStatus({
          status: "running",
          port: data.port,
          error: null,
          url: data.url,
        });
        if (onReady) onReady(data.url);
      } else {
        setStatus((s) => ({ ...s, status: "error", error: data.error }));
      }
    } catch (e: any) {
      setStatus((s) => ({
        ...s,
        status: "error",
        error: e.message || "Unknown error",
      }));
    }
  };

  const handleStop = async () => {
    try {
      await fetch("http://localhost:7788/api/react-preview/stop", {
        method: "POST",
      });
      setStatus({
        status: "stopped",
        port: null,
        error: null,
        url: null,
      });
    } catch (e) {
      console.error("Failed to stop preview", e);
    }
  };

  const handleRestart = async () => {
    setStatus((s) => ({ ...s, status: "starting", error: null }));
    try {
      const res = await fetch(
        "http://localhost:7788/api/react-preview/restart",
        { method: "POST" }
      );
      const data = await res.json();
      if (data.success) {
        setStatus({
          status: "running",
          port: data.port,
          error: null,
          url: data.url,
        });
        setIframeKey((k) => k + 1);
      } else {
        setStatus((s) => ({ ...s, status: "error", error: data.error }));
      }
    } catch (e: any) {
      setStatus((s) => ({
        ...s,
        status: "error",
        error: e.message || "Unknown error",
      }));
    }
  };

  const handleRefresh = () => {
    setIframeKey((k) => k + 1);
  };

  const handleOpenExternal = () => {
    if (status.url) {
      window.open(status.url, "_blank");
    }
  };

  if (status.status === "stopped" || status.status === "error") {
    return (
      <div className="react-project-preview-stopped flex h-full flex-col items-center justify-center bg-muted/10 p-8">
        <div className="react-project-preview-icon mb-6 rounded-full bg-primary/10 p-6">
          <Play className="h-12 w-12 text-primary" />
        </div>
        <h3 className="react-project-preview-title mb-2 text-xl font-semibold text-foreground">
          React 项目预览
        </h3>
        <p className="react-project-preview-desc mb-6 max-w-md text-center text-sm text-muted-foreground">
          启动 Vite 开发服务器以预览完整的 React 项目效果。首次启动需要安装依赖，可能需要较长时间。
        </p>
        {status.error && (
          <div className="react-project-preview-error mb-4 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive">
            {status.error}
          </div>
        )}
        <Button
          onClick={handleStart}
          size="lg"
          className="react-project-preview-start-btn gap-2"
        >
          <Play className="h-4 w-4" />
          启动预览服务器
        </Button>
      </div>
    );
  }

  if (status.status === "starting") {
    return (
      <div className="react-project-preview-starting flex h-full flex-col items-center justify-center bg-muted/10 p-8">
        <Loader2 className="mb-6 h-12 w-12 animate-spin text-primary" />
        <h3 className="react-project-preview-title mb-2 text-xl font-semibold text-foreground">
          正在启动...
        </h3>
        <p className="react-project-preview-desc max-w-md text-center text-sm text-muted-foreground">
          正在安装依赖并启动 Vite 开发服务器，请稍候...
        </p>
      </div>
    );
  }

  return (
    <div className="react-project-preview-running flex h-full flex-col">
      <div className="react-project-preview-toolbar flex items-center justify-between border-b bg-muted/20 px-3 py-1.5">
        <div className="react-project-preview-status flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs text-muted-foreground">
            运行中: {status.url}
          </span>
        </div>
        <div className="react-project-preview-actions flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleRefresh}
            title="刷新预览"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleOpenExternal}
            title="在浏览器中打开"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleRestart}
            title="重启服务器"
          >
            <RefreshCw className="h-3.5 w-3.5 text-orange-500" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleStop}
            title="停止服务器"
          >
            <Square className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </div>
      <div className="react-project-preview-iframe-container flex-1 overflow-hidden">
        {status.url && (
          <iframe
            key={iframeKey}
            src={status.url}
            className="h-full w-full border-0"
            title="React Project Preview"
          />
        )}
      </div>
    </div>
  );
}
