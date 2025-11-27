# Figma-Bridge 导出增强棕地 PRD

副标题：Tailwind 导出模式 + 类名覆盖扩展 + px→rem 转换 + 导出设置面板

## 1. 背景与问题

### 1.1 现状分析
- **已有能力**：项目已具备将布局/间距/圆角/字体等映射为 Tailwind-like 类名（如 `flex`、`gap-[9px]`、`w-[100px]`、`font-[500]`），并生成精简的本地 utility CSS 作为支撑。
- **技术架构**：
  - `src/utils/tailwind-mapper.ts`：负责将 CSS 转换为 Tailwind 类名
  - `src/utils/utility-css.ts`：生成对应的本地 utility CSS
  - `src/pipeline/html.ts`：组装 HTML 输出
- **当前限制**：
  - 类名覆盖范围保守：仅支持布局（flex/gap/padding/margin）、文本（font-size/line-height/letter-spacing/font-weight）、尺寸（w/h）、圆角
  - **不支持**：颜色（color/background-color/border-color）、透明度（opacity）、z-index、边框宽度、阴影等
  - 结果：导出的 HTML 仍包含大量行内样式（color/background/opacity/box-shadow 等全部行内）

### 1.2 真实诉求
1. **工作流**：`Figma → Figma-Bridge (HTML + Tailwind) → 转换工具 → React Component`
2. **核心痛点**：
   - 行内样式过多，难以转换为 React 组件的 className
   - 需要 Tailwind CDN 作为验证环境，确保类名可被 Tailwind 正确渲染
   - 理想产物：只有 Tailwind 类名 + 少量必要行内样式（position/transform matrix/clip-path 等 Tailwind 无法表达的）
3. **扩展诉求**：
   - 支持 px→rem 转换（移动端适配）
   - 配置面板可视化管理

## 2. 目标（Goals）

- **G1**：支持两种导出模式，满足不同集成场景
  - `local`（默认）：生成本地 utility CSS，零依赖
  - `tailwind-cdn`：注入 Tailwind CDN，最小化本地 CSS
- **G2**：扩展类名覆盖范围，支持颜色、透明度、z-index、边框、简单外阴影等任意值类，减少行内样式占比 **35-45%**（理想情况下 50%+）
- **G3**：支持 px→rem 转换（类名和行内样式），与导出模式解耦
- **G4**：新增"导出设置"面板，支持配置持久化和预设（移动端/桌面端）

## 3. 非目标（Non-goals）

- **N1**：不追求完全去除行内样式
  - 以下样式**必须保留行内**：
    - 定位：`position: absolute; left: 123.456px; top: 78.9px;`（动态值）
    - transform matrix：`transform: matrix(0.866, 0.5, -0.5, 0.866, 0, 0);`（Tailwind 不支持）
    - 复杂滤镜：`filter: blur(4px) brightness(1.2);`、`backdrop-filter: blur(10px);`
    - clip-path：`clip-path: polygon(...);`
    - 多重背景：`background: linear-gradient(...), url(...);`
- **N2**：不引入本地 Tailwind JIT 构建链（保持零构建特性）
- **N3**：不实现等比缩放容器（用户在加载 HTML 时自行处理）

## 4. 用户故事

- **US1**：作为前端开发者，我希望导出的 HTML 包含标准 Tailwind 类名（颜色、阴影、透明度等），这样我可以直接用工具转换为 React 组件，而不是手动处理大量行内样式。
- **US2**：作为前端开发者，我希望启用 Tailwind CDN 模式验证导出结果，确保类名可被 Tailwind 正确渲染，同时 styles.css 极小（<5KB），只包含 Tailwind 无法表达的兜底样式。
- **US3**：作为移动端开发者，我希望选择 rem 输出（1rem=16px），类名和安全的行内样式自动转换，但复杂样式（transform/filter）仍保持 px 以避免精度问题。
- **US4**：作为团队负责人，我希望通过配置面板统一团队的导出规范，避免每次手动调整参数。

## 5. 需求与范围

### 5.1 导出模式（新增）

#### 5.1.1 local 模式（默认）
- 生成 Tailwind-like 类名 + 完整本地 utility CSS
- 零依赖、离线可用
- 输出文件：
  - `index.html`（包含类名和行内样式）
  - `styles.css`（包含所有 utility 类的 CSS）

#### 5.1.2 tailwind-cdn 模式
- 注入 Tailwind CDN script
- 生成 Tailwind-like 类名 + 最小化本地 CSS（只保留 Tailwind 无法表达的兜底样式）
- 输出文件：
  - `index.html`（包含 CDN script、类名和行内样式）
  - `styles.css`（极小，只包含基础样式和兜底样式，如 `.figma-export`、复杂 filter/clip-path 等）
