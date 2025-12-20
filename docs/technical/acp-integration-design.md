# ACP（Agent Communication Protocol）集成技术设计文档

> **版本**: v1.0.0 MVP  
> **日期**: 2025-12-20  
> **状态**: ✅ 已完成
> **负责人**: Antigravity AI Assistant

---

## 1. 概述

本文档记录了 km-figma2code 项目中 AI Agent 功能的技术实现方案。该功能允许用户通过 Figma 插件或 Preview UI 调用 Claude AI Agent 自动分析和优化 React 代码。

### 1.1 核心目标

- 集成 Anthropic 官方 Claude Agent SDK
- 实现从 Figma 设计到优化 React 代码的自动化流程
- 提供稳定可靠的 Agent 会话管理

### 1.2 最终采用方案

| 特性 | 方案 |
|------|------|
| SDK | `@anthropic-ai/claude-agent-sdk@0.1.74` (官方) |
| 通信协议 | SSE (Server-Sent Events) |
| 权限模式 | `bypassPermissions` |
| 工具禁用 | `disallowedTools: ['Skill']` |

---

## 2. 系统架构

```
┌─────────────────┐     HTTP/SSE      ┌──────────────────┐     SDK      ┌─────────────────┐
│   Figma Plugin  │ ───────────────▶  │   Bridge Server  │ ──────────▶  │   Claude Agent  │
│   (ui.html)     │                   │   (Express.js)   │              │   (Official SDK)│
└─────────────────┘                   └──────────────────┘              └─────────────────┘
        │                                     │
        │                                     │
        ▼                                     ▼
┌─────────────────┐                   ┌──────────────────┐
│   Preview UI    │ ◀──────────────── │   Static Files   │
│   (React + Vite)│      Proxy        │   (output/)      │
└─────────────────┘                   └──────────────────┘
```

### 2.1 关键组件

| 组件 | 路径 | 职责 |
|------|------|------|
| ACP Router | `apps/bridge-server/src/acp/index-official.ts` | Agent 会话管理、消息流处理 |
| Plugin UI | `apps/figma-plugin/ui.html` | 一键生成入口、Agent 交互 |
| OptimizationRunner | `apps/preview-ui/src/components/features/OptimizationRunner.tsx` | Preview UI 中的优化触发器 |

---

## 3. API 接口设计

### 3.1 初始化会话

```
POST /api/acp/init-session
```

**请求体**:
```json
{
  "apiKey": "" // 可选，默认使用环境变量
}
```

**响应**:
```json
{
  "sessionId": "session_1766238181868_4q1wixe",
  "status": "ready"
}
```

### 3.2 聊天消息流

```
POST /api/acp/chat
Content-Type: application/json
```

**请求体**:
```json
{
  "sessionId": "session_xxx",
  "messages": [
    {"role": "user", "content": "分析代码..."}
  ]
}
```

**响应格式 (SSE)**:
```
c:{"type":"connected"}           # 连接成功
0:"文本内容"                      # 文本增量
9:{"toolCallId":"x","toolName":"read_file","args":{}}  # 工具调用
b:{"toolCallId":"x","result":{}}  # 工具结果
e:{"error":"错误信息"}            # 错误
d:{"finishReason":"stop"}        # 完成
```

### 3.3 清理会话

```
POST /api/acp/cleanup-session
```

**请求体**:
```json
{
  "sessionId": "session_xxx"
}
```

---

## 4. 核心实现

### 4.1 ESM 模块动态导入

由于 `bridge-server` 使用 CommonJS 而官方 SDK 是纯 ESM 模块，需要使用 Function 构造器绕过 ts-node 限制：

```typescript
// apps/bridge-server/src/acp/index-official.ts
const importDynamic = new Function('modulePath', 'return import(modulePath)');
const sdkModule = await importDynamic('@anthropic-ai/claude-agent-sdk');
const query = sdkModule.query;
```

### 4.2 Agent 配置

```typescript
const result = query({
  prompt,
  options: {
    cwd: workspaceRoot,                        // 工作目录
    permissionMode: 'bypassPermissions',       // 跳过权限检查
    allowDangerouslySkipPermissions: true,     // 必须显式声明
    settingSources: ['user', 'project', 'local'], // 加载配置
    disallowedTools: ['Skill'],                // 禁用有 Bug 的工具
  }
});
```

### 4.3 流式响应处理

