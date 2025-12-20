/**
 * MCP SSE Middleware for IDE Integration
 * Supports: Antigravity, Cursor, VSCode
 * 
 * This allows IDE AI agents to access Figma-Bridge tools via MCP protocol.
 */

import { Router, Request, Response } from 'express';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const LOG_PREFIX = '[MCP-SSE]';

// ============ Types ============

interface McpTool {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

interface McpPrompt {
  name: string;
  description: string;
  arguments?: Array<{
    name: string;
    description: string;
    required?: boolean;
  }>;
}

interface SSEClient {
  id: string;
  editorId: string;
  res: Response;
  createdAt: number;
}

// ============ Tool Handlers ============

type ToolHandler = (args: Record<string, any>) => Promise<any>;

const toolHandlers: Record<string, ToolHandler> = {
  'get_figma_composition': async () => {
    // Return current composition data
    const compositionPath = join(process.cwd(), 'debug/logs/last-composition.json');
    if (existsSync(compositionPath)) {
      const data = readFileSync(compositionPath, 'utf-8');
      return { success: true, composition: JSON.parse(data) };
    }
    return { success: false, error: 'No composition data available' };
  },

  'get_generated_html': async () => {
    const htmlPath = join(process.cwd(), 'output/html-code/index.html');
    if (existsSync(htmlPath)) {
      const html = readFileSync(htmlPath, 'utf-8');
      return { success: true, html: html.substring(0, 50000) }; // Limit size
    }
    return { success: false, error: 'No HTML output available' };
  },

  'get_component_blueprint': async () => {
    const blueprintPath = join(process.cwd(), 'output/react-code/src/optimized/component-blueprint.json');
    if (existsSync(blueprintPath)) {
      const data = readFileSync(blueprintPath, 'utf-8');
      return { success: true, blueprint: JSON.parse(data) };
    }
    return { success: false, error: 'No component blueprint available' };
  },

  'list_generated_components': async () => {
    const componentsDir = join(process.cwd(), 'output/react-code/src/generated/components');
    if (existsSync(componentsDir)) {
      const { readdirSync } = require('fs');
      const files = readdirSync(componentsDir).filter((f: string) => f.endsWith('.tsx'));
      return { success: true, components: files };
    }
    return { success: false, error: 'No generated components found' };
  },

  'read_component_file': async (args: Record<string, any>) => {
    const filename = args.filename as string;
    if (!filename) {
      return { success: false, error: 'filename is required' };
    }
    const filePath = join(process.cwd(), 'output/react-code/src/generated/components', filename);
    if (existsSync(filePath)) {
      const content = readFileSync(filePath, 'utf-8');
      return { success: true, content };
    }
    return { success: false, error: `File not found: ${filename}` };
  },

  'get_optimization_status': async () => {
    // Check if optimization is in progress
    const statusPath = join(process.cwd(), 'debug/logs/optimization-status.json');
    if (existsSync(statusPath)) {
      const data = readFileSync(statusPath, 'utf-8');
      return JSON.parse(data);
    }
    return { status: 'idle', lastRun: null };
  },
};

// ============ Tool & Prompt Definitions ============

const TOOLS: McpTool[] = [
  {
    name: 'get_figma_composition',
    description: 'Get the current Figma composition data that was exported from the plugin',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_generated_html',
    description: 'Get the generated HTML output from the Figma design',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_component_blueprint',
    description: 'Get the component analysis blueprint (structure, atoms, composites)',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_generated_components',
    description: 'List all generated React component files',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'read_component_file',
    description: 'Read the content of a specific generated component file',
    inputSchema: {
      type: 'object',
      properties: {
        filename: { type: 'string', description: 'Component filename (e.g., "Stack_ad75.tsx")' },
      },
      required: ['filename'],
    },
  },
  {
    name: 'get_optimization_status',
    description: 'Check if an optimization task is currently running',
    inputSchema: { type: 'object', properties: {} },
  },
];

const PROMPTS: McpPrompt[] = [
  {
    name: 'analyze_figma_design',
    description: 'Analyze the current Figma design and suggest component structure',
    arguments: [],
  },
  {
    name: 'optimize_react_code',
    description: 'Run optimization on the generated React code',
    arguments: [],
  },
  {
    name: 'compare_with_design',
    description: 'Compare the generated React output with the original Figma design',
    arguments: [],
  },
];

// ============ SSE Client Management ============

const clients = new Map<string, SSEClient>();

function generateClientId(): string {
  return `client_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sendToClient(client: SSEClient, data: any) {
  try {
    client.res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch (e) {
    console.error(`${LOG_PREFIX} Failed to send to client ${client.id}:`, e);
    clients.delete(client.id);
  }
}

function broadcastToAll(data: any) {
  clients.forEach(client => sendToClient(client, data));
}

// ============ JSON-RPC Handler ============

async function handleJsonRpc(message: any): Promise<any> {
  const { id, method, params } = message;

  switch (method) {
    case 'initialize':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: {
            tools: { listChanged: true },
            prompts: { listChanged: true },
          },
          serverInfo: {
            name: 'figma-bridge',
            version: '1.0.0',
          },
        },
      };

    case 'tools/list':
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS },
      };

    case 'tools/call':
      const { name, arguments: args } = params || {};
      const handler = toolHandlers[name];
      if (!handler) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        };
      }
      try {
        const result = await handler(args || {});
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          },
        };
      } catch (e: any) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32000, message: e.message },
        };
      }

    case 'prompts/list':
      return {
        jsonrpc: '2.0',
        id,
        result: { prompts: PROMPTS },
      };

    case 'prompts/get':
      const prompt = PROMPTS.find(p => p.name === params?.name);
      if (!prompt) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown prompt: ${params?.name}` },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          description: prompt.description,
          messages: [
            {
              role: 'user',
              content: { type: 'text', text: `Please ${prompt.description.toLowerCase()}` },
            },
          ],
        },
      };

    default:
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
  }
}

