/**
 * Multi-Agent ACP Router
 * 
 * 支持多种 AI Agent：
 * - Claude Code (@anthropic-ai/claude-agent-sdk)
 * - Gemini CLI (gemini --experimental-acp)
 * - Cursor Agent (@blowmage/cursor-agent-acp)
 * - Goose (goose acp)
 */

import { Router } from 'express';
import { spawn, ChildProcess } from 'child_process';
import { workspaceRoot } from "../utils/paths";

// ============ Types ============

interface AgentConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  envVars?: Record<string, string>;
}

interface AgentSession {
  sessionId: string;
  agentId: string;
  process?: ChildProcess;
  abortController: AbortController;
  createdAt: number;
  messages: any[];
}

// ============ Agent Registry ============

const AGENT_CONFIGS: Record<string, Omit<AgentConfig, 'envVars'>> = {
  'claude-code': {
    id: 'claude-code',
    name: 'Claude Code',
    command: 'npx',
    args: ['-y', '@anthropic-ai/claude-agent-sdk'],
  },
  'gemini-cli': {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    command: 'gemini',
    args: ['--experimental-acp'],
  },
  'cursor-agent': {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    command: 'npx',
    args: ['@blowmage/cursor-agent-acp'],
  },
  'goose': {
    id: 'goose',
    name: 'Goose',
    command: 'goose',
    args: ['acp'],
  },
};

// ============ Session Management ============

const sessions = new Map<string, AgentSession>();

function generateId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatError(error: any): string {
  if (error?.message) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}

// ============ Router ============

export const multiAgentRouter: Router = Router();

// 获取可用 Agent 列表
multiAgentRouter.get('/agents', (_req, res) => {
  res.json({
    agents: Object.values(AGENT_CONFIGS).map(a => ({
      id: a.id,
      name: a.name,
    })),
    default: 'claude-code',
  });
});

// 初始化会话（支持指定 Agent）
multiAgentRouter.post('/init-session', async (req, res) => {
  try {
    const { agentId = 'claude-code', envVars = {} } = req.body;
    
    const agentConfig = AGENT_CONFIGS[agentId];
    if (!agentConfig) {
      return res.status(400).json({ error: `Unknown agent: ${agentId}` });
    }

    const sessionId = generateId();
    console.log(`[ACP-Multi] Initializing session for ${agentConfig.name}: ${sessionId}`);
    console.log(`[ACP-Multi] Working Directory: ${workspaceRoot}`);

    const session: AgentSession = {
      sessionId,
      agentId,
      abortController: new AbortController(),
      createdAt: Date.now(),
      messages: [],
    };

    sessions.set(sessionId, session);

    res.json({ 
      sessionId, 
      agentId,
      agentName: agentConfig.name,
      status: 'ready' 
    });
  } catch (error: any) {
    console.error('[ACP-Multi] Init session error:', error);
    res.status(500).json({ error: formatError(error) });
  }
});

// 聊天接口
multiAgentRouter.post('/chat', async (req, res) => {
  let sseStarted = false;

  try {
    const { sessionId, messages, envVars = {} } = req.body;
    console.log('[ACP-Multi] Chat request, sessionId:', sessionId);

    const session = sessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const agentConfig = AGENT_CONFIGS[session.agentId];
    if (!agentConfig) {
      return res.status(400).json({ error: `Unknown agent: ${session.agentId}` });
    }

    // 设置 SSE 响应头
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    sseStarted = true;

    // 获取 prompt
    const prompt = messages[messages.length - 1]?.content || '';
    session.messages.push(...messages);

    // 根据 Agent 类型选择执行方式
    if (session.agentId === 'claude-code') {
      // 使用官方 Claude SDK
      await executeClaudeAgent(res, session, prompt, envVars);
    } else {
      // 使用 ACP Provider（通用方式）
      await executeAcpAgent(res, session, agentConfig, prompt, envVars);
    }

  } catch (error: any) {
    console.error('[ACP-Multi] Chat error:', error);
    const errMsg = formatError(error);
    if (sseStarted) {
      res.write(`e:${JSON.stringify({ error: errMsg })}\n`);
      res.end();
    } else {
      res.status(500).json({ error: errMsg });
    }
  }
});

// 清理会话
multiAgentRouter.post('/cleanup-session', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const session = sessions.get(sessionId);
    
    if (session) {
      console.log(`[ACP-Multi] Cleaning up session: ${sessionId}`);
      session.abortController.abort();
      if (session.process) {
        session.process.kill();
      }
      sessions.delete(sessionId);
    }

    res.json({ success: true });
  } catch (error: any) {
    console.error('[ACP-Multi] Cleanup error:', error);
    res.status(500).json({ error: formatError(error) });
  }
});