- CDN 配置：
  - 版本选择：v3 / v4
  - preflight 开关（默认关闭）
  - CDN URL 可配（支持企业内网镜像）

> 说明：原 PRD 中的 `tailwind-ready` 模式已被废弃，不再实现，仅保留为历史决策背景；当前实现仅支持 `local` 与 `tailwind-cdn` 两种模式。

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
- **透明度**：
  - `opacity-[0.5]`、`opacity-[0.85]`
- **z-index**：
  - `z-[1]`、`z-[10]`、`z-[-1]`
- **边框宽度**：
  - `border-[1px]`、`border-t-[2px]`、`border-b-[0.5px]`
- **阴影**（仅简单外阴影）：
  - 单个外阴影：`shadow-[0_2px_4px_2px_rgba(0,0,0,0.1)]`
  - **阈值**：`box-shadow.split(',').length === 1 && !v.includes('inset')`

#### 5.2.3 保留行内的样式（aggressive 模式下仍不转类）
- **背景**：
  - 渐变：`background:linear-gradient(180deg, #fff 0%, #000 100%);`
  - 图片：`background-image:url(images/bg.png);`
  - 多重背景：多个 layer 叠加
- **阴影**：
  - 多重阴影：`box-shadow:0 2px 4px rgba(0,0,0,0.1), inset 0 1px 2px rgba(0,0,0,0.05);`
  - 内阴影：`box-shadow:inset 0 2px 4px rgba(0,0,0,0.1);`
  - 文本阴影：`text-shadow:0 2px 4px rgba(0,0,0,0.1);`（Tailwind 不支持 text-shadow 任意值）
- **定位**：`position:absolute; left:123.456px; top:78.9px;`
- **变换**：`transform:matrix(0.866, 0.5, -0.5, 0.866, 0, 0);`
- **滤镜**：`filter:blur(4px) brightness(1.2);`、`backdrop-filter:blur(10px);`
- **裁切**：`clip-path:polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);`

#### 5.2.4 策略配置
- `classExtension`：
  - `conservative`（默认）：只生成当前支持的类（布局/文本/尺寸）
  - `aggressive`：生成所有支持的类（包括颜色/透明度/z-index/简单外阴影等）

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
    - 定位：`left`、`top`、`right`、`bottom`（精度敏感，子像素偏移会影响视觉）
    - 变换：`transform`（矩阵值不含单位）
    - 滤镜：`filter`、`backdrop-filter`（blur 参数精度敏感）
    - 背景：`background-position`、`background-size`（可能包含百分比或复杂值）
    - 阴影：`box-shadow`、`text-shadow`（x/y/blur 参数精度敏感）
    - `letter-spacing` 的 em 单位（已经是相对单位，无需转换）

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

### 5.4 配置面板（UI）

#### 5.4.1 配置项分组
1. **导出模式**
   - 单选：local / tailwind-cdn / tailwind-ready
   - Tailwind 配置（仅 tailwind-cdn 模式显示）：
     - 版本：v3 / v4
     - preflight：开关
     - CDN URL：文本输入（可选）

2. **类名策略**
   - 单选：conservative / aggressive

3. **单位系统**
   - 默认单位：px / rem
   - rem 基准值：数字输入（默认 16）
   - 转换行内样式：开关（默认关闭）

4. **预设**（快速配置）
   - 桌面端（默认）：local + px + conservative
   - 移动端：local + rem + aggressive
   - React 集成：tailwind-cdn + px + aggressive

#### 5.4.2 持久化
- 配置存储在插件 localStorage
- 支持导入/导出配置文件（JSON）

### 5.5 功能性需求（FR）

#### FR1：Tailwind CDN 注入
- 当 `styling.mode = tailwind-cdn` 时，在导出 HTML 的 `<head>` 注入：
  ```html
  <script>
    tailwind.config = {
      corePlugins: { preflight: false }
    };
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="styles.css">
  ```
- `styles.css` 只包含：
  - 基础样式（`.figma-export`、`.svg-container`）
  - Tailwind 无法表达的样式（transform matrix、clip-path、复杂 filter）

#### FR2：类名生成扩展
- 修改 `src/utils/tailwind-mapper.ts`：
  - 扩展 `isAllowedClass()` 白名单
  - 扩展 `cssToTailwindClasses()` 转换逻辑
  - 新增颜色、透明度、z-index、边框、阴影的转换规则
- 修改 `src/utils/utility-css.ts`：
  - 新增对应的 CSS 生成规则

#### FR3：rem 转换
- 新建 `src/utils/unit-converter.ts`：
  - `convertClassNameToRem(className: string, remBase: number): string`
  - `convertInlineStyleToRem(css: string, remBase: number): string`
- 在 `layoutToTailwindClasses()` 中应用转换（基于配置）

