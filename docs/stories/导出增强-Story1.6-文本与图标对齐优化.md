# Story 1.6: 文本与图标对齐优化
> **状态说明：本故事已取消，不在 Figma-Bridge 导出层实现。**
> 文本与图标的细微对齐问题，将通过 UI 设计规范（参见《Figma-Bridge UI 导出友好设计规范》）和必要的人工微调解决；
> 只有在导出层无法安全、稳定自动处理的结构性问题，才会要求 UI 在设计阶段规避。


## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.6 |
| **Story 名称** | 文本与图标对齐优化 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P1 |
| **预计工作量** | 1 天 |
| **依赖** | Story1.1、Story1.2、Story1.3、Story1.4、Story1.5 |

## 用户故事

作为前端工程师，当我直接使用 Figma Bridge 导出的 HTML/CSS 时，我希望文本与小图标（如“去看看 + 箭头”）在浏览器中垂直对齐效果尽量贴近 UI 稿，而不需要手动反复调试 line-height / 高度 / padding，从而降低脑力消耗和走样风险。

## 问题描述

- Figma 的 text frame 高度和 icon frame 几何信息直接映射到 `h-[..]` / `top-[..]` 等样式时，浏览器的文本排版（font metrics + line-box）与 Figma 存在 1–2px 级别的偏差。
- 典型现象：单行文本 + 小图标布局中，文字视觉上偏上，而图标偏下，即使父容器 `items-center` 对齐。
- 手工开发时，工程师通常会**有选择地背弃 Figma 的几何高度**，用更符合 Web 语义的写法（不写 `h-[14px]`，而是靠 `line-height` + `items-center`）修正对齐；当前 Figma Bridge 没有这层“纠偏”。

## 目标

在不破坏现有类名生成和布局语义的前提下，为**单行文本及“文本+小图标”结构**提供一层可配置的布局优化，让导出结果更接近工程师手写代码的对齐效果。

## 范围

### 包含

- 在导出管线（`src/pipeline/html.ts` 等）中，识别：
  - 单行文本节点；
  - 文本 + 小图标 的常见 Auto-Layout 组合。
- 为上述场景增加一层**可选的布局优化策略**，例如：
  - 单行文本在无强约束时不强制生成 `h-[..]`，高度交给 `line-height` 决定；
  - 对“文本 + 小图标”组合，弱化对 Figma frame 高度和内部 `top` 偏移的依赖，更多使用 `flex items-center` / `justify-center` 等 Web 语义布局。
- 提供配置开关，允许用户在“几何严格还原”和“Web 视觉优化”之间切换。

### 不包含

- 不尝试精确复刻 Figma 字体 baseline / ascender/descender 行为；
- 不做字体级的 `translateY` 光学微调；
- 不处理多行文本复杂段落排版，仅聚焦单行和简单图标组合。

## 验收标准（初版）

- [ ] 针对典型“单行文本 + 右侧小箭头”组件，开启优化后：
  - 浏览器渲染下文字与图标的垂直对齐明显优于当前实现，且与手写“text + inline-flex icon + items-center”方案接近；
  - 无需手动额外调整 `h-[..]` / `top-[..]` 等样式即可上线使用。
- [ ] 关闭优化时，行为保持与目前版本一致（几何严格还原），不破坏已有用例。
- [ ] 新增配置项及默认值在文档中说明清楚，且具备向下兼容策略。

## 技术实现（方向性）

> 本 Story 只记录问题与方向，具体算法与启用策略需在实现前单独评审。

- 在 `renderFrameNode` / `renderTextNode` / `renderSingleBox` 等节点渲染阶段，引入“布局优化层”，在生成最终 `className` / `style` 前，对单行文本与“文本+icon” pattern 做一次 rewrite。
- 新增配置项（暂定）：
  - `layoutTextOptimization: "figma-strict" | "web-text"`（控制单行文本是否使用 Figma 高度）；
  - `layoutPatternOptimization: boolean`（是否启用“文本+icon”组合的布局优化）。
- 保持与现有 `classExtension` 策略配置解耦，仅影响布局几何，不改变 Tailwind 类名映射能力。

## PRD 追溯

- PRD 章节：5.2 类名覆盖扩展（补充：文本与图标对齐问题）
- 来源：对真实导出示例（“去看看 + 箭头”）的对齐偏差分析，提出的布局纠偏需求。