// ============ Agent Executors ============

async function executeClaudeAgent(
  res: any,
  session: AgentSession,
  prompt: string,
  envVars: Record<string, string>
) {
  // Dynamic import for ESM module
  const importDynamic = new Function('modulePath', 'return import(modulePath)');
  const sdkModule = await importDynamic('@anthropic-ai/claude-agent-sdk');
  const query = sdkModule.query;

  const result = await query({
    prompt,
    options: {
      cwd: workspaceRoot,
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
      settingSources: ['user', 'project', 'local'],
    }
  });

  let chunkCount = 0;
  let isAborted = false;

  res.on('close', () => {
    isAborted = true;
    console.log('[ACP-Multi] Client disconnected');
  });

  // Stream loop
  for await (const message of result) {
    if (isAborted) break;
    chunkCount++;
    
    console.log(`[ACP-Multi] Message #${chunkCount}:`, message.type);

    switch (message.type) {
      case 'assistant':
        if (message.message?.content) {
          for (const block of message.message.content) {
            if (block.type === 'text') {
              res.write(`0:${JSON.stringify(block.text)}\n`);
            } else if (block.type === 'tool_use') {
              console.log('[ACP-Multi] Tool Use:', block.name);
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

      case 'result':
        console.log('[ACP-Multi] Result received');
        const resultMsg = message as any;
        if (resultMsg.structuredOutput) {
          res.write(`0:${JSON.stringify(JSON.stringify(resultMsg.structuredOutput))}\n`);
        }
        break;

      default:
        console.log('[ACP-Multi] Other message type:', message.type);
        break;
    }
  }

  res.write(`d:{"finishReason":"stop"}\n`);
  res.end();
  console.log('[ACP-Multi] Stream finished');
}

async function executeAcpAgent(
  res: any,
  session: AgentSession,
  config: Omit<AgentConfig, 'envVars'>,
  prompt: string,
  envVars: Record<string, string>
) {
  // For non-Claude agents, we need to use the ACP provider approach
  // This is a simplified implementation - full implementation would use @mcpc-tech/acp-ai-provider
  
  console.log(`[ACP-Multi] Executing ${config.name} agent`);
  console.log(`[ACP-Multi] Command: ${config.command} ${config.args.join(' ')}`);
  
  res.write(`0:${JSON.stringify(`[Info] Starting ${config.name}...`)}\n`);
  res.write(`0:${JSON.stringify(`[Info] Note: Non-Claude agents require local installation.`)}\n`);
  
  // Check if command exists
  const { execSync } = require('child_process');
  try {
    if (config.command !== 'npx') {
      execSync(`which ${config.command}`, { stdio: 'ignore' });
    }
  } catch {
    res.write(`e:${JSON.stringify({ error: `${config.name} not installed. Run: ${config.command === 'gemini' ? 'npm install -g @google/gemini-cli' : config.command === 'goose' ? 'pipx install goose-ai' : 'See docs'}` })}\n`);
    res.end();
    return;
  }

  // Spawn agent process
  const proc = spawn(config.command, [...config.args], {
    cwd: workspaceRoot,
    env: { ...process.env, ...envVars },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  session.process = proc;

  // Send prompt
  proc.stdin?.write(JSON.stringify({ prompt }) + '\n');
  proc.stdin?.end();

  proc.stdout?.on('data', (data: Buffer) => {
    const text = data.toString();
    console.log(`[ACP-Multi] ${config.name} stdout:`, text.substring(0, 100));
    res.write(`0:${JSON.stringify(text)}\n`);
  });

  proc.stderr?.on('data', (data: Buffer) => {
    const text = data.toString();
    console.log(`[ACP-Multi] ${config.name} stderr:`, text);
    if (!text.includes('npm WARN') && !text.includes('Debugger')) {
      res.write(`0:${JSON.stringify(`[stderr] ${text}`)}\n`);
    }
  });

  proc.on('close', (code: number) => {
    console.log(`[ACP-Multi] ${config.name} exited with code:`, code);
    res.write(`d:{"finishReason":"${code === 0 ? 'stop' : 'error'}"}\n`);
    res.end();
  });

  proc.on('error', (err: Error) => {
    console.error(`[ACP-Multi] ${config.name} error:`, err);
    res.write(`e:${JSON.stringify({ error: err.message })}\n`);
    res.end();
  });

  // Handle abort
  session.abortController.signal.addEventListener('abort', () => {
    proc.kill();
  });
}

// 兼容旧的 acpRouter 导出
export const acpRouter = multiAgentRouter;
