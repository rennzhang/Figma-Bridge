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

- `w-[100px]` → `w-[6.25rem]`
- `gap-[16px]` → `gap-[1rem]`
- `text-[14px]` → `text-[0.875rem]`
- 精度：保留 3 位小数

### 5.3.2 行内样式转换（可选）

**转换的属性**：
- 尺寸：width、height、min-width、max-width、min-height、max-height
- 间距：padding、padding-*、margin、margin-*、gap、row-gap、column-gap
- 文本：font-size、line-height、letter-spacing（仅 px 单位）
- 边框：border-radius、border-*-radius、border-width、border-*-width、outline-offset

**不转换的属性**：
- 定位：left、top、right、bottom（精度敏感）
- 变换：transform（矩阵值）
- 滤镜：filter、backdrop-filter
- 背景：background-position、background-size
- 阴影：box-shadow、text-shadow

### 5.3.3 配置

- `units.default`：`px` | `rem`
- `units.remBase`：默认 16
- `units.convertInline`：是否转换行内样式（默认 false）

### 5.3.4 根字号锁定

- 当 `units.default=rem` 时，自动注入 `html { font-size: 16px; }`

## 验收标准

### AC3：rem 转换
- 类名正确转换：`w-[100px]` → `w-[6.25rem]`
- `<style>` 包含 `html{font-size:16px;}`
- convertInline=true 时，安全行内样式转换为 rem
- convertInline=false 时，行内样式保持 px
- 视觉还原误差 <0.001rem

## 关联 Stories

| Story ID | 名称 | 优先级 |
|----------|------|--------|
| Story3.1 | unit-converter 模块创建 | P1 |
| Story3.2 | 类名 rem 转换实现 | P1 |
| Story3.3 | 行内样式 rem 转换实现 | P1 |
| Story3.4 | 根字号锁定注入 | P1 |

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