#### FR4：兜底策略
- tailwind-cdn 模式下，本地 utility CSS 始终保留（用于离线/CSP 场景）
- 如果 CDN 加载失败，页面依然正常显示（由本地 CSS 兜底）

### 5.6 非功能性需求（NFR）

- **NFR1**：视觉还原精度
  - 文本度量误差：±0.5px
  - 容器外轮廓误差：±1px
  - rem 转换后误差：<0.001rem（测试环境：Chrome、Safari、Firefox）
- **NFR2**：性能
  - aggressive 模式下，类数量增加不超过 50%
  - tailwind-cdn 模式下，CDN 扫描时间 <300ms（测试页面：100 个元素）
  - 首屏渲染性能退化 <10%
- **NFR3**：兼容性
  - 支持 Tailwind v3 和 v4
  - 支持离线环境（local 模式）
  - 支持 CSP 限制环境（自动回退到本地 CSS）


### 5.7 导出触发与导出范围（下一阶段）

> **说明：本小节为后续 Epic5-导出流程与触发机制 的规划，当前棕地迭代（Epic1–4）不实现，仅用于锁定产品决策。**

#### 5.7.1 当前行为与问题

- 当前插件行为：只要用户在 Figma 中点击 UI 稿 / Frame，即自动触发一次导出流程，生成 HTML。
- 问题：
  - 导出触发语义隐式，用户难以区分“只是选中” vs “真正导出”；
  - 导出结果难以追溯到一次明确操作（不利于协作和验收）；
  - 频繁自动导出会造成不必要的性能开销和噪音输出。

#### 5.7.2 目标行为（未来形态）

- 引入显式“导出”操作：
  - 在 Figma 插件 UI 中提供清晰的“导出”按钮；
  - **点击节点 ≠ 导出**，只有点击导出按钮才会生成可交付的导出产物。
- 导出与配置绑定：
  - 用户在配置面板中选择导出模式 / 类名策略 / 单位系统 / 预设；
  - 导出按钮使用当前配置执行一次完整导出，产物可追溯。
- 导出范围可控（具体方案在 Epic5 中细化）：
  - 至少支持：当前选中 Frame / 当前 Page；
  - 导出时在 UI 中清晰展示本次导出的范围。

#### 5.7.3 范围声明

- 本小节仅定义**产品级决策与目标形态**：
  - 不改变本轮 Epic1–4 已经约定的输出结构（HTML/CSS/配置）；
  - 不要求在当前迭代实现导出流程的重构。
- 具体实现拆分到 **Epic5-导出流程与触发机制** 中处理，作为下一阶段工作。

## 6. 技术方案（详细设计）

### 6.1 核心改动点

#### 6.1.1 tailwind-mapper.ts 扩展

