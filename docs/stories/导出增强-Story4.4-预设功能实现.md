# Story 4.4: Tailwind CDN 模式与布局默认策略

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.4 |
| **Story 名称** | 预设功能实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.2、Story4.3 |

## 用户故事

作为前端负责人，我希望在开启 Tailwind CDN 模式时，有一套**清晰、可预期的默认策略**（导出模式 / 类名策略 / Tailwind 版本 / 默认布局策略），
而不是依赖“桌面/移动/React 预设”这类含糊抽象，从而保证团队在相同配置下得到一致的输出行为。

## 功能描述

### 需要实现

1. **Tailwind CDN 模式下的默认策略**
   - 当 `mode = 'tailwind-cdn'` 时，导出配置的默认组合应满足：
     - `classExtension = 'aggressive'`
     - `tailwind.version` 由 UI 的 v3/v4 单选控制；
     - `tailwind.preflight = false`
     - `tailwind.cdnUrl` 由内部根据 version 生成，不接受用户输入；
   - 当 `mode = 'local'` 时：
     - `classExtension` 默认使用 `conservative`；
     - `tailwind` 字段可以省略或仅作占位，不参与实际构建。

2. **与 rem / 布局配置的协同关系**
   - CDN 模式和 rem 模式相互正交：
     - UI 操作 `Use rem` / `Rem base (px)` 仅影响 `units.*` 字段；
     - UI 操作 `Use Tailwind CDN` / `Tailwind version` 仅影响 `mode` / `tailwind.*` 字段；
   - `layout.enabled` 的默认值与 CDN 无强绑定关系：
     - 默认由 `DEFAULT_EXPORT_CONFIG.layout.enabled` 决定；
     - Preview Export 面板中的 `Responsive layout (experimental)` 开关只修改 `layout.enabled` 布尔值。

3. **配置合并与持久化链路复用**
   - 本 Story 不新增特殊存储逻辑，只复用 Epic4 通用设计：
     - 更新 ViewModel 内部的 `ExportConfig`；
     - 持久化到 localStorage `figma-bridge-export-config`；
     - 通过 `/api/export/config` / `/api/export/rebuild` 更新服务端与预览输出。

## 验收标准

- [ ] 开启 `Use Tailwind CDN` 且选择任一版本后，`/api/export/config` 中 `mode = 'tailwind-cdn'`，`tailwind.version` ∈ { 'v3', 'v4' }，`tailwind.preflight = false`
- [ ] 关闭 `Use Tailwind CDN` 后，`/api/export/config` 中 `mode = 'local'`，`classExtension` 默认为 `conservative`
- [ ] 在任意 CDN / rem / 布局开关组合下，`units.convertInline` 始终为 `false`
- [ ] 修改 CDN / 版本 / 布局开关会触发 `/api/export/rebuild`，Preview 导出结果随之变化

## 技术实现

### 状态管理与默认值（示意）

```typescript
export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  mode: 'local',
  classExtension: 'conservative',
  units: { default: 'px', remBase: 16, convertInline: false },
  layout: { enabled: false },
  // tailwind 字段可选，由 CDN 相关逻辑按需补充
};

function normalizeTailwindConfig(raw?: TailwindConfig): TailwindConfig | undefined {
  // 仅允许 v3/v4，preflight 一律 false，cdnUrl 由内部映射
}
```

## PRD 追溯

- PRD 章节：5.4.1 导出核心配置（Tailwind CDN 部分）
- 验收标准：AC4 配置面板 - 通过 rem/CDN/实验性布局三类配置直接驱动导出行为，而非通过场景预设
