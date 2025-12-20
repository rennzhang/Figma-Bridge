import React, { createContext, useContext, useEffect, useState } from "react";

interface PreviewState {
  html: string | null;
  compareHtml: string | null;
  debugHtml: string | null;
  debugCss: string | null;
  baseWidth: number;
  baseHeight: number;
  composition: any;
  ir: any;
}

interface PreviewContextType {
  state: PreviewState;
  connected: boolean;
  error: string | null;
  selectedLayerId: string | null;
  setSelectedLayerId: (id: string | null) => void;
  updateState: (newState: Partial<PreviewState>) => void;
  refresh: () => void;
  refreshTrigger: number;
  archiveRefreshTrigger: number;
  triggerArchiveRefresh: () => void;
  archiveDialogOpen: boolean;
  setArchiveDialogOpen: (open: boolean) => void;
  apiKey: string;
  setApiKey: (key: string) => void;
  isOptimizing: boolean;
}

const PreviewContext = createContext<PreviewContextType | null>(null);

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PreviewState>({
    html: null,
    compareHtml: null,
    debugHtml: null,
    debugCss: null,
    baseWidth: 0,
    baseHeight: 0,
    composition: null,
    ir: null,
  });
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [archiveRefreshTrigger, setArchiveRefreshTrigger] = useState(0);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("anthropic_api_key") || "");
  const [isOptimizing, setIsOptimizing] = useState(false);

  useEffect(() => {
    localStorage.setItem("anthropic_api_key", apiKey);
  }, [apiKey]);

  const triggerArchiveRefresh = React.useCallback(() => {
    setArchiveRefreshTrigger((prev) => prev + 1);
  }, []);

  const esRef = React.useRef<EventSource | null>(null);

  const connect = React.useCallback(() => {
    // Close existing connection if any
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }

    try {
      const es = new EventSource("/events");
      esRef.current = es;

      es.onopen = () => {
        setConnected(true);
        setError(null);
        // 初始化时检查一次任务状态
        fetch('/api/task/status')
          .then(r => r.json())
          .then(data => setIsOptimizing(data.status === 'running'))
          .catch(e => console.warn('Failed to fetch initial task status', e));
      };

      es.onerror = () => {
        setConnected(false);
        setError("Connection lost. Reconnecting...");
      };

      es.addEventListener("task-status", (e) => {
        try {
          const data = JSON.parse(e.data);
          setIsOptimizing(data.status === 'running');
        } catch (err) {
          console.error("Failed to parse task-status event", err);
        }
      });

      es.addEventListener("ready", (e) => {
        try {
          const data = JSON.parse(e.data);
          // Map "latestX" keys to "x"
          const mapped: any = {};
          Object.keys(data).forEach((key) => {
            if (key.startsWith("latest")) {
              const newKey = key.replace("latest", "");
              mapped[newKey.charAt(0).toLowerCase() + newKey.slice(1)] =
                data[key];
            } else {
              mapped[key] = data[key];
            }
          });
          setState((prev) => ({ ...prev, ...mapped }));
        } catch (err) {
          console.error("Failed to parse ready event", err);
        }
      });

      es.addEventListener("composition", (e) => {
        try {
          const data = JSON.parse(e.data);
          setState((prev) => ({ ...prev, ...data }));
        } catch (err) {
          console.error("Failed to parse composition event", err);
        }
      });
    } catch (err) {
      setError("Failed to connect to bridge server");
    }
  }, []);

  const refresh = React.useCallback(() => {
    console.log("[PreviewContext] Manual refresh triggered");
    setRefreshTrigger((prev) => prev + 1);
    connect();
  }, [connect]);

  useEffect(() => {
    connect();
    return () => {
      if (esRef.current) esRef.current.close();
    };
  }, [connect]);

  const updateState = (newState: Partial<PreviewState>) => {
    setState((prev) => ({ ...prev, ...newState }));
  };

  return (
    <PreviewContext.Provider
      value={{
        state,
        connected,
        error,
        selectedLayerId,
        setSelectedLayerId,
        updateState,
        refresh,
        refreshTrigger,
        archiveRefreshTrigger,
        triggerArchiveRefresh,
        archiveDialogOpen,
        setArchiveDialogOpen,
        apiKey,
        setApiKey,
        isOptimizing,
      }}
    >
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreview() {
  const context = useContext(PreviewContext);
  if (!context) {
    throw new Error("usePreview must be used within a PreviewProvider");
  }
  return context;
}