```typescript
// 颜色归一化函数（新增）
function normalizeColor(color: string): string {
  // rgb(255,255,255) → rgba(255,255,255,1)
  if (/^rgb\(([^)]+)\)$/.test(color)) {
    return color.replace(/^rgb\(([^)]+)\)$/, 'rgba($1,1)');
  }
  // #fff → #ffffff
  if (/^#[0-9a-fA-F]{3}$/.test(color)) {
    const [r, g, b] = color.slice(1).split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return color;
}

// 新增白名单规则
function isAllowedClass(tw: string): boolean {
  // ... 现有规则保留 ...

  // 颜色
  if (/^text-\[#[0-9a-fA-F]{6}\]$/.test(tw)) return true;
  if (/^text-\[rgba\([^\]]+\)\]$/.test(tw)) return true;
  if (/^bg-\[#[0-9a-fA-F]{6}\]$/.test(tw)) return true;
  if (/^bg-\[rgba\([^\]]+\)\]$/.test(tw)) return true;
  if (/^border-\[#[0-9a-fA-F]{6}\]$/.test(tw)) return true;
  if (/^border-\[rgba\([^\]]+\)\]$/.test(tw)) return true;

  // 透明度
  if (/^opacity-\[0?\.\d+\]$/.test(tw)) return true;

  // z-index
  if (/^z-\[-?\d+\]$/.test(tw)) return true;

  // 边框
  if (/^border-\[(\d+(?:\.\d+)?)px\]$/.test(tw)) return true;
  if (/^border-[trbl]-\[(\d+(?:\.\d+)?)px\]$/.test(tw)) return true;

  // 阴影（简单外阴影）
  if (/^shadow-\[[\d_\-rgba(),\.px\s]+\]$/.test(tw)) return true;

  return false;
}

// 新增转换规则
export async function cssToTailwindClasses(css: string, options?: { aggressive?: boolean }): Promise<UtilityMapResult> {
  // ... 现有逻辑 ...

  if (options?.aggressive) {
    for (const [k, v] of entries) {
      // 背景处理：代码生成的是 background:#fff; 而不是 background-color
      if (k === 'background') {
        // 纯色：background:#fff; 或 background:rgb(...);
        if (/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))$/.test(v)) {
          const normalized = normalizeColor(v);
          classes.add(`bg-[${normalized}]`);
          continue;
        }
        // 渐变/图片：保留行内，不转类
        continue;
      }

      // 文本颜色
      if (k === 'color' && /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))$/.test(v)) {
        const normalized = normalizeColor(v);
        classes.add(`text-[${normalized}]`);
        continue;
      }

      // 边框颜色
      if (k === 'border-color' && /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))$/.test(v)) {
        const normalized = normalizeColor(v);
        classes.add(`border-[${normalized}]`);
        continue;
      }

      // 透明度
      if (k === 'opacity') {
        const num = parseFloat(v);
        if (!isNaN(num)) {
          classes.add(`opacity-[${num}]`);
          continue;
        }
      }

      // z-index
      if (k === 'z-index') {
        const num = parseInt(v, 10);
        if (!isNaN(num)) {
          classes.add(`z-[${num}]`);
          continue;
        }
      }

      // 边框宽度
      if (k === 'border-width') {
        const n = parsePx(v);
        if (n !== null) {
          classes.add(`border-[${n}px]`);
          continue;
        }
      }

      // box-shadow：只转换简单外阴影
      if (k === 'box-shadow') {
        const parts = v.split(',').map(s => s.trim());
        // 单个阴影 && 非内阴影
        if (parts.length === 1 && !v.includes('inset')) {
          // 替换空格为下划线，转义括号
          const escaped = v.replace(/\s+/g, '_').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
          classes.add(`shadow-[${escaped}]`);
          continue;
        }
        // 复杂阴影保留行内
        continue;
      }

      // ... 其他规则 ...
    }
  }

  // 更新 cssToClassCheckers，增加背景和阴影的判断
  const cssToClassCheckers: Record<string, Checker> = {
    // ... 原有规则 ...
    'background': (_v, cls) => {
      // 只有纯色背景才可能被转类
      if (!/^(#[0-9a-fA-F]+|rgba?\(.+\))$/.test(_v)) return false;
      return Array.from(cls).some(c => /^bg-\[.+\]$/.test(c));
    },
    'color': (_v, cls) => Array.from(cls).some(c => /^text-\[.+\]$/.test(c)),
    'border-color': (_v, cls) => Array.from(cls).some(c => /^border-\[#.+\]$/.test(c) || /^border-\[rgba.+\]$/.test(c)),
    'opacity': (_v, cls) => Array.from(cls).some(c => /^opacity-\[.+\]$/.test(c)),
    'z-index': (_v, cls) => Array.from(cls).some(c => /^z-\[.+\]$/.test(c)),
    'border-width': (_v, cls) => Array.from(cls).some(c => /^border-\[.+px\]$/.test(c)),
    'box-shadow': (_v, cls) => {
      // 只有简单外阴影才可能被转类
      const parts = _v.split(',').map(s => s.trim());
      if (parts.length > 1 || _v.includes('inset')) return false;
      return Array.from(cls).some(c => /^shadow-\[.+\]$/.test(c));
    },
  };

  // ... 返回逻辑 ...
}
```

#### 6.1.2 utility-css.ts 扩展

```typescript
export function buildUtilityCssSelective(classes: Iterable<string>, scope?: string): string {
  // ... 现有逻辑 ...

  // 新增颜色规则
  for (const c of set) {
    // 文本颜色（归一化后的格式）
    const mTextColor = c.match(/^text-\[(#[0-9a-fA-F]{6}|rgba\([^\]]+\))\]$/);
    if (mTextColor) {
      push(`${pre}.${escClassForSelector(c)}{color:${mTextColor[1]};}`);
      continue;
    }

    // 背景颜色（归一化后的格式）
    const mBgColor = c.match(/^bg-\[(#[0-9a-fA-F]{6}|rgba\([^\]]+\))\]$/);
    if (mBgColor) {
      push(`${pre}.${escClassForSelector(c)}{background-color:${mBgColor[1]};}`);
      continue;
    }

    // 边框颜色
    const mBorderColor = c.match(/^border-\[(#[0-9a-fA-F]{6}|rgba\([^\]]+\))\]$/);
    if (mBorderColor) {
      push(`${pre}.${escClassForSelector(c)}{border-color:${mBorderColor[1]};}`);
      continue;
    }

    // 透明度
    const mOpacity = c.match(/^opacity-\[(0?\.\d+|\d+)\]$/);
    if (mOpacity) {
      push(`${pre}.${escClassForSelector(c)}{opacity:${mOpacity[1]};}`);
      continue;
    }

    // z-index
    const mZIndex = c.match(/^z-\[(-?\d+)\]$/);
    if (mZIndex) {
      push(`${pre}.${escClassForSelector(c)}{z-index:${mZIndex[1]};}`);
      continue;
    }

    // 边框宽度
    const mBorderWidth = c.match(/^border-\[(\d+(?:\.\d+)?)px\]$/);
    if (mBorderWidth) {
      push(`${pre}.${escClassForSelector(c)}{border-width:${mBorderWidth[1]}px;}`);
      continue;
    }

    // box-shadow（简单外阴影，空格已转为下划线）
    const mShadow = c.match(/^shadow-\[(.+)\]$/);
    if (mShadow) {
      // 将下划线还原为空格，去除转义
      const shadowValue = mShadow[1].replace(/_/g, ' ').replace(/\\\(/g, '(').replace(/\\\)/g, ')');
      push(`${pre}.${escClassForSelector(c)}{box-shadow:${shadowValue};}`);
      continue;
    }

    // ... 其他规则 ...
  }

  // ... 返回逻辑 ...
}
```

