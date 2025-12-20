/**
 * Multi-Agent Configuration for Optimization
 * 
 * Supports: Claude Code, Gemini CLI, Cursor Agent
 */

export interface AgentConfig {
  id: string;
  name: string;
  displayName: string;
  icon: string;
  command: string;
  args: string[];
  envKeys: string[];  // Required environment variable keys
  description: string;
  installCommand?: string;
  docsUrl?: string;
}

// Available agents that support ACP protocol
export const AVAILABLE_AGENTS: AgentConfig[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    displayName: 'Claude Code',
    icon: '🤖',
    command: 'npx',
    args: ['-y', '@anthropic-ai/claude-agent-sdk'],
    envKeys: ['ANTHROPIC_API_KEY'],
    description: 'Anthropic 官方 Claude Agent SDK，最稳定',
    docsUrl: 'https://docs.anthropic.com/en/docs/agents-and-tools/claude-agent-sdk',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    displayName: 'Gemini CLI (Antigravity)',
    icon: '✨',
    command: 'gemini',
    args: ['--experimental-acp'],
    envKeys: ['GEMINI_API_KEY'],
    description: 'Google Gemini CLI，与 Antigravity 使用相同模型',
    installCommand: 'npm install -g @google/gemini-cli',
    docsUrl: 'https://github.com/google-gemini/gemini-cli',
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    displayName: 'Cursor Agent',
    icon: '⚡',
    command: 'npx',
    args: ['@blowmage/cursor-agent-acp'],
    envKeys: [],
    description: '非官方 Cursor Agent ACP 适配器',
    docsUrl: 'https://github.com/blowmage/cursor-agent-acp',
  },
  {
    id: 'goose',
    name: 'Goose',
    displayName: 'Goose (Block)',
    icon: '🪿',
    command: 'goose',
    args: ['acp'],
    envKeys: [],
    description: 'Block 开源 Agent，支持 ACP',
    installCommand: 'pipx install goose-ai',
    docsUrl: 'https://block.github.io/goose/docs/guides/acp-clients',
  },
];

export const DEFAULT_AGENT_ID = 'claude-code';

export function getAgentById(id: string): AgentConfig | undefined {
  return AVAILABLE_AGENTS.find(a => a.id === id);
}

export function getAgentEnvVars(agent: AgentConfig, apiKeys: Record<string, string>): Record<string, string> {
  const envVars: Record<string, string> = {};
  for (const key of agent.envKeys) {
    if (apiKeys[key]) {
      envVars[key] = apiKeys[key];
    }
  }
  return envVars;
}
