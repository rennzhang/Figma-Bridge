# Story 4.2: 导出模式选择器实现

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

作为前端开发者，我希望在配置面板中选择导出模式（local/tailwind-cdn），并在选择 tailwind-cdn 时看到额外的 Tailwind 配置选项。

## 功能描述

### 需要实现

1. **导出模式选择**
   - 单选组：local / tailwind-cdn
   - 默认选中：tailwind-cdn（2025-11-26 变更，原为 local）
   - **说明**：已移除 tailwind-ready 选项（用户无法直接查看静态页面效果）
   - **原因**：CDN 模式方便用户直接预览效果，如需集成到项目只需删除 CDN 标签

2. **Tailwind 配置（联动显示）**
   - 仅在 tailwind-cdn 模式下显示
   - 版本选择：v3 / v4（单选）
   - preflight 开关（默认关闭）
   - CDN URL 输入框（可选，placeholder: "https://cdn.tailwindcss.com"）

3. **联动逻辑**
   - 选择 local：隐藏 Tailwind 配置
   - 选择 tailwind-cdn：显示 Tailwind 配置

## 验收标准

- [x] 两种导出模式正确显示（local / tailwind-cdn）
- [x] 默认选中 tailwind-cdn 模式（已变更，原为 local，2025-11-26）
- [x] 切换模式时自动更新 output 输出（已实现通用配置变更触发机制）
- [ ] 切换到 tailwind-cdn 时显示 Tailwind 配置（暂未实现，仅支持模式选择）
- [ ] 切换到 local 模式时隐藏 Tailwind 配置
- [ ] preflight 开关默认关闭
- [ ] CDN URL 输入框支持自定义

**当前状态**：
- ✅ 已完成基础模式选择（local / tailwind-cdn）
- ✅ 默认模式已改为 tailwind-cdn（符合用户需求：CDN 方式方便预览）
- ✅ 已实现通用的配置变更自动更新机制：
  - 新增服务端 API `/api/export/rebuild`
  - UI 端配置变更时自动调用重建 API
  - 使用缓存的 IR 数据，无需从 Figma 重新导出
  - 通用设计，支持未来任意配置项的自动更新
- ⏳ Tailwind 配置面板的联动显示功能待后续实现

## 技术实现

### 状态管理

```typescript
interface ExportModeState {
  mode: 'local' | 'tailwind-cdn';  // 移除 tailwind-ready
  tailwind: {
    version: 'v3' | 'v4';
    preflight: boolean;
    cdnUrl: string;
  };
}
```

### 默认模式变更

- **ui.html** line 207: `mode: 'tailwind-cdn'` (原为 `'local'`)
- **ui.html** line 191: `checked` 属性移到 tailwind-cdn radio (原在 local radio)

### 自动更新机制

#### 服务端 API (`/api/export/rebuild`)

```typescript
app.post('/api/export/rebuild', async (req, res) => {
  const exportConfig = req.body?.exportConfig || null;
  const cached = previewManager.getSnapshot();

  if (!cached || !cached.ir) {
    return res.status(400).json({ error: 'No cached composition' });
  }

  // 使用缓存的 IR 数据重新生成 output
  const assets = await createContentAssets(
    cached.ir.nodes,
    cached.ir.cssRules,
    cached.ir.fontMeta?.googleFontsUrl,
    cached.ir.fontMeta?.chineseFontsUrls
  );

  writeOutputPackage(
    assets.bodyHtml,
    assets.cssText,
    assets.headLinks,
    cached.ir.assetMeta?.images || [],
    cached.ir.assetMeta?.svgs || [],
    exportConfig  // 使用新的配置
  );

  res.json({ success: true });
});
```

**关键优势**:
- 无需从 Figma 重新导出 composition
- 使用 `PreviewManager` 缓存的 IR 数据
- 任何配置变更都可触发重建（通用设计）

#### UI 端配置监听

```javascript
document.querySelectorAll('input[name="exportMode"]').forEach(radio => {
  radio.addEventListener('change', async (e) => {
    exportConfig.mode = e.target.value;
    saveExportConfig();

    // 自动触发重建
    await fetch(server + '/api/export/rebuild', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exportConfig })
    });
  });
});
```

**扩展性**:未来添加任何新配置项（如 preflight 开关、CDN URL 输入等），都可以复用相同的 `/api/export/rebuild` API 和触发模式。

### 联动逻辑

```typescript
const showTailwindConfig = mode === 'tailwind-cdn';
```

## PRD 追溯

- PRD 章节：5.4.1.1 导出模式
- 验收标准：AC4 配置面板 - 切换模式时，相关配置项联动显示/隐藏