#### 6.1.3 unit-converter.ts（新建）

```typescript
export interface UnitConfig {
  default: 'px' | 'rem';
  remBase: number;
  convertInline: boolean;
}

export function convertClassNameToRem(className: string, remBase: number): string {
  return className.replace(/\[(\d+(?:\.\d+)?)px\]/g, (_, px) => {
    const rem = parseFloat(px) / remBase;
    return `[${rem.toFixed(3)}rem]`;
  });
}

export function convertInlineStyleToRem(css: string, remBase: number): string {
  // 转换的安全属性（完整列表）
  const safeProps = [
    // 尺寸
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    // 间距
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'gap', 'row-gap', 'column-gap',
    // 文本
    'font-size', 'line-height',
    // 边框
    'border-radius',
    'border-top-left-radius', 'border-top-right-radius',
    'border-bottom-left-radius', 'border-bottom-right-radius',
    'border-width', 'border-top-width', 'border-right-width',
    'border-bottom-width', 'border-left-width',
    'outline-offset'
  ];

  // 构建正则（只匹配 px 单位）
  const regex = new RegExp(`(${safeProps.join('|')})\\s*:\\s*(\\d+(?:\\.\\d+)?)px`, 'g');

  // 替换 px → rem
  let result = css.replace(regex, (_, prop, px) => {
    const rem = parseFloat(px) / remBase;
    return `${prop}:${rem.toFixed(3)}rem`;
  });

  // letter-spacing 特殊处理：只转换 px 单位，不转换 em 单位
  result = result.replace(/letter-spacing\s*:\s*(\d+(?:\.\d+)?)px/g, (_, px) => {
    const rem = parseFloat(px) / remBase;
    return `letter-spacing:${rem.toFixed(3)}rem`;
  });

  return result;
}
```

#### 6.1.4 index.ts 改动

```typescript
function writeOutputPackage(
  bodyHtml: string,
  cssText: string,
  headLinks: string,
  imageIds: string[],
  svgFiles: string[],
  config: ExportConfig
) {
  let finalHeadLinks = headLinks;
  let finalCssText = cssText;

  // Tailwind CDN 注入
  if (config.styling.mode === 'tailwind-cdn') {
    const tw = config.styling.tailwind || { version: 'v3', preflight: false };
    const cdnUrl = tw.cdnUrl || 'https://cdn.tailwindcss.com';

    finalHeadLinks += `    <script>
      tailwind.config = {
        corePlugins: { preflight: ${tw.preflight} }
      };
    </script>
    <script src="${cdnUrl}"></script>\n`;

    // 过滤掉 utility 类的 CSS，只保留基础和兜底样式
    finalCssText = filterUtilityClasses(cssText, '.figma-export');
  } else if (config.styling.mode === 'tailwind-ready') {
    // 不生成任何 CSS
    finalCssText = '';
  }

  // ... 原有逻辑 ...
}

function filterUtilityClasses(cssText: string, scope?: string): string {
  const lines = cssText.split('\n');

  // utility 类的前缀列表
  const utilityPrefixes = [
    'flex', 'inline-flex', 'items-', 'justify-', 'gap-',
    'p-', 'px-', 'py-', 'pt-', 'pr-', 'pb-', 'pl-',
    'm-', 'mx-', 'my-', 'mt-', 'mr-', 'mb-', 'ml-', '-m-', '-mx-', '-my-', '-mt-', '-mr-', '-mb-', '-ml-',
    'w-', 'h-',
    'text-', 'leading-', 'tracking-', 'font-',
    'rounded-',
    'bg-', 'border-', 'opacity-', 'z-', 'shadow-',
    'overflow-', 'box-', 'self-', 'shrink-', 'grow', 'basis-',
    'whitespace-'
  ];

  const kept = lines.filter(line => {
    const trimmed = line.trim();

    // 保留基础样式
    if (trimmed.includes('.figma-export') ||
        trimmed.includes('.svg-container') ||
        trimmed.includes('html') ||
        trimmed.includes('body')) {
      return true;
    }

    // 移除 utility 类（考虑 scope）
    const prefix = scope ? `${scope} .` : '.';
    for (const util of utilityPrefixes) {
      // 完整匹配：类名开头 + 类选择器
      if (trimmed.startsWith(`${prefix}${util}`) &&
          (trimmed.includes('{') || trimmed.match(/\s*\{/))) {
        return false;
      }
      // 无 scope 的情况
      if (!scope && trimmed.startsWith(`.${util}`) &&
          (trimmed.includes('{') || trimmed.match(/\s*\{/))) {
        return false;
      }
    }

    return true;
  });

  return kept.join('\n');
}
```

