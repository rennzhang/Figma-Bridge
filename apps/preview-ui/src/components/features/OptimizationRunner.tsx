import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, CheckCircle2, AlertCircle, Play, Settings } from "lucide-react";
import { usePreview } from "@/context/PreviewContext";

interface OptimizationRunnerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

type StepStatus = "idle" | "running" | "completed" | "error";

interface Step {
  id: string;
  name: string;
  status: StepStatus;
  description: string;
}

export function OptimizationRunner({
  open,
  onOpenChange,
  onSuccess,
}: OptimizationRunnerProps) {
  const { apiKey, setApiKey } = usePreview();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [localApiKey, setLocalApiKey] = useState(apiKey);
  const [logs, setLogs] = useState<string[]>([]);
  const [steps, setSteps] = useState<Step[]>([
    {
      id: "init",
      name: "Initialize Agent",
      status: "idle",
      description: "Connecting to local AI agent...",
    },
    {
      id: "analyzer",
      name: "Component Analysis",
      status: "idle",
      description: "Executing figma-component-analyzer skill...",
    },
    {
      id: "optimizer",
      name: "Layout Optimization",
      status: "idle",
      description: "Executing figma-layout-optimizer skill...",
    },
  ]);


  const [isRunning, setIsRunning] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync apiKey
  useEffect(() => {
    setLocalApiKey(apiKey);
  }, [apiKey]);

  // Auto-scroll logs
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const addLog = (text: string) => {
    setLogs((prev) => [...prev, text]);
  };

  const updateStep = (id: string, status: StepStatus) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  const runSkill = async (
    currentSessionId: string,
    skillPrompt: string,
    stepId: string
  ): Promise<void> => {
    updateStep(stepId, "running");
    addLog(`\n[${stepId}] Starting...`);

    try {
      const response = await fetch("/api/acp/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: currentSessionId,
          messages: [{ role: "user", content: skillPrompt }],
        }),
        signal: abortControllerRef.current?.signal,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamEnded = false;

      while (!streamEnded) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter(Boolean);

        for (const line of lines) {
          const prefix = line[0];
          const data = line.slice(2);

          if (prefix === "0") {
            try {
              const text = JSON.parse(data);
              // Filter out some verbose internal logs if needed
              addLog(text);
            } catch (e) {
                // ignore
            }
          } else if (prefix === "e") {
              const err = JSON.parse(data);
              throw new Error(err.error);
          } else if (prefix === "d") {
            streamEnded = true;
          }
        }
      }
      updateStep(stepId, "completed");
      addLog(`[${stepId}] Completed.`);
    } catch (error: any) {
      if (error.name === 'AbortError') return;
      updateStep(stepId, "error");
      addLog(`[${stepId}] Error: ${error.message}`);
      throw error;
    }
  };

  const cleanupSession = async (sid: string) => {
      try {
        await fetch("/api/acp/cleanup-session", {
             method: "POST",
             headers: { "Content-Type": "application/json" },
             body: JSON.stringify({ sessionId: sid }),
        });
      } catch (e) { console.error(e) }
  };

  const startOptimization = async () => {
    if (!localApiKey) {
      addLog("Error: API Key is required.");
      return;
    }
    setApiKey(localApiKey);
    setIsRunning(true);
    setLogs([]);
    setSteps((prev) => prev.map((s) => ({ ...s, status: "idle" })));
    abortControllerRef.current = new AbortController();

    let sid: string | null = null;

    try {
      updateStep("init", "running");
      addLog("[init] Initializing Agent Session...");
      const initRes = await fetch("/api/acp/init-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: localApiKey }),
      });
      const initData = await initRes.json();
      if (!initData.sessionId) throw new Error(initData.error || "Init failed");
      
      sid = initData.sessionId;
      setSessionId(sid);
      addLog(`[init] Session Created: ${sid}`);
      updateStep("init", "completed");

      // Step 1: Analyzer
      await runSkill(
        sid!,
        "Please execute the `.claude/skills/figma-component-analyzer` skill on the current project. Analyze the output files.",
        "analyzer"
      );

      // Step 2: Optimizer
      // Only proceed if analyzer succeeded
      await runSkill(
        sid!,
        "Please execute the `.claude/skills/figma-layout-optimizer` skill on the current project. Refactor the code based on the analysis.",
        "optimizer"
      );
      
      addLog("\n[done] All steps completed successfully!");
      if (onSuccess) onSuccess();

    } catch (error: any) {
      addLog(`\n[error] Process failed: ${error.message}`);
    } finally {
      setIsRunning(false);
      abortControllerRef.current = null;
      if (sid) {
          addLog("[cleanup] Cleaning up session...");
          await cleanupSession(sid);
          setSessionId(null);
      }
    }
  };

  const handleStop = () => {
      if (abortControllerRef.current) {
          abortControllerRef.current.abort();
          addLog("\n[aborted] User stopped the process.");
          setIsRunning(false);
      }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => {
        if (isRunning && !val) return; // Prevent closing while running
        onOpenChange(val);
    }}>
      <DialogContent className="max-w-2xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>AI Code Optimization</DialogTitle>
          <DialogDescription>
            Two-step autonomous optimization process using local Agent.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {!apiKey && !isRunning && (
            <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-2">
               <label className="text-sm font-medium">Anthropic API Key</label>
               <input 
                 className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 shadow-sm transition-colors"
                 type="password" 
                 value={localApiKey} 
                 onChange={e => setLocalApiKey(e.target.value)}
                 placeholder="sk-ant-..."
               />
               <p className="text-xs text-muted-foreground">Key is stored locally in your browser.</p>
            </div>
          )}

          <div className="flex flex-col gap-2 border rounded-lg p-4 bg-background">
            {steps.map((step) => (
              <div key={step.id} className="flex items-center gap-3">
                <div className="w-5 flex items-center justify-center">
                    {step.status === 'idle' && <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />}
                    {step.status === 'running' && <Loader2 className="w-4 h-4 animate-spin text-blue-500" />}
                    {step.status === 'completed' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                    {step.status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
                </div>
                <div className="flex-1">
                    <div className={`font-medium ${step.status === 'running' ? 'text-blue-500' : ''}`}>
                        {step.name}
                    </div>
                    <div className="text-xs text-muted-foreground">{step.description}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex-1 bg-black/90 rounded-lg p-4 font-mono text-xs text-green-400 overflow-hidden flex flex-col">
             <div className="mb-2 opacity-50 select-none">Console Output</div>
             <ScrollArea className="flex-1">
                <div className="whitespace-pre-wrap font-mono">
                    {logs.map((log, i) => (
                        <span key={i}>{log}{'\n'}</span>
                    ))}
                    <div ref={scrollRef} />
                </div>
             </ScrollArea>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-4">
             {isRunning ? (
                 <Button variant="destructive" onClick={handleStop}>Stop</Button>
             ) : (
                 <Button onClick={startOptimization} disabled={!localApiKey || isRunning}>
                    {isRunning ? (
                         <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Starting...
                         </>
                    ) : (
                         <>
                            <Play className="w-4 h-4 mr-2" /> Start Optimization
                         </>
                    )}
                 </Button>
             )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