```typescript
for await (const message of result) {
  if (isAborted) break;
  
  switch (message.type) {
    case "assistant":
      // 处理文本和工具调用
      for (const block of message.message.content) {
        if (block.type === 'text') {
          res.write(`0:${JSON.stringify(block.text)}\n`);
        } else if (block.type === 'tool_use') {
          res.write(`9:${JSON.stringify({
            toolCallId: block.id,
            toolName: block.name,
            args: block.input,
          })}\n`);
        }
      }
      break;
    case "result":
      // 处理结构化输出
      break;
  }
}
```

---

## 5. 踩坑记录与解决方案

### 5.1 第三方 SDK Bug

**问题**: `@mcpc-tech/acp-ai-provider` 存在 `Cannot read properties of undefined (reading 'file_path')` 和 `reading 'todos'` 错误。

**根因**: 第三方包对 Claude Code 内部状态依赖过强，存在状态污染问题。

**解决**: 切换到 Anthropic 官方 SDK `@anthropic-ai/claude-agent-sdk`。

### 5.2 环境隔离导致认证失败

**问题**: 尝试通过设置 `HOME` 环境变量隔离 Agent 会话，导致 `Authentication required` 错误。

**根因**: Claude Code 对 HOME 目录有强绑定，可能涉及 macOS Keychain 集成。

**解决**: 放弃环境隔离方案，改用 `disallowedTools` 禁用有问题的工具。

### 5.3 ESM/CJS 模块兼容

**问题**: `ts-node` 在 CJS 模式下无法使用 `await import()` 导入 ESM 模块。

**解决**: 使用 `new Function('modulePath', 'return import(modulePath)')` 绕过 TypeScript 编译限制。

### 5.4 端口冲突

**问题**: 多个终端同时运行 `pnpm dev` 导致 `EADDRINUSE: :::7788`。

**解决**: 
1. `package.json` 中添加 `kill-port` 脚本
2. 启动前执行 `lsof -ti:7788 | xargs kill -9`

---

## 6. 依赖清单

```json
{
  "dependencies": {
    "@anthropic-ai/claude-agent-sdk": "^0.1.74"
  }
}
```

**注意**: 此包体积较大 (~72MB)，包含 WebAssembly 文件用于语法解析。

---

## 7. 环境变量

| 变量 | 必需 | 说明 |
|------|------|------|
| `ANTHROPIC_API_KEY` | 否 | API 密钥，可通过请求体传入 |

---

## 8. 后续优化方向

1. **会话持久化**: 支持跨请求保持会话状态
2. **进度可视化**: 在 UI 中展示详细的工具调用进度
3. **错误恢复**: 实现断点续传机制
4. **性能优化**: 考虑使用 Worker 线程处理长任务
5. **单元测试**: 添加 ACP Router 的集成测试

---

## 9. 文件变更清单

| 文件 | 变更类型 | 说明 |
|------|----------|------|
| `apps/bridge-server/src/acp/index.ts` | 重构 | 官方 SDK 集成实现 |
| `apps/bridge-server/src/index.ts` | 修改 | 导入 ACP Router |
| `apps/bridge-server/package.json` | 修改 | 移除旧依赖，添加官方 SDK |
| `apps/figma-plugin/ui.html` | 修改 | 更新 Agent Prompt |

---

## 10. 测试验证

### 10.1 健康检查

```bash
curl http://127.0.0.1:7788/health
# 预期: ok
```

### 10.2 会话创建

```bash
curl -X POST http://127.0.0.1:7788/api/acp/init-session \
  -H "Content-Type: application/json" \
  -d '{"apiKey":""}'
# 预期: {"sessionId":"session_xxx","status":"ready"}
```

### 10.3 对话测试

```bash
curl -X POST http://127.0.0.1:7788/api/acp/chat \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"session_xxx","messages":[{"role":"user","content":"Hello"}]}'
# 预期: SSE 流式响应
```

---

## 附录 A: 消息类型定义

```typescript
type SDKMessage = 
  | { type: 'assistant'; message: { content: ContentBlock[] } }
  | { type: 'result'; subtype: string; structuredOutput?: unknown }
  | { type: 'user'; ... }
  | { type: 'progress'; ... };

type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: unknown };
```

---

## 附录 B: 相关链接

- [Anthropic Claude Agent SDK (npm)](https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk)
- [Claude Agent SDK Documentation](https://platform.claude.com/docs/en/agent-sdk/overview)
- [Agent Communication Protocol Specification](https://github.com/anthropics/claude-agent-sdk-typescript)