### 6.2 配置流程

```typescript
// 配置接口
export interface ExportConfig {
  styling: {
    mode: 'local' | 'tailwind-cdn' | 'tailwind-ready';
    classExtension: 'conservative' | 'aggressive';
    tailwind?: {
      version: 'v3' | 'v4';
      preflight: boolean;
      cdnUrl?: string;
    };
  };
  units: {
    default: 'px' | 'rem';
    remBase: number;
    convertInline: boolean;
  };
}

// 默认配置
export const DEFAULT_CONFIG: ExportConfig = {
  styling: {
    mode: 'local',
    classExtension: 'conservative'
  },
  units: {
    default: 'px',
    remBase: 16,
    convertInline: false
  }
};
```

### 6.3 集成点

```typescript
// src/pipeline/html.ts
export async function createContentAssets(
  irNodes: RenderNodeIR[],
  cssRules: string,
  googleFontsUrl?: string | null,
  chineseFontsUrls?: string[],
  config?: ExportConfig  // 新增参数
): Promise<{ bodyHtml: string; cssText: string; headLinks: string }> {
  const cfg = config || DEFAULT_CONFIG;

  // ... 现有逻辑 ...

  // 生成类名（基于 aggressive 配置）
  const util = await layoutToTailwindClasses(layout, boxCss, {
    aggressive: cfg.styling.classExtension === 'aggressive'
  });

  // rem 转换
  if (cfg.units.default === 'rem') {
    util.classNames = util.classNames.map(c => convertClassNameToRem(c, cfg.units.remBase));
    if (cfg.units.convertInline) {
      util.remainingCss = convertInlineStyleToRem(util.remainingCss, cfg.units.remBase);
    }
  }

  // ... 后续逻辑 ...
}
```

## 7. 配置接口（JSON）

### 7.1 简化版（推荐）

```json
{
  "styling": {
    "mode": "local",
    "classExtension": "conservative",
    "tailwind": {
      "version": "v3",
      "preflight": false,
      "cdnUrl": "https://cdn.tailwindcss.com"
    }
  },
  "units": {
    "default": "px",
    "remBase": 16,
    "convertInline": false
  }
}
```

### 7.2 预设示例

```json
// 桌面端默认
{
  "styling": { "mode": "local", "classExtension": "conservative" },
  "units": { "default": "px", "remBase": 16, "convertInline": false }
}

// 移动端
{
  "styling": { "mode": "local", "classExtension": "aggressive" },
  "units": { "default": "rem", "remBase": 16, "convertInline": false }
}

// React 集成
{
  "styling": { "mode": "tailwind-cdn", "classExtension": "aggressive", "tailwind": { "version": "v3", "preflight": false } },
  "units": { "default": "px", "remBase": 16, "convertInline": false }
}
```

## 8. 验收标准（Acceptance Criteria）

### AC1：类名覆盖扩展
- **测试场景**：导出包含纯色背景、渐变背景、简单外阴影、复杂阴影、透明度的设计（典型混合场景）
- **conservative 模式**：
  - 颜色/透明度/z-index 保留行内
  - 布局/文本/尺寸生成类
  - 行内样式占比：~60%
- **aggressive 模式**：
  - 纯色背景/颜色/透明度/z-index/边框/简单外阴影生成类
  - 渐变背景/图片背景/复杂阴影/定位/transform 保留行内
  - **行内样式占比减少 35-45%**（对比 conservative，即从 60% 降至 33-39%）
  - **验证方法**：统计导出 HTML 中 `style=` 属性的字符总数占比

