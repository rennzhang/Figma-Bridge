# Story 4.2: 导出配置选项实现（rem + Tailwind CDN）

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.2 |
| **Story 名称** | 导出模式选择器实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.1 |

## 用户故事

作为前端开发者，我希望在 Preview Settings → Export 中，通过少量、可控的导出配置选项（rem / Tailwind CDN）直接驱动底层 ExportConfig，而不是被场景预设置死在几种固定组合里。

## 功能描述

### 需要实现

1. **rem 导出配置**
   - ExportConfig 中的单位相关字段：
     - `units: { default: 'px' | 'rem', remBase: number, convertInline: boolean }`
   - 行为定义：
     - 当 UI `Use rem` 关闭时：`units.default = 'px'`
     - 当 UI `Use rem` 打开时：`units.default = 'rem'`
     - 当 UI `Rem base (px)` 修改时：更新 `units.remBase`，非法值回退到 16
   - 永久约束：
     - `units.convertInline` 在任何情况下都视为 `false`，不再对 inline style 做 px→rem 转换

2. **Tailwind CDN 导出配置**
   - ExportConfig 中的样式相关字段：
     - `mode: 'local' | 'tailwind-cdn'`
     - `classExtension: 'conservative' | 'aggressive'`
     - `tailwind?: { version: 'v3' | 'v4', preflight: boolean, cdnUrl?: string }`
   - 行为定义：
     - 当 UI `Use Tailwind CDN` 关闭时：
       - `mode = 'local'`
     - 当 UI `Use Tailwind CDN` 打开时：
       - `mode = 'tailwind-cdn'`
       - `tailwind.version` 由 `v3` / `v4` 单选控制
       - `tailwind.preflight = false`
   - 约束：
     - UI 不提供任何 `cdnUrl` 编辑入口，`tailwind.cdnUrl` 由内部根据 version 派生

3. **UI 交互到配置状态的更新链路**
   - 当用户在 Story4.1 中操作 rem / CDN / 响应式开关时：
     - View 层通过 ViewModel 调用对应的更新函数（例如 `setRemEnabled`、`setRemBase`、`setCdnEnabled`、`setCdnVersion`）；
     - ViewModel 基于当前 `ExportConfig` 生成新的配置对象；
     - 将结果写入：
       - Preview 端本地存储（localStorage `figma-bridge-export-config`）；
       - 服务端 `/api/export/config` 的 `currentExportConfig`；
       - 触发 `/api/export/rebuild` 重新生成 preview 和导出包。
   - 更新逻辑不再依赖 `EXPORT_PRESETS`，而是直接对 ExportConfig 做增量修改。

## 验收标准

- [ ] `/api/export/config` 中的 `units.default` / `units.remBase` 与 UI rem 区域状态保持一致，非法输入被安全回退
- [ ] `/api/export/config` 中的 `mode` / `tailwind.version` 与 UI CDN 区域状态保持一致，且只允许 `'local'` / `'tailwind-cdn'` 与 `'v3' | 'v4'` 组合
- [ ] 任何配置组合下，服务端与 pipeline 中 `units.convertInline` 均为 `false`，inline style 中不会出现 rem 转换
- [ ] 修改 rem / CDN 配置会触发 `/api/export/rebuild`，Preview 导出结果随之变化

## 技术实现

### 状态管理（示意）

```typescript
interface ExportConfigViewModel {
  currentConfig: ExportConfig; // 与服务端 / pipeline 对齐的结构
}

function setRemEnabled(enabled: boolean) {
  // 基于 currentConfig 生成新的 units.default
}

function setRemBase(remBase: number) {
  // 基于 currentConfig 更新 units.remBase，并做合法性校验
}

function setCdnEnabled(enabled: boolean) {
  // 切换 mode: 'local' | 'tailwind-cdn'
}

function setCdnVersion(version: 'v3' | 'v4') {
  // 更新 tailwind.version
}
```

### 自动更新机制（复用 Epic4 通用设计）

#### 服务端 API (`/api/export/rebuild`)

```typescript
// 伪代码：实际实现以 src/index.ts & public/export-config/* 为准
app.post('/api/export/rebuild', async (req, res) => {
  const overrideConfig = req.body?.exportConfig || null;
  // mergeAndNormalizeExportConfig(currentExportConfig, overrideConfig)
  // 基于缓存 composition + 最新 ExportConfig 重建 preview / export
});
```

```javascript
// View 层：预设点击事件（示意）
onPresetClick(presetName) {
  viewModel.applyPreset(presetName);
  const exportConfig = viewModel.currentConfig;
  await saveExportConfig(exportConfig);             // localStorage
  await post('/api/export/config', { exportConfig });
  await post('/api/export/rebuild', { exportConfig });
}
```

**扩展性**：未来即便增加 Tailwind 版本 / preflight 等高级配置，也应通过“预设 + 少量高级开关”组合，而不是再回到纯字段编辑模式。

## PRD 追溯

- PRD 章节：5.4.1 场景预设驱动的配置面板
- 验收标准：AC4 配置面板 - 用户通过预设完成配置，而不是直接操作底层参数