// ============ Config Updater ============

interface EditorConfig {
  name: string;
  path: string;
  file: string;
  format: 'servers' | 'mcpServers';
}

const HOME_DIR = homedir();

const EDITORS: Record<string, EditorConfig> = {
  cursor: {
    name: 'Cursor',
    path: '.cursor',
    file: 'mcp.json',
    format: 'mcpServers',
  },
  antigravity: {
    name: 'Antigravity',
    path: join(HOME_DIR, '.gemini', 'antigravity'),
    file: 'mcp.json',
    format: 'servers',
  },
  vscode: {
    name: 'VSCode',
    path: '.vscode',
    file: 'mcp.json',
    format: 'servers',
  },
};

function updateEditorConfig(editorId: string, sseUrl: string, serverName: string = 'figma-bridge'): boolean {
  const editor = EDITORS[editorId];
  if (!editor) {
    console.warn(`${LOG_PREFIX} Unknown editor: ${editorId}`);
    return false;
  }

  const isGlobal = editor.path.startsWith('/') || editor.path.includes(HOME_DIR);
  const configDir = isGlobal ? editor.path : join(process.cwd(), editor.path);
  const configPath = join(configDir, editor.file);

  try {
    // Ensure directory exists
    if (!existsSync(configDir)) {
      mkdirSync(configDir, { recursive: true });
    }

    // Read existing config or create new
    let config: Record<string, any> = {};
    if (existsSync(configPath)) {
      try {
        const content = readFileSync(configPath, 'utf-8');
        config = JSON.parse(content.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''));
      } catch {
        config = {};
      }
    }

    const key = editor.format === 'servers' ? 'servers' : 'mcpServers';
    config[key] = config[key] || {};

    const fullUrl = `${sseUrl}?clientId=${editorId}`;

    // Check if already configured
    const existing = config[key][serverName];
    if (existing?.url === fullUrl || existing?.serverUrl === fullUrl) {
      return false; // No change needed
    }

    // Update config
    if (editor.format === 'servers') {
      config[key][serverName] = { type: 'sse', url: fullUrl };
    } else {
      config[key][serverName] = { url: fullUrl };
    }

    writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf-8');
    console.log(`${LOG_PREFIX} Updated ${editor.name} config: ${configPath}`);
    return true;
  } catch (e) {
    console.error(`${LOG_PREFIX} Failed to update ${editor.name} config:`, e);
    return false;
  }
}

// ============ Router ============

export function createMcpRouter(baseUrl: string = 'http://localhost:7788'): Router {
  const router = Router();
  const sseEndpoint = `${baseUrl}/mcp/sse`;

  // Update editor configs on startup
  setTimeout(() => {
    console.log(`${LOG_PREFIX} Configuring MCP for IDEs...`);
    updateEditorConfig('cursor', sseEndpoint);
    updateEditorConfig('antigravity', sseEndpoint);
  }, 1000);

  // SSE endpoint for MCP connections
  router.get('/sse', (req: Request, res: Response) => {
    const clientId = (req.query.clientId as string) || generateClientId();
    const editorId = (req.query.clientId as string) || 'unknown';

    console.log(`${LOG_PREFIX} New SSE connection: ${clientId} (${editorId})`);

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const client: SSEClient = {
      id: clientId,
      editorId,
      res,
      createdAt: Date.now(),
    };
    clients.set(clientId, client);

    // Send initial connection message
    sendToClient(client, {
      jsonrpc: '2.0',
      method: 'connection/ready',
      params: { clientId },
    });

    // Handle client disconnect
    req.on('close', () => {
      console.log(`${LOG_PREFIX} Client disconnected: ${clientId}`);
      clients.delete(clientId);
    });
  });

  // JSON-RPC message endpoint
  router.post('/message', async (req: Request, res: Response) => {
    const clientId = req.query.clientId as string;
    const message = req.body;

    console.log(`${LOG_PREFIX} Message from ${clientId}:`, message.method);

    try {
      const response = await handleJsonRpc(message);
      
      // If client is connected via SSE, send response there
      const client = clients.get(clientId);
      if (client) {
        sendToClient(client, response);
      }

      res.json(response);
    } catch (e: any) {
      res.status(500).json({
        jsonrpc: '2.0',
        id: message.id,
        error: { code: -32000, message: e.message },
      });
    }
  });

  // Status endpoint
  router.get('/status', (_req: Request, res: Response) => {
    res.json({
      connected: clients.size,
      clients: Array.from(clients.values()).map(c => ({
        id: c.id,
        editorId: c.editorId,
        connectedAt: c.createdAt,
      })),
      tools: TOOLS.map(t => t.name),
      prompts: PROMPTS.map(p => p.name),
    });
  });

  // Notify endpoint (to send updates to connected clients)
  router.post('/notify', (req: Request, res: Response) => {
    const { event, data } = req.body;
    console.log(`${LOG_PREFIX} Broadcasting: ${event}`);
    broadcastToAll({
      jsonrpc: '2.0',
      method: `notification/${event}`,
      params: data,
    });
    res.json({ success: true, clients: clients.size });
  });

  return router;
}

// Export for use in tests
export { TOOLS, PROMPTS, toolHandlers, updateEditorConfig };