### AC2：Tailwind CDN 模式
- **测试场景**：aggressive + tailwind-cdn 模式导出
- **验证**：
  - `index.html` 包含 Tailwind CDN script
  - `styles.css` 大小 <5KB（只包含基础和兜底样式）
  - 浏览器中打开，所有 Tailwind 类正确渲染
  - 离线环境下，页面仍正常显示（本地 CSS 兜底）

### AC3：rem 转换
- **测试场景**：units.default=rem + remBase=16
- **验证**：
  - 类名正确转换：`w-[100px]` → `w-[6.25rem]`
  - `<style>` 包含 `html{font-size:16px;}`
  - convertInline=true 时，安全行内样式转换为 rem
  - convertInline=false 时，行内样式保持 px
  - 视觉还原误差 <0.001rem

### AC4：配置面板
- **验证**：
  - UI 正确显示所有配置项
  - 切换模式时，相关配置项联动显示/隐藏
  - 配置持久化，刷新插件后配置保留
  - 预设功能正常，一键切换配置

## 9. 风险与缓解

### R1：类爆炸（任意值类过多）
- **风险**：aggressive 模式下，大量任意值类（如每个颜色值都生成一个类）导致 HTML 体积增大
- **缓解**：
  - 颜色归一化（`rgb` → `rgba`、`#fff` → `#ffffff`）减少重复类
  - 对于重复度低的样式（如 box-shadow），设置阈值（使用次数 ≤1 时保留行内）
  - 文档中说明 aggressive 模式适用场景（组件化项目，颜色/间距复用度高）

### R2：Tailwind CDN 性能
- **风险**：CDN 扫描大量任意值类可能导致页面加载卡顿
- **缓解**：
  - 文档中说明 tailwind-cdn 模式适用场景（验证环境、小页面）
  - 生产环境推荐 tailwind-ready 模式（用户自己构建 Tailwind）
  - 提供性能监控指标（CDN 扫描时间、首屏渲染时间）

### R3：rem 精度问题
- **风险**：px→rem 转换可能导致像素不对齐（0.5px → 0.03125rem）
- **缓解**：
  - 保留 3 位小数
  - convertInline 默认 false（只转换类名，行内保持 px）
  - 定位属性（left/top）、阴影参数不转换，保持 px 精度
  - 文档中说明 rem 模式的精度限制

### R4：颜色格式不一致
- **风险**：`#fff` vs `#ffffff`、`rgb()` vs `rgba()` 可能导致重复类
- **缓解**：
  - 统一格式化：`rgb(255,255,255)` → `rgba(255,255,255,1)`、`#fff` → `#ffffff`
  - 在 `cssToTailwindClasses()` 中做归一化处理
  - **实现细节**：在 6.1.1 中已补充 `normalizeColor()` 函数

### R5：浏览器兼容性
- **风险**：Tailwind v4 还在 beta，API 可能变化
- **缓解**：
  - 默认使用 v3
  - v4 支持标记为 beta
  - 提供版本切换选项

### R6：背景和阴影的边界情况（新增）
- **风险**：渐变、多重背景、复杂阴影无法转类，aggressive 模式下行内样式占比可能只减少 40-50%（而不是预期的 50-70%）
- **影响因素**：
  - 设计中渐变背景的占比（渐变无法转类，必须保留行内）
  - 多重阴影的占比（只有简单外阴影可转类）
  - 图片背景的占比（图片无法转类）
- **缓解**：
  - 文档中明确：aggressive 模式主要优化纯色背景、简单外阴影、颜色/透明度/z-index
  - 对于设计复杂的页面（大量渐变/多重背景/复杂阴影），行内样式占比可能仍然较高（30-40%）
  - 提供分析工具：导出前预估可转类 vs 必须行内的样式占比，给用户明确预期
  - **建议**：在导出设置面板中显示"预估行内样式占比"指标

## 10. 实施里程碑

### 阶段 1：类名覆盖扩展（3-5 天）
1. 扩展 `tailwind-mapper.ts`：新增颜色/透明度/z-index/边框/阴影规则
2. 扩展 `utility-css.ts`：新增对应 CSS 生成
3. 测试验证：对比 conservative vs aggressive 的行内样式占比

### 阶段 2：Tailwind CDN 模式（2-3 天）
4. 实现配置接口 `ExportConfig`
5. 修改 `writeOutputPackage()`：支持 CDN 注入和 CSS 过滤
6. 测试验证：tailwind-cdn 模式在浏览器中的渲染效果

### 阶段 3：rem 转换（1-2 天）
7. 新建 `unit-converter.ts`
8. 集成到 `createContentAssets()` 流程
9. 测试验证：rem 转换精度和视觉还原

### 阶段 4：配置面板（2-3 天）
10. 设计 UI（导出模式/类名策略/单位系统/预设）
11. 实现配置持久化（localStorage）
12. 测试验证：UI 交互和配置加载

