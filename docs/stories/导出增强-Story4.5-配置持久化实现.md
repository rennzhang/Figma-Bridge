# Story 4.5: 配置持久化实现（Preview + Server ExportConfig）

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.5 |
| **Story 名称** | 配置持久化实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.2、Story4.3、Story4.4 |

## 用户故事

作为前端开发者，我希望在 Preview 页面的 Export 配置调整后，刷新页面或重启 dev server 仍然能够保留上次的导出配置（包括 rem/CDN 配置与响应式布局开关），而不用每次重新设置。

## 功能描述

### 需要实现

1. **配置持久化范围**
   - 持久化的核心内容：
     - 当前 `ExportConfig`（mode / classExtension / units / layout / tailwind 等）
   - 不要求持久化临时的 override 状态（后续如有可在新 Story 中扩展）。

2. **浏览器本地存储（Preview 端）**
   - 使用 `window.localStorage` 作为 Preview 端的持久化介质；
   - 存储 key：`figma-bridge-export-config`；
   - 存储格式：序列化后的 `ExportConfig` JSON；
   - 要求：
     - 保存前进行基本结构校验（至少包含 `mode` / `classExtension` / `units` 字段）；
     - 读取时如果 JSON 解析失败或结构不兼容，回退到默认配置并清理损坏的本地数据。

3. **服务端 ExportConfigState（进程内）**
   - `src/index.ts` 中维护的 `currentExportConfig` 为服务端单一真相源，生命周期与 Node 进程一致；
   - Preview 端在初始化时需要：
     - 通过 `GET /api/export/config` 获取服务端当前配置；
     - 若服务端已有有效配置，则以服务端为准，并写回 localStorage；
     - 若服务端尚无配置，则尝试从 localStorage 读取并通过 `POST /api/export/config` 推送到服务端；
     - 两者都不存在/无效时，使用 `DEFAULT_EXPORT_CONFIG` 初始化，并写入本地 + 服务端。

4. **配置保存与同步**
   - 当用户在 Export 面板中修改配置时（包括切换 rem/CDN、切换 Responsive layout 开关）：
     - 立即更新前端内存中的 `ExportConfig`；
     - 通过 `localStorage` 持久化最新配置；
     - 通过 `POST /api/export/config` 同步到服务端 `currentExportConfig`；
     - 通过 `POST /api/export/rebuild` 触发重建；
   - 可以使用轻量防抖/节流，仅在短时间内多次变更时合并网络请求，但不能影响最终一致性。

5. **导入/导出功能（可选，延后实现）**
   - 导出：将当前 `ExportConfig` 以 JSON 字符串形式下载为文件；
   - 导入：从本地 JSON 文件读取配置并覆盖当前配置（需要结构验证）。

## 验收标准

- [ ] 在 Preview 页刷新浏览器后，Export 面板中的 rem/CDN 设置与 Responsive layout 开关状态保持不变；
- [ ] 重启 dev server 后，首次打开 Preview 即可从 `/api/export/config` 或 localStorage 还原上次的导出配置；
- [ ] 当 localStorage 中存在损坏或过期结构时，能够自动回退到 `DEFAULT_EXPORT_CONFIG` 并清理错误数据；
- [ ] 在网络异常（`/api/export/config` 请求失败）时，本地仍能依赖 localStorage 恢复配置，并在网络恢复后自动重新同步；
- [ ] （可选）导入/导出功能在 JSON 结构合法时工作正常，在结构非法时给出明确错误提示而不破坏现有配置。

## 技术实现

### Preview 端存储接口

```typescript
const STORAGE_KEY = 'figma-bridge-export-config';

function loadLocalConfig(): ExportConfig | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidExportConfig(parsed) ? parsed : null;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function saveLocalConfig(config: ExportConfig) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}
```

### 与服务端同步逻辑

```typescript
async function bootstrapExportConfig() {
  const server = await fetch('/api/export/config').then(r => r.ok ? r.json() : null);
  if (server && isValidExportConfig(server)) {
    saveLocalConfig(server);
    return server;
  }

  const local = loadLocalConfig();
  if (local) {
    await fetch('/api/export/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exportConfig: local }),
    });
    return local;
  }

  await fetch('/api/export/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exportConfig: DEFAULT_EXPORT_CONFIG }),
  });
  saveLocalConfig(DEFAULT_EXPORT_CONFIG);
  return DEFAULT_EXPORT_CONFIG;
}

function onExportConfigChange(config: ExportConfig) {
  saveLocalConfig(config);
  // 简化处理：可以按需加防抖
  fetch('/api/export/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exportConfig: config }),
  });
  fetch('/api/export/rebuild', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exportConfig: config }),
  });
}
```

## PRD 追溯

- PRD 章节：5.4.2 持久化
- 验收标准：AC4 配置面板 - Preview 端导出配置持久化，刷新页面或重启服务后配置仍然保持
