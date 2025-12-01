# Epic 3: rem 转换功能

## 基本信息

| 属性 | 值 |
|------|-----|
| **Epic ID** | 导出增强-Epic3 |
| **Epic 名称** | rem 转换功能 |
| **优先级** | P1 |
| **预计工作量** | 1-2 天 |
| **依赖** | Epic1（类名覆盖扩展） |
| **PRD 来源** | 5.3 rem 转换（独立功能） |

## 业务价值

- 支持移动端适配（px→rem）
- 类名和行内样式可独立配置转换
- 与导出模式解耦，灵活组合

## 功能范围

### 5.3.1 类名转换

**目标：** 将 Tailwind 任意值类中以 `px` 为单位的尺寸 / 间距 / 文本 / 圆角 / 边框等值，按统一规则转换为 `rem`，保持视觉误差在允许范围内。

**典型示例：**

- `w-[100px]` → `w-[6.25rem]`
- `gap-[16px]` → `gap-[1rem]`
- `text-[14px]` → `text-[0.875rem]`
- 精度：保留 3 位小数（如 `1.333rem`），整体误差 < 0.001rem

**转换范围（类名）：**

- 尺寸类：`w-[*px]`、`h-[*px]`、`min-w-[*px]`、`max-w-[*px]`、`min-h-[*px]`、`max-h-[*px]`
- 间距类：`m-[*px]`、`mx-[*px]`、`my-[*px]`、`mt-[*px]`、`mr-[*px]`、`mb-[*px]`、`ml-[*px]`、`p-[*px]` 等
- 文本类：`text-[*px]`、`leading-[*px]`、`tracking-[*px]`
- 边框 / 圆角类：`rounded-[*px]`、`rounded-*- [*px]`、`border-[*px]`、`border-*- [*px]`、`outline-offset-[*px]`

**不转换范围（类名）：**

- 定位相关：`left-[*px]`、`top-[*px]`、`right-[*px]`、`bottom-[*px]`（与 Figma 约束/精度强相关，保持 px）
- 其它不包含 `px` 单位的类名（如 `%` / `em` / `vh` / `vw` 等）

### 5.3.2 行内样式转换（可选）

**触发条件：**

- 仅当 `units.convertInline = true` 时，对行内样式和内联 `<style>` 中的安全属性执行 px → rem 转换；否则行内样式完全保持 px 不变。

**转换的属性（CSS 属性级别）：**

- 尺寸：`width`、`height`、`min-width`、`max-width`、`min-height`、`max-height`
- 间距：`padding`、`padding-*`、`margin`、`margin-*`、`gap`、`row-gap`、`column-gap`
- 文本：`font-size`、`line-height`、`letter-spacing`（仅当值为 px 单位）
- 边框：`border-radius`、`border-*-radius`、`border-width`、`border-*-width`、`outline-offset`

对于复合值（如 `margin: 10px 20px;`、`border-radius: 4px 8px;`），需要对其中每个 `px` 分量独立转换为 rem，并保留原有分隔符和顺序。

**不转换的属性（保持 px）：**

- 定位：`left`、`top`、`right`、`bottom`（精度敏感，保持与布局计算一致）
- 变换：`transform`（矩阵值 / translate 等参数不处理）
- 滤镜：`filter`、`backdrop-filter`
- 背景：`background-position`、`background-size`
- 阴影：`box-shadow`、`text-shadow`

### 5.3.3 配置

- `units.default`：`px` | `rem`
- `units.remBase`：默认 16
- `units.convertInline`：是否转换行内样式（默认 false）

### 5.3.4 根字号锁定

- 当 `units.default = rem` 时，自动在最终导出的 CSS 中注入：`html{font-size:16px;}`（其中 16 由 `units.remBase` 决定）
- 保证：
  - rem 转换总是基于一个稳定的根字号（即 1rem = `remBase` px）
  - 即使业务方在页面其他地方修改 `html` 的 `font-size`，核心导出区域的布局比例仍与设计稿保持一致

## 验收标准

### AC3：rem 转换
- 类名正确转换：`w-[100px]` → `w-[6.25rem]`
- `<style>` 包含 `html{font-size:16px;}`
- convertInline=true 时，安全行内样式转换为 rem
- convertInline=false 时，行内样式保持 px
- 视觉还原误差 <0.001rem

## 关联 Stories

> 以下 Stories 为 Epic3 的实现拆分和验收依据，每个 Story 需配套最小可验证 Demo 及单测覆盖。

