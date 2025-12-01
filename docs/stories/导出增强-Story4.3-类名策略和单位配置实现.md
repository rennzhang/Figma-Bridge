# Story 4.3: 响应式布局（R1）配置与实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.3 |
| **Story 名称** | 类名策略和单位配置实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.1 |

## 用户故事

作为前端开发者，我希望在不增加额外配置负担的前提下，为页面提供**顶层布局宽度随视口缩放**的能力（R1），并通过一个简单开关控制启用/关闭，而不是手动管理复杂的 viewport 单位规则。

## 功能描述

### 需要实现

1. **ResponsiveLayoutConfig 类型定义（Model 层）**
   - 在 `ExportConfig` 中增加 `layout` 配置（已在 Epic4 中定义，这里细化 Story 级别要求）：
   - 字段要求：
     - `enabled: boolean`：是否启用响应式布局；
     - `referenceWidth?: number`：设计稿参考宽度，缺省时由 composition 主 Frame 或 bounds.width 推断；
     - `widthThreshold?: number`：触发 viewport 转换的比例阈值，0~1 间的浮点数，默认约 0.3；
     - `applyTo?: Array<'frame' | 'section' | 'artboard'>`：预留扩展，本期 R1 仅用于文档，实际实现聚焦顶层 frame。

2. **Server / Preview 配置打通（ViewModel 层）**
   - `src/index.ts` 的 `ExportConfigState` 增加 `layout` 字段，与 Model 层结构对齐；
   - `/api/export/config` 返回/接受 `layout`；
   - `/api/export/rebuild` 在调用 `figmaToHtml` 时携带 `layout`；
   - Preview Export 面板中的“Responsive layout (experimental)” 开关只负责切换 `layout.enabled`，不透出其他参数。

3. **Pipeline R1 行为（View 层渲染语义）**
   - 在 `figmaToHtml` / pipeline 中，根据 `layout` 做**最小可行实现**：
     - 仅对顶层 frame 的 `width` 做 px → vw 转换；
     - 高度不做 vh 转换；
     - 内层组件宽度/高度保持现有 px/rem 逻辑不变。
   - 算法示意：

   ```ts
   const refWidth = layout.referenceWidth ?? composition.bounds.width;
   const threshold = layout.widthThreshold ?? 0.3;
   for (const root of irNodes) {
     const ratio = root.layout.width / refWidth;
     if (layout.enabled && ratio >= threshold) {
       root.layout.cssWidth = `${ratio * 100}vw`;
     }
   }
   ```

   - 要求：
     - 几何层 `layout.width` 仍为 px，用于布局/对齐计算；
     - 仅通过 `cssWidth` 覆盖渲染层宽度，保持现有 CSS 生成逻辑简单、可控；
     - 关闭 `layout.enabled` 时，导出结果必须与当前稳定版**完全一致**。

## 验收标准

- [ ] `ExportConfig` / `ExportConfigState` / `FigmaToHtmlOptions` 中均包含 `layout` 字段，结构一致；
- [ ] Preview Export 面板的 Responsive Layout 开关键掉/打开时，`/api/export/config` 中的 `layout.enabled` 正确变化；
- [ ] 在 `layout.enabled = false` 时，导出 HTML/CSS 与当前版本对比无差异；
- [ ] 在 `layout.enabled = true` 且 `referenceWidth` = 设计稿宽度 时，顶层 frame 宽度 CSS 按 `width = (widthPx / referenceWidth) * 100vw` 生成；
- [ ] Pipeline 层有最小单测或 fixture 验证上述行为；

## 技术实现

### 类型与配置归一

```typescript
// packages/bridge-pipeline/src/types/export-config.ts
export interface ResponsiveLayoutConfig {
  enabled: boolean;
  referenceWidth?: number;
  widthThreshold?: number;
  applyTo?: ResponsiveLayoutTarget[];
}

export interface ExportConfig {
  // ...existing fields
  layout?: ResponsiveLayoutConfig;
}
```

### Server / Preview 接线要点

- `src/index.ts`：
  - `ExportConfigState` 增加 `layout`，并在 `normalizeExportConfig` / `mergeAndNormalizeExportConfig` 中做基础校验与默认值填充；
  - `/api/export/config` / `/api/export/rebuild` 均透传 `layout`；
- Preview 端 `ExportConfigManager`：
  - 在内部状态中保留 `layout`，并将开关点击映射为 `layout.enabled` 的布尔翻转；

### Pipeline 宽度覆盖

- 在 `buildPreviewPieces` 或等效入口处：
  - 接收 `layout`；
  - 在渲染前遍历顶层 `irNodes`，写入 `layout.cssWidth`；
  - 复用已有的 `layout.cssWidth` 渲染逻辑，无需改动 HTML builder。

## PRD 追溯

- PRD 章节：5.4.1.2 响应式布局（实验性）
- 关联 Epic：导出增强-Epic4-配置面板 UI（R1 自适应布局）