### 阶段 5：文档和优化（1-2 天）
13. 编写用户文档（各模式的使用场景）
14. 性能测试（类数量、CSS 体积、首屏渲染）
15. 边界情况测试（离线、CSP、复杂样式）

**总计：9-15 天**

## 11. 回滚策略

- **任意阶段可回退**：
  - 关闭 aggressive 模式 → 回到 conservative
  - 切换到 local 模式 → 移除 CDN 依赖
  - 切换到 px → 禁用 rem 转换
- **兼容性**：
  - 新配置向后兼容，未配置时使用默认值
  - 旧版本导出的 HTML 不受影响

## 12. 附录

### 12.1 示例输出对比

#### conservative + local 模式（当前）
```html
<div class="flex gap-[16px]" style="color:#333;background:#fff;opacity:0.8;z-index:10;box-shadow:0 2px 4px rgba(0,0,0,0.1);">
  <span class="text-[14px] font-[500]" style="color:#666;">文本</span>
</div>
```

```css
/* styles.css */
.flex{display:flex;}
.gap-\[16px\]{gap:16px;}
.text-\[14px\]{font-size:14px;}
.font-\[500\]{font-weight:500;}
```

#### aggressive + tailwind-cdn 模式（目标）
```html
<script>
  tailwind.config = { corePlugins: { preflight: false } };
</script>
<script src="https://cdn.tailwindcss.com"></script>

<div class="flex gap-[16px] bg-[#fff] text-[#333] opacity-[0.8] z-[10] shadow-[0_2px_4px_rgba(0,0,0,0.1)]">
  <span class="text-[14px] font-[500] text-[#666]">文本</span>
</div>
```

```css
/* styles.css - 极小 */
.figma-export .svg-container > svg{display:block;width:100%;height:100%;}
/* Tailwind 无法表达的兜底样式 */
```

### 12.2 技术依赖

- 现有依赖：
  - `css-to-tailwindcss`：用于 CSS → Tailwind 类名转换
- 新增依赖：无（纯 TypeScript 实现）

### 12.3 性能基准

#### 测试页面假设
- **100 个元素**，包含：
  - 50% 纯色背景（可转类）
  - 30% 渐变背景（保留行内）
  - 20% 图片背景（保留行内）
  - 70% 有外阴影（其中 50% 是简单外阴影，可转类；20% 是多重/内阴影，保留行内）
  - 80% 有文本颜色（可转类）
  - 40% 有透明度（可转类）

#### Conservative 模式（当前）
- 类数量：~150
- styles.css：~8KB
- 行内样式占比：~60%
  - 定位（left/top）：必须行内
  - 颜色/背景：全部行内
  - 透明度/z-index：全部行内
  - 阴影：全部行内

#### Aggressive 模式（修正后的预期）
- 类数量：~210（+40%）
- styles.css（local）：~11KB（+38%）
- styles.css（tailwind-cdn）：~3KB（-62%）
- **行内样式占比：~35%（-42%）**
  - 可转类的：
    - 纯色背景（50%）
    - 简单外阴影（35%）
    - 文本颜色（80%）
    - 透明度（40%）
    - z-index（部分）
  - 必须行内的：
    - 定位（left/top）：必须
    - 渐变背景（30%）
    - 图片背景（20%）
    - 复杂阴影（15%）
    - transform matrix
    - 复杂 filter

#### 理想场景（设计简单，纯色为主）
- **假设**：80% 纯色背景，80% 简单外阴影，无渐变
- **行内样式占比**：~20%（-67%）
  - 只剩定位、transform、filter 等必须行内的样式

#### 复杂场景（设计复杂，大量渐变/阴影）
- **假设**：20% 纯色背景，60% 渐变，40% 复杂阴影
- **行内样式占比**：~45%（-25%）
  - 大量样式仍需保留行内

#### 总结
- **保守估计**：aggressive 模式减少行内样式 **35-45%**（而不是 PRD 最初的 50-70%）
- **实际效果取决于设计风格**：
  - 扁平化设计（纯色为主）：效果好（-50% 以上）
  - 渐变/阴影丰富的设计：效果一般（-30% 左右）

---

**文档版本**：v2.1（修正版）
**更新日期**：2025-11-11
**作者**：Winston (Architect) + Bob (Scrum Master)

**关键修正**：
- 明确背景转换只支持纯色（渐变/图片保留行内）
- 明确阴影转换只支持简单外阴影（多重/内阴影保留行内）
- 补充颜色归一化逻辑（防止重复类）
- 补充完整的 rem 安全属性列表
- 修正 filterUtilityClasses() 实现（考虑 scope）
- 修正性能基准：行内样式减少 35-45%（而不是 50-70%）
- 新增风险 R6（背景和阴影的边界情况）