| Story ID | 名称 | 优先级 |
|----------|------|--------|
| Story3.1 | unit-converter 模块创建（含配置结构） | P1 |
| Story3.2 | 类名 rem 转换实现与集成 | P1 |
| Story3.3 | 行内样式 rem 转换实现与集成 | P1 |
| Story3.4 | 根字号锁定注入与验证 | P1 |

### Story3.1：unit-converter 模块创建

- 新建 `src/utils/unit-converter.ts`，定义：
  - `convertClassNameToRem(className, { remBase })`
  - `convertInlineStyleToRem(cssText, { remBase, convertInline })`
- 行为要求：
  - 纯函数，无副作用，不依赖全局配置或 DOM
  - 支持负值、小数值 px → rem 转换，统一 3 位小数精度
  - 为上述函数补充基础单元测试

### Story3.2：类名 rem 转换实现与集成

- 在内容导出流程中（`createContentAssets()` 之后、写入最终 HTML 之前）：
  - 对生成的 className 串调用 `convertClassNameToRem()`
  - 覆盖 Tailwind 任意值类中的 px → rem 转换，遵守本 Epic 的「转换范围 / 不转换范围」约定
- 验收点：
  - `w-[100px]` → `w-[6.25rem]` 等典型类全量通过
  - 不影响非 px 类名及定位类（`left-[*px]` 等）

### Story3.3：行内样式 rem 转换实现与集成

- 当 `units.convertInline = true` 时：
  - 对所有 `style="..."` 的属性值执行 `convertInlineStyleToRem()`
  - 可选：对导出 HTML 中的内联 `<style>` 内容执行同样的转换
- 当 `units.convertInline = false` 时：
  - 行内样式完全保持 px，不做任何修改
- 验收点：
  - 本文「5.3.2 行内样式转换」中列出的属性全部正确转换
  - 「不转换的属性」全部保持 px，无误伤

### Story3.4：根字号锁定注入与验证

- 在最终 CSS / HTML 生成阶段：
  - 若 `units.default = 'rem'`，确保注入 `html{font-size:${remBase}px;}` 规则
  - 若 `units.default = 'px'`，**严禁注入** 根字号锁定规则
- 验收点：
  - `units.default='rem'` 且 `remBase=16` 时，最终 `<style>` 中包含 `html{font-size:16px;}`
  - 通过 Demo 验证：修改浏览器默认字体大小不改变导出区域的 rem 比例

## 技术要点

- 新建 `src/utils/unit-converter.ts`
- 实现 `convertClassNameToRem()` 函数
- 实现 `convertInlineStyleToRem()` 函数
- 集成到 `createContentAssets()` 流程

## 风险

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| 精度问题 | 像素不对齐 | 保留 3 位小数，定位属性不转换 |
| 子像素渲染 | 视觉偏差 | 文档说明精度限制 |

---

## PRD 原文引用

### 5.3 rem 转换（独立功能）

#### 5.3.1 转换规则
- **类名转换**：
  - `w-[100px]` → `w-[6.25rem]`
  - `gap-[16px]` → `gap-[1rem]`
  - `text-[14px]` → `text-[0.875rem]`
  - 精度：保留 3 位小数
- **行内样式转换**（可选）：
  - **转换的属性**：
    - 尺寸：`width`、`height`、`min-width`、`max-width`、`min-height`、`max-height`
    - 间距：`padding`、`padding-*`、`margin`、`margin-*`、`gap`、`row-gap`、`column-gap`
    - 文本：`font-size`、`line-height`、`letter-spacing`（仅 px 单位，em 单位不转）
    - 边框：`border-radius`、`border-*-radius`、`border-width`、`border-*-width`、`outline-offset`
  - **不转换的属性**（保持 px）：
    - 定位：`left`、`top`、`right`、`bottom`（精度敏感）
    - 变换：`transform`（矩阵值不含单位）
    - 滤镜：`filter`、`backdrop-filter`（blur 参数精度敏感）
    - 背景：`background-position`、`background-size`
    - 阴影：`box-shadow`、`text-shadow`（x/y/blur 参数精度敏感）

#### 5.3.2 配置
- `units.default`：`px` | `rem`
- `units.remBase`：默认 16（1rem = 16px）
- `units.convertInline`：是否转换行内样式（默认 `false`，只转换类名）

#### 5.3.3 根字号锁定
- 当 `units.default=rem` 时，自动在 `<style>` 中注入：
  ```css
  html { font-size: 16px; }
  ```
  确保 rem 值准确

### AC3：rem 转换（验收标准）
- 类名正确转换：`w-[100px]` → `w-[6.25rem]`
- `<style>` 包含 `html{font-size:16px;}`
- convertInline=true 时，安全行内样式转换为 rem
- convertInline=false 时，行内样式保持 px
- 视觉还原误差 <0.001rem
