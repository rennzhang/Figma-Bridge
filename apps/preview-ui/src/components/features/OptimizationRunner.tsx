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
import { Loader2, CheckCircle2, AlertCircle, Play, Square } from "lucide-react";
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

// Skill Prompts - 与 Figma Plugin 保持完全一致
const ANALYZER_PROMPT = `CRITICAL INSTRUCTIONS:
1. First, use the list_files tool to list .claude/skills/ to confirm the directory exists.
2. Then use the read_file tool to read the file at path: .claude/skills/figma-component-analyzer/SKILL.md
3. After reading, execute EACH step described in that SKILL.md file using only standard tools (read_file, write_file, bash, etc.).
4. Generate the component-blueprint.json file as the final output.
WARNING: Do NOT call any tool named 'Skill'. It does not work.`;

const OPTIMIZER_PROMPT = `CRITICAL INSTRUCTIONS:
1. First, use the list_files tool to list .claude/skills/ to see available skills.
2. Then use the read_file tool to read the file at path: .claude/skills/figma-layout-optimizer/SKILL.md
3. After reading, execute EACH step described in that SKILL.md file using only standard tools.
4. Refactor the generated React code according to the instructions.
WARNING: Do NOT call any tool named 'Skill'. It does not work.`;

export function OptimizationRunner({
  open,
  onOpenChange,
  onSuccess,
}: OptimizationRunnerProps) {
  const { apiKey, setApiKey } = usePreview();
  const [localApiKey, setLocalApiKey] = useState(apiKey);
  const [logs, setLogs] = useState<string[]>([]);
  const [steps, setSteps] = useState<Step[]>([
    {
      id: "init-1",
      name: "初始化 Agent (分析)",
      status: "idle",
      description: "创建分析任务会话...",
    },
    {
      id: "analyzer",
      name: "分析布局结构",
      status: "idle",
      description: "执行 figma-component-analyzer 技能...",
    },
    {
      id: "cleanup-1",
      name: "清理分析会话",
      status: "idle",
      description: "释放分析会话资源...",
    },
    {
      id: "init-2",
      name: "初始化 Agent (优化)",
      status: "idle",
      description: "创建优化任务会话...",
    },
    {
      id: "optimizer",
      name: "生成组件代码",
      status: "idle",
      description: "执行 figma-layout-optimizer 技能...",
    },
    {
      id: "cleanup-2",
      name: "清理优化会话",
      status: "idle",
      description: "释放优化会话资源...",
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

  const addLog = (text: string, type: "info" | "success" | "error" = "info") => {
    const prefix = type === "error" ? "❌ " : type === "success" ? "✅ " : "";
    setLogs((prev) => [...prev, `${prefix}${text}`]);
  };

  const updateStep = (id: string, status: StepStatus) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  const initSession = async (): Promise<string> => {
    const response = await fetch("/api/acp/init-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: localApiKey }),
      signal: abortControllerRef.current?.signal,
    });
    const data = await response.json();
    if (!data.sessionId) throw new Error(data.error || "Init failed");
    return data.sessionId;
  };

  const cleanupSession = async (sessionId: string): Promise<void> => {
    try {
      await fetch("/api/acp/cleanup-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch (e) {
      console.error("Cleanup failed:", e);
    }
  };

  const runSkill = async (
    sessionId: string,
    skillPrompt: string,
    stepId: string
  ): Promise<void> => {
    updateStep(stepId, "running");
    addLog(`[${stepId}] 开始执行...`);

    try {
      const response = await fetch("/api/acp/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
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
              if (typeof text === "string" && text.trim()) {
                addLog(text);
              }
            } catch {
              // ignore parse errors
            }
          } else if (prefix === "9") {
            try {
              const toolCall = JSON.parse(data);
              addLog(`[Tool] ${toolCall.toolName}`);
            } catch {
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
      addLog(`[${stepId}] 完成`, "success");
    } catch (error: any) {
      if (error.name === "AbortError") return;
      updateStep(stepId, "error");
      addLog(`[${stepId}] 错误: ${error.message}`, "error");
      throw error;
    }
  };

  const startOptimization = async () => {
    if (!localApiKey) {
      addLog("错误: 需要 API Key", "error");
      return;
    }
    setApiKey(localApiKey);
    setIsRunning(true);
    setLogs([]);
    setSteps((prev) => prev.map((s) => ({ ...s, status: "idle" })));
    abortControllerRef.current = new AbortController();

    try {
      // ========== Skill 1: 分析 (独立会话) ==========
      updateStep("init-1", "running");
      addLog("[Init] 创建 Agent 会话 (分析)...");
      const sessionId1 = await initSession();
      addLog(`[Init] 分析会话 ID: ${sessionId1}`);
      updateStep("init-1", "completed");

      // 执行分析 Skill
      await runSkill(sessionId1, ANALYZER_PROMPT, "analyzer");

      // 清理会话 1
      updateStep("cleanup-1", "running");
      addLog("[Cleanup] 清理分析会话...");
      await cleanupSession(sessionId1);
      updateStep("cleanup-1", "completed");
      addLog("[Done] 分析会话已清理");

      // ========== Skill 2: 优化 (新的独立会话) ==========
      updateStep("init-2", "running");
      addLog("[Init] 创建 Agent 会话 (优化)...");
      const sessionId2 = await initSession();
      addLog(`[Init] 优化会话 ID: ${sessionId2}`);
      updateStep("init-2", "completed");

      // 执行优化 Skill
      await runSkill(sessionId2, OPTIMIZER_PROMPT, "optimizer");

      // 清理会话 2
      updateStep("cleanup-2", "running");
      addLog("[Cleanup] 清理优化会话...");
      await cleanupSession(sessionId2);
      updateStep("cleanup-2", "completed");
      addLog("[Done] 优化会话已清理");

      // 完成
      addLog("\n🎉 全部任务完成!", "success");
      if (onSuccess) onSuccess();
    } catch (error: any) {
      if (error.name !== "AbortError") {
        addLog(`\n流程失败: ${error.message}`, "error");
      }
    } finally {
      setIsRunning(false);
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      addLog("\n⏹ 用户已停止流程", "error");
      setIsRunning(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (isRunning && !val) return; // Prevent closing while running
        onOpenChange(val);
      }}
    >
      <DialogContent className="max-w-2xl h-[80vh] flex flex-col optimization-runner-dialog">
        <DialogHeader className="optimization-runner-header">
          <DialogTitle>AI 代码优化</DialogTitle>
          <DialogDescription>
            使用本地 Agent 执行两步自动化优化流程，每个技能使用独立会话以确保最佳效果。
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4 optimization-runner-content">
          {/* API Key 输入 */}
          {!apiKey && !isRunning && (
            <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-2 api-key-section">
              <label className="text-sm font-medium">Anthropic API Key</label>
              <input
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 shadow-sm transition-colors api-key-input"
                type="password"
                value={localApiKey}
                onChange={(e) => setLocalApiKey(e.target.value)}
                placeholder="sk-ant-..."
              />
              <p className="text-xs text-muted-foreground">
                密钥仅存储在浏览器本地。
              </p>
            </div>
          )}

          {/* 步骤列表 */}
          <div className="flex flex-col gap-2 border rounded-lg p-4 bg-background steps-container">
            {steps.map((step) => (
              <div key={step.id} className="flex items-center gap-3 step-item">
                <div className="w-5 flex items-center justify-center step-icon">
                  {step.status === "idle" && (
                    <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />
                  )}
                  {step.status === "running" && (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  )}
                  {step.status === "completed" && (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  )}
                  {step.status === "error" && (
                    <AlertCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
                <div className="flex-1 step-content">
                  <div
                    className={`font-medium step-name ${
                      step.status === "running" ? "text-blue-500" : ""
                    }`}
                  >
                    {step.name}
                  </div>
                  <div className="text-xs text-muted-foreground step-description">
                    {step.description}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 控制台输出 */}
          <div className="flex-1 bg-black/90 rounded-lg p-4 font-mono text-xs text-green-400 overflow-hidden flex flex-col console-output">
            <div className="mb-2 opacity-50 select-none console-header">
              控制台输出
            </div>
            <ScrollArea className="flex-1 console-scroll">
              <div className="whitespace-pre-wrap font-mono console-content">
                {logs.map((log, i) => (
                  <span key={i} className="console-line">
                    {log}
                    {"\n"}
                  </span>
                ))}
                <div ref={scrollRef} />
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex justify-end gap-2 mt-4 optimization-runner-actions">
          {isRunning ? (
            <Button variant="destructive" onClick={handleStop} className="stop-button">
              <Square className="w-4 h-4 mr-2" />
              停止
            </Button>
          ) : (
            <Button
              onClick={startOptimization}
              disabled={!localApiKey || isRunning}
              className="start-button"
            >
              <Play className="w-4 h-4 mr-2" />
              开始优化
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
