# Story 4.1: 配置面板 UI 组件开发（Preview Export 分组：rem / Tailwind CDN / 实验性布局）

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.1 |
| **Story 名称** | 配置面板 UI 组件开发 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 1 天 |
| **依赖** | Epic1、Epic2、Epic3 完成 |

## 用户故事

作为前端开发者，我希望在 Preview 页面 Settings → Export 分组中，通过少量**技术向开关**（rem / Tailwind CDN / 实验性响应式布局）直接控制导出行为，而不是被“桌面/移动/React 预设”这类抽象绕晕。

## 功能描述

### 需要实现

1. **面板整体布局（Preview / Settings / Export）**
   - 位置：Preview 界面左侧 Settings 面板中的 **Export** 分组
   - 结构：
     - rem 配置区域（Use rem + Rem base）
     - Tailwind CDN 配置区域（Use Tailwind CDN + 版本 v3/v4）
     - 响应式布局（实验性）开关区域
   - 要求：
     - UI 不直接出现 `mode` / `classExtension` / `convertInline` / `tailwind.cdnUrl` 这些字段名
     - 所有元素都有语义化 class（仅用于查询，不承担样式）

2. **rem 配置 UI**
   - 元素：
     - 开关：`Use rem`
     - 数字输入：`Rem base (px)`，默认值 16，最小值 > 0
   - 行为：
     - 切换开关 ⇒ 更新 `units.default` 为 `'px' | 'rem'`
     - 修改 Rem base ⇒ 更新 `units.remBase`
   - 约束：
     - `convertInline` 不出现在 UI 中，任何状态下均视为 `false`

3. **Tailwind CDN 配置 UI**
   - 元素：
     - 开关：`Use Tailwind CDN`
     - 单选：`Tailwind version: v3 / v4`
   - 行为：
     - 关闭开关 ⇒ `mode = 'local'`
     - 打开开关 ⇒ `mode = 'tailwind-cdn'`，并根据单选更新 `tailwind.version`
   - 约束：
     - UI 不提供自定义 URL 输入框，`tailwind.cdnUrl` 仅由内部逻辑决定

4. **响应式布局（实验性）开关 UI**
   - 单独一组区域，标题示例：`Responsive layout (experimental)`
   - 描述文本明确限制：
     - 只影响**顶层布局宽度**，不改变内部组件的字号/间距
   - 元素：
     - 一个 Toggle/Switch 控件，对应 `layout.enabled`
   - 要求：
     - 不暴露 `referenceWidth` / `widthThreshold` 等高级参数
     - 交互为“修改本地状态 → 触发 ViewModel 更新与重建”，细节交给 Story4.3/4.5。

5. **通用 UI 组件**
   - rem 区域表单行组件（标签 + 开关 + 数值输入）
   - CDN 区域表单行组件（标签 + 开关 + 单选）
   - 标准开关组件（Toggle/Switch）
   - 分组标题（Section Header）

## 验收标准

- [ ] Export 分组仅包含 rem 配置区域、Tailwind CDN 配置区域和响应式布局（实验性）区域，不再出现“场景预设卡片”
- [ ] rem 区域有清晰的开关与数值输入，切换/输入后 UI 状态与内部 ExportConfig 一致
- [ ] CDN 区域有清晰的开关与 v3/v4 单选，无自定义 URL 输入
- [ ] 响应式布局区域文案明确，仅暴露一个布尔开关
- [ ] 所有交互事件通过 ViewModel 层统一抛出，后续 Story（4.2/4.3/4.5）可无缝接入
- [ ] 面板风格与 Preview 现有 Settings 面板一致

## 技术实现

### 文件修改/新建

- Preview 页面 Settings / Export 面板相关 UI 代码（具体路径取决于项目结构，例如 `public/export-config/ui.js`）

### UI 布局草图（示意，非像素级）

```
┌───────────────────────────────┐
│  Settings                     │
├─────────────┬─────────────────┤
│  Nav        │  Export         │
│  ...        │  ┌───────────┐ │
│             │  │ Presets   │ │
│             │  │ [Desktop] │ │
│             │  │ [Mobile ] │ │
│             │  │ [React  ] │ │
│             │  └───────────┘ │
│             │  ┌───────────┐ │
│             │  │ Responsive│ │
│             │  │ [  on/off]│ │
│             │  └───────────┘ │
└─────────────┴─────────────────┘
```

## PRD 追溯

- PRD 章节：5.4 配置面板（UI）
- 验收标准：AC4 配置面板 - Preview Settings / Export 下提供 rem、Tailwind CDN 与实验性响应式布局三个核心开关
