/**
 * ACP Router - 官方 @anthropic-ai/claude-agent-sdk 集成
 * 
 * 提供 Agent 会话管理和消息流处理能力，支持：
 * - 会话初始化与清理
 * - SSE 流式响应
 * - 工具调用追踪
 */

import { Router } from 'express';
import { workspaceRoot } from "../utils/paths";

// 会话存储
const sessions = new Map<string, { 
  sessionId: string; 
  abortController: AbortController;
  createdAt: number 
}>();

// 生成简单 ID
function generateId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export const acpRouter: Router = Router();

// 初始化会话
acpRouter.post('/init-session', async (req, res) => {
  try {
    const sessionId = generateId();
    console.log("[ACP-Official] sessionId:", sessionId);
    console.log("[ACP-Official] Working Directory:", workspaceRoot);

    const abortController = new AbortController();
    sessions.set(sessionId, { 
      sessionId, 
      abortController,
      createdAt: Date.now() 
    });

    res.json({ sessionId, status: "ready" });
  } catch (error: any) {
    console.error("[ACP-Official] Init session error:", error);
    res.status(500).json({ error: String(error?.message || error) });
  }
});

// 聊天接口 - 处理消息流
acpRouter.post('/chat', async (req, res) => {
  let sseStarted = false;

  try {
    // Dynamic import for ESM module (bypass ts-node CJS limitations)
    const importDynamic = new Function('modulePath', 'return import(modulePath)');
    const sdkModule = await importDynamic('@anthropic-ai/claude-agent-sdk');
    const query = sdkModule.query;

    const { sessionId, messages } = req.body;
    console.log("[ACP-Official] Chat request, sessionId:", sessionId);

    const session = sessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: "Session not found" });
    }

    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    sseStarted = true;

    // 发送心跳
    res.write(`c:{"type":"connected"}\n`);

    // 提取用户 prompt
    const lastMessage = messages[messages.length - 1];
    const prompt = typeof lastMessage === 'string' 
      ? lastMessage 
      : (lastMessage?.content || lastMessage?.text || JSON.stringify(lastMessage));

    console.log("[ACP-Official] Starting query with prompt:", prompt.substring(0, 100) + "...");

    // 使用官方 SDK query 函数
    const result = query({
      prompt,
      options: {
        cwd: workspaceRoot,
        permissionMode: 'bypassPermissions',
        allowDangerouslySkipPermissions: true,
        settingSources: ['user', 'project', 'local'],
        disallowedTools: ['Skill'], // 禁用有问题的 Skill 工具
      }
    });

    let chunkCount = 0;
    let isAborted = false;

    res.on('close', () => {
      isAborted = true;
      session.abortController.abort();
      console.log("[ACP-Official] Client disconnected, aborting stream");
    });

    // Stream loop
    for await (const message of result) {
      if (isAborted) break;
      chunkCount++;
      
      console.log(`[ACP-Official] Message #${chunkCount}:`, message.type);

      switch (message.type) {
        case "assistant":
          // 文本消息
          if (message.message?.content) {
            for (const block of message.message.content) {
              if (block.type === 'text') {
                res.write(`0:${JSON.stringify(block.text)}\n`);
              } else if (block.type === 'tool_use') {
                console.log("[ACP-Official] Tool Use:", block.name);
                res.write(`0:${JSON.stringify(`[Tool] ${block.name}`)}\n`);
                res.write(`9:${JSON.stringify({
                  toolCallId: block.id,
                  toolName: block.name,
                  args: block.input,
                })}\n`);
              }
            }
          }
          break;

        case "result":
          // 完成消息
          console.log("[ACP-Official] Result received");
          const resultMsg = message as any;
          if (resultMsg.structuredOutput) {
            res.write(`0:${JSON.stringify(JSON.stringify(resultMsg.structuredOutput))}\n`);
          }
          break;

        default:
          // 其他消息类型
          console.log("[ACP-Official] Other message type:", message.type);
          break;
      }
    }

    res.write(`d:{"finishReason":"stop"}\n`);
    res.end();
    console.log("[ACP-Official] Stream finished");

  } catch (error: any) {
    console.error("[ACP-Official] Chat fatal error:", error);
    const errMsg = formatError(error);
    if (sseStarted) {
        res.write(`e:${JSON.stringify({ error: errMsg })}\n`);
        res.end();
    } else {
        res.status(500).json({ error: errMsg });
    }
  }
});

function formatError(error: any): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    try {
        return JSON.stringify(error);
    } catch {
        return String(error);
    }
}

// 清理会话
acpRouter.post('/cleanup-session', (req, res) => {
  try {
    const { sessionId } = req.body;
    const session = sessions.get(sessionId);
    if (session) {
      session.abortController.abort();
      sessions.delete(sessionId);
    }
    res.json({ status: "cleaned" });
  } catch (error: any) {
    res.status(500).json({ error: String(error?.message || error) });
  }
});
