# Epic 1: 类名覆盖扩展

## 基本信息

| 属性 | 值 |
|------|-----|
| **Epic ID** | 导出增强-Epic1 |
| **Epic 名称** | 类名覆盖扩展 |
| **优先级** | P0（核心功能） |
| **预计工作量** | 3-5 天 |
| **依赖** | 无 |
| **PRD 来源** | 5.2 类名覆盖扩展（核心功能） |

## 业务价值

- 将行内样式占比从 60% 降至 35%（减少 35-45%）
- 使导出的 HTML 更适合转换为 React 组件
- 支持颜色、透明度、z-index、边框、简单外阴影等新类名

## 功能范围

### 包含

1. **颜色类名支持**
   - 文本颜色：`text-[#333]`、`text-[rgba(0,0,0,0.8)]`
   - 背景颜色：`bg-[#fff]`、`bg-[rgba(255,255,255,0.9)]`（仅纯色）
   - 边框颜色：`border-[#ccc]`
   - 颜色归一化：统一 rgb/rgba、#fff/#ffffff 格式

2. **透明度类名支持**
   - `opacity-[0.5]`、`opacity-[0.85]`

3. **z-index 类名支持**
   - `z-[1]`、`z-[10]`、`z-[-1]`

4. **边框宽度类名支持**
   - `border-[1px]`、`border-t-[2px]`

5. **简单外阴影类名支持**
   - 单个外阴影：`shadow-[0_2px_4px_2px_rgba(0,0,0,0.1)]`
   - 阈值：单个阴影 && 非内阴影

6. **策略配置**
   - `conservative`：只生成当前支持的类
   - `aggressive`：生成所有支持的类

### 不包含

- 渐变背景（保留行内）
- 图片背景（保留行内）
- 多重阴影（保留行内）
- 内阴影（保留行内）
- text-shadow（Tailwind 不支持任意值）

## 验收标准

### AC1：类名覆盖扩展
- **测试场景**：导出包含纯色背景、渐变背景、简单外阴影、复杂阴影、透明度的设计
- **conservative 模式**：颜色/透明度/z-index 保留行内，行内样式占比 ~60%
- **aggressive 模式**：
  - 纯色背景/颜色/透明度/z-index/边框/简单外阴影生成类
  - 渐变/图片背景/复杂阴影保留行内
  - **行内样式占比减少 35-45%**

## 关联 Stories

| Story ID | 名称 | 优先级 |
|----------|------|--------|
| Story1.1 | 颜色类名转换实现 | P0 |
| Story1.2 | 透明度和 z-index 类名实现 | P0 |
| Story1.3 | 边框和阴影类名实现 | P0 |
| Story1.4 | 策略配置和类名白名单扩展 | P0 |
| Story1.5 | utility-css 生成规则扩展 | P0 |
| Story1.6 | 文本与图标对齐优化 | P1 |

## 技术要点

- 修改 `src/utils/tailwind-mapper.ts`
- 修改 `src/utils/utility-css.ts`
- 新增颜色归一化函数 `normalizeColor()`
- 扩展 `isAllowedClass()` 白名单
- 扩展 `cssToTailwindClasses()` 转换逻辑

## 风险

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| 类爆炸 | HTML 体积增大 | 颜色归一化减少重复类 |
| 颜色格式不一致 | 重复类 | 统一格式化处理 |
| 边界情况 | 行内样式减少不达预期 | 文档说明适用场景 |

---

## PRD 原文引用

### 5.2 类名覆盖扩展（核心功能）

#### 5.2.1 当前支持（保留）
- 布局：`flex`、`flex-col`、`justify-center`、`items-center`、`gap-[9px]`、`p-[17px]`、`m-[8px]`
- 文本：`text-[14px]`、`leading-[20px]`、`tracking-[0.5px]`、`font-[500]`、`font-bold`
- 尺寸：`w-[100px]`、`h-[200px]`
- 圆角：`rounded-[8px]`
- overflow：`overflow-hidden`、`overflow-x-auto`
- 对齐：`text-left`、`text-center`
- box-sizing：`box-border`、`box-content`

#### 5.2.2 新增支持（aggressive 模式）
- **颜色**（任意值）：
  - 文本：`text-[#333]`、`text-[rgba(0,0,0,0.8)]`
  - 背景：`bg-[#fff]`、`bg-[rgba(255,255,255,0.9)]`（**仅纯色填充**）
  - 边框：`border-[#ccc]`
  - **颜色归一化**：`rgb(255,255,255)` 统一为 `rgba(255,255,255,1)`、`#fff` 统一为 `#ffffff`
- **透明度**：`opacity-[0.5]`、`opacity-[0.85]`
- **z-index**：`z-[1]`、`z-[10]`、`z-[-1]`
- **边框宽度**：`border-[1px]`、`border-t-[2px]`、`border-b-[0.5px]`
- **阴影**（仅简单外阴影）：
  - 单个外阴影：`shadow-[0_2px_4px_2px_rgba(0,0,0,0.1)]`
  - **阈值**：`box-shadow.split(',').length === 1 && !v.includes('inset')`

#### 5.2.3 保留行内的样式（aggressive 模式下仍不转类）
- **背景**：渐变、图片、多重背景
- **阴影**：多重阴影、内阴影、文本阴影
- **定位**：`position:absolute; left:123.456px; top:78.9px;`
- **变换**：`transform:matrix(0.866, 0.5, -0.5, 0.866, 0, 0);`
- **滤镜**：`filter:blur(4px) brightness(1.2);`、`backdrop-filter:blur(10px);`
- **裁切**：`clip-path:polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);`

#### 5.2.4 策略配置
- `classExtension`：
  - `conservative`（默认）：只生成当前支持的类（布局/文本/尺寸）
  - `aggressive`：生成所有支持的类（包括颜色/透明度/z-index/简单外阴影等）

### AC1：类名覆盖扩展（验收标准）
- **测试场景**：导出包含纯色背景、渐变背景、简单外阴影、复杂阴影、透明度的设计
- **conservative 模式**：颜色/透明度/z-index 保留行内，行内样式占比 ~60%
- **aggressive 模式**：
  - 纯色背景/颜色/透明度/z-index/边框/简单外阴影生成类
  - 渐变/图片背景/复杂阴影保留行内
  - **行内样式占比减少 35-45%**
