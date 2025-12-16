---
name: figma-layout-optimizer
description: 将机器生成的混乱的 react 组件转换为完全可在实际项目中使用的生产级别组件
---

## 核心目标

**将 `dist-react/src/generated` 中的机器生成代码 → 生产级高可用组件**

生产级组件 = **语义化布局** + **视觉完整还原** + **最小化 Props**

```
输入: Figma 导出的全 absolute 定位代码
      ↓ 布局转换 + 视觉保持
输出: 符合蓝图策略的 flex/grid 语义化组件（视觉完全一致）
```

---

## 🔴 前置依赖（必须）

**必须先执行 `figma-component-analyzer` skill 生成蓝图文件**

| 依赖文件 | 路径 |
|---------|------|
| 组件蓝图 | `dist-react/src/component-blueprint.json` |
| 原始代码 | `dist-react/src/generated/` |

---

## 🔴 三大核心支柱（缺一不可）

### 支柱零：文档流优先原则（最高优先级）

**黄金法则：文档流是默认，定位是例外**

```
健康的前端项目：
├─ 95%+ 元素使用文档流（flex/grid/block）
└─ <5% 元素使用定位（absolute/fixed/sticky）
```

#### 为什么这是最高优先级？

1. **可维护性**：文档流布局随内容自适应，定位布局需要手动计算坐标
2. **响应式**：文档流天然支持响应式，定位需要额外媒体查询
3. **可访问性**：定位破坏阅读顺序，影响屏幕阅读器
4. **协作效率**：文档流代码直观，定位代码需要脑补坐标关系

#### 大块内容绝不定位

**面积 > 10% 或 宽度 > 200px 的元素，禁止使用 absolute**

```tsx
// ❌ 严重错误：大块内容使用绝对定位
<div className="page relative">
  <div className="main-panel absolute left-[28px] top-[48px]">...</div>
  <div className="right-panel absolute left-[760px] top-[0px]">...</div>
</div>

// ✅ 正确：使用文档流 + 边距控制
<div className="page flex gap-[29px] pt-[48px] px-[28px]">
  <div className="main-panel flex-1">...</div>
  <div className="right-panel w-[240px]">...</div>
</div>
```

---

### 支柱一：语义化布局（蓝图强制约束）

**布局策略必须符合蓝图，这是硬性约束**

| 约束项 | 说明 |
|--------|------|
| 组件命名 | 必须使用蓝图中定义的 `name` |
| 布局策略 | 必须使用蓝图中指定的 `strategy`（flex-row/flex-column/grid） |
| 组件层级 | 严格遵循蓝图的 atoms/layouts/composites 分类 |
| 定位元素 | **只有**蓝图 `positioned` 数组中的元素允许 absolute/fixed/sticky |

**禁止行为**：
- ❌ 用 absolute 实现并排/堆叠/网格布局
- ❌ 给非白名单元素加 absolute/fixed
- ❌ 用 left/top 像素值定位内容元素
- ❌ 擅自新增蓝图未定义的组件
- ❌ 合并蓝图中独立定义的组件

---

### 支柱二：视觉完整还原（硬性指标）

**在语义化布局的基础上，必须实现像素级视觉还原**

#### 2.1 像素级还原

**所有视觉属性必须使用原始值**：
- 所有颜色必须使用原始值（禁止近似）
- 所有字号必须使用原始值
- 所有 gap、padding、margin 等间距必须使用原始值
- 所有圆角、阴影、滤镜：必须完整保留

#### 2.2 装饰层完整保留

**必须逐层迁移，禁止省略或简化**：
- 所有 `backgroundImage: url(...)` → 完整迁移
- 所有 `filter: blur(...)` 特效 → 完整迁移
- 所有 `src="svgs/xxx.svg"` → **每个文件名都要迁移**
- 所有多层 SVG 组合（3-4层嵌套）→ **保留所有层级和定位**
- 所有 `boxShadow`、`backdrop-filter` → 完整迁移

**🔴 禁止**: 省略、简化、用注释代替、用 placeholder 代替

#### 2.3 资源数量一致性（硬性指标）

```
原始代码 SVG 清单 = 优化代码 SVG 清单（必须完全一致）
原始代码 backgroundImage 数量 = 优化代码 backgroundImage 数量
原始代码 filter/blur 数量 = 优化代码 filter/blur 数量
```

**任何资源缺失都是严重错误，必须修复后才能交付**

#### 2.4 装饰性资源定位规则

| 资源类型 | 处理方式 |
|----------|----------|
| 纯装饰性图片/SVG（背景blur、渐变叠加、opacity < 0.6） | 保留 `absolute` |
| 内容性图片/SVG（产品图、头像、图标按钮） | 父容器转 `flex` / `grid` |
| 白名单元素（positioned[]） | 按蓝图指定的 position 类型 |

---

### 支柱 2.5：响应式单位转换（rem 优先）

**🔴 核心理念：设计稿是固定尺寸，组件要适配多设备**

#### 转换规则
```
基准：html { font-size: 16px }（与 Tailwind CSS 一致）
公式：rem = px / 16
示例：1000px → 62.5rem，16px → 1rem，32px → 2rem
```

#### 属性分类

| 必须 rem | 可选 px | 说明 |
|----------|---------|------|
| 容器尺寸（w/h） | 边框宽度 | 大尺寸需响应式 |
| 间距（gap/p/m） | 阴影偏移 | 间距需响应式 |
| 字号 | blur 值 | 字号需响应式 |
| 大圆角 | 小圆角（<4px） | 细节可保持精确 |

---

### 支柱 2.6：设计审美原则（视觉精修）

**🔴 核心理念：设计稿 PNG 是视觉真相，generated 代码只是参考**

#### 为什么需要审美判断？

机械转换的代码存在：换行错误、重复内容、间距不协调、层次混乱。

**解决方案：以设计审美眼光审视，参照设计稿 PNG 修正**

#### 审美四原则

| 原则 | 检查要点 |
|------|----------|
| **文本正确** | 对比 PNG 确认换行、检查重复、短文本不换行 |
| **呼吸感** | 留白充足、padding 适当、组件间有分隔 |
| **层次感** | 字号层级分明、对比度合理、前后景分离 |
| **对齐感** | 基线对齐、列对齐、网格一致、图文居中 |

---

### 支柱 2.7：文本处理规则

**🔴 核心理念：以设计稿 PNG 为视觉标准，不盲信 generated 代码**

#### 换行决策

| 设计稿表现 | 代码处理 |
|------------|----------|
| 单行显示 | `whitespace-nowrap` |
| 截断省略 | `truncate` / `line-clamp-N` |
| 多行段落 | 正常换行 + `max-w` |

#### 重复文案

**来源**：Figma 图层命名重复、导出时节点复制、组件嵌套

**处理**：保留正确位置的文本，删除重复的

---

### 支柱三：最小化 Props

#### 3.1 Props 设计原则

**静态内容 = 完整内联到代码**
- 装饰层（背景、渐变、blur 效果）→ 完整保留所有层级
- 固定文案（当前需求范围内不会变化）
- UI图标（多层SVG组合）→ **禁止省略，必须完整迁移所有层级**

**动态内容 = Props**
- 业务数据（标题、数量、状态）
- 回调函数（onClick、onChange）
- 可变文案（多处且内容不同）

**关键**: "内置"指完整写入代码，而非省略或用注释代替！

#### 3.2 类型设计原则

1. **业务数据类型**：反映领域模型（`SubjectCardData`）
2. **组件 Props 类型**：最小化、明确化，避免 `any`
3. **枚举类型**：穷举业务状态（`SubjectType = 'chinese' | 'math' | ...`）
4. **Mock 数据**：与组件解耦，独立文件管理

---

## 工作流程

### Phase 1: 蓝图解析与资源清点

**输入**：`component-blueprint.json` + `generated/`

**输出**：执行计划 + 资源清单

1. **读取蓝图文件**，验证完整性（atoms/layouts/composites/positioned 都有定义）
2. **构建 positioned 白名单**：`Set(blueprint.positioned.map(p => p.name))`
3. **构建布局策略映射**：`Map(name → strategy)`
4. **清点原始代码资源**（关键步骤）：
   ```bash
   # 提取 SVG 清单
   grep -roh 'src="svgs/[^"]*"' dist-react/src/generated/*.tsx | sort | uniq > /tmp/original_svgs.txt
   # 统计 backgroundImage
   grep -c 'backgroundImage' dist-react/src/generated/*.tsx
   # 统计 filter/blur
   grep -c 'filter.*blur\|blur(' dist-react/src/generated/*.tsx
   ```
5. **记录资源清单**，后续验证时对比

---

### Phase 2: 由外向内实现（关键顺序）

**🔴 必须按此顺序实现，禁止由内向外**

#### Step 1: 创建目录结构
```
dist-react/src/optimized/
├── Page.tsx
├── types.ts
├── mockData.ts
└── components/
    ├── atoms/
    └── composites/
```

#### Step 2: 先实现 Page 布局框架（🔴 关键步骤）

**强制约束**：
- Page 容器使用 `relative`，所有主面板作为文档流子项
- **禁止对任何主面板使用 absolute/fixed**
- 三栏布局使用 `flex` + `gap` 或 `grid`

```tsx
// ✅ 正确：主面板是 flex 子项
<div className="page-viewport relative w-[1000px] h-[600px]">
  {/* 背景装饰：absolute 允许 */}
  <div className="page-background absolute inset-0 z-0" />

  {/* 主内容：flex 布局，不是 absolute */}
  <main className="page-content flex gap-[29px] h-full pt-[48px] px-[28px]">
    <aside className="left-panel w-[221px]">...</aside>
    <section className="center-panel flex-1">...</section>
    <aside className="right-panel w-[240px]">...</aside>
  </main>
</div>

// ❌ 错误：主面板使用 absolute
<div className="page-viewport relative">
  <main className="page-content absolute left-[28px] top-[48px]">...</main>
  <aside className="right-panel absolute left-[760px] top-[0]">...</aside>
</div>
```

**执行检查**：
- [ ] page-content 不是 absolute
- [ ] left-panel/center-panel/right-panel 不是 absolute
- [ ] 只有背景装饰层使用 absolute

#### Step 3: 再实现 Composites（复合组件）
- 按蓝图 `composites` 逐个实现
- 使用蓝图指定的 `strategy`
- **完整迁移所有装饰层**

#### Step 4: 然后实现 Atoms（原子组件）
- 按蓝图 `atoms` 逐个实现
- 保持最小化，单一职责

#### Step 5: 最后回填装饰层
- 检查所有装饰层是否完整迁移
- 确保 positioned 白名单元素保留正确定位

#### Step 6: 抽取 Mock 数据
- 将硬编码数据提取到 `mockData.ts`
- 定义类型到 `types.ts`

---

### Phase 3: 布局转换规则

#### 3.1 Grid 布局转换

**当蓝图 `strategy: "grid"` 时**

```tsx
// ❌ 错误：用 absolute 定位
<div className="relative w-[1000px] h-[600px]">
  <div className="absolute left-[0px] w-[221px]">Left</div>
  <div className="absolute left-[221px] w-[510px]">Center</div>
  <div className="absolute left-[760px] w-[240px]">Right</div>
</div>

// ✅ 正确：用 grid 布局
<div className="grid grid-cols-[221px_510px_240px] w-[1000px] h-[600px]">
  <div>Left</div>
  <div>Center</div>
  <div>Right</div>
</div>
```

#### 3.2 Flex 布局转换

**当蓝图 `strategy: "flex-row"` 或 `"flex-column"` 时**

```tsx
// ❌ 错误
<div className="relative">
  <div className="absolute left-[0px] top-[0px]">Item1</div>
  <div className="absolute left-[0px] top-[80px]">Item2</div>
</div>

// ✅ 正确
<div className="flex flex-col gap-[80px]">
  <div>Item1</div>
  <div>Item2</div>
</div>
```

#### 3.3 Positioned 元素处理

**只有 `blueprint.positioned[]` 中的元素保留定位**

```tsx
// SubjectCard 有装饰元素（在 positioned 白名单中）
<div className="subject-card relative flex flex-col gap-[16px] p-[16px]">
  {/* 内容层：使用 flex 布局 */}
  <Badge />
  <h3>{title}</h3>
  <ProgressText />

  {/* 装饰层：允许 absolute（在白名单中） */}
  <div
    className="subject-card-decoration absolute right-0 bottom-0 w-[74px] h-[74px] pointer-events-none"
    style={{ backgroundImage: `url('${decorationImage}')` }}
  />
</div>
```

#### 3.4 🔴 fixed 定位的严格限制

**核心问题**：`fixed` 定位相对于**浏览器视口**，不是组件容器。

在以下场景 fixed 定位会失效：
- 组件嵌入到其他页面（非独占视口）
- 在 iframe 中预览
- 在非设计尺寸（如 1000x600）的页面中预览

**规则**：
| 场景 | 做法 | 说明 |
|------|------|------|
| 真实全屏应用 | 可用 `fixed` | 组件确实独占视口 |
| 组件预览/嵌入 | **禁止 `fixed`** | 用 `sticky` 或 `absolute` |
| 通用组件库 | **禁止 `fixed`** | 无法预知使用场景 |

**替代方案**：

```tsx
// ❌ 错误：fixed 定位（嵌入场景会跑偏）
<header className="status-bar fixed top-0 left-0 w-[1000px]">...</header>
<nav className="tab-bar fixed bottom-[20px] left-[316px]">...</nav>

// ✅ 正确方案1：sticky 定位（相对于滚动容器）
<div className="page-viewport relative h-[600px] overflow-hidden">
  <header className="status-bar sticky top-0 w-full z-50">...</header>
  <main>...</main>
  <nav className="tab-bar sticky bottom-0 w-full z-50">...</nav>
</div>

// ✅ 正确方案2：absolute 定位（相对于容器）
<div className="page-viewport relative h-[600px] overflow-hidden">
  <header className="status-bar absolute top-0 left-0 w-full z-50">...</header>
  <main className="pt-[24px] pb-[76px]">...</main>
  <nav className="tab-bar absolute bottom-[20px] left-1/2 -translate-x-1/2 z-50">...</nav>
</div>
```

**执行要求**：
1. 生成的组件默认**不使用 fixed 定位**
2. 状态栏、底部导航使用 `absolute` + 容器 `relative`
3. 在容器上添加 `overflow-hidden` 限制定位边界

---

### Phase 4: 自动化验证与修复 🤖

**完成实现后，必须执行以下验证，全部通过才能交付**

#### 4.1 TypeScript 类型检查
```bash
cd dist-react && pnpm tsc --noEmit
```
- ✗ 如有错误 → 自动修复类型问题 → 重新检查

#### 4.2 🔴 定位使用率检查（核心指标）

```bash
# 统计定位元素数量
echo "=== Positioned Elements ==="
grep -roh 'absolute\|fixed\|sticky' dist-react/src/optimized/**/*.tsx | wc -l

# 统计总元素数量（近似：统计 className）
echo "=== Total Elements ==="
grep -roh 'className=' dist-react/src/optimized/**/*.tsx | wc -l
```

**硬性指标**：
| 指标 | 要求 | 失败处理 |
|------|------|----------|
| **定位使用率** | < 5% | 找出非必要定位元素，改用文档流 |
| **大块定位** | 0 个 | 宽度 >200px 的定位元素必须改用 flex/grid |
| **内容定位** | 0 个 | 文本/列表/按钮等内容元素禁止定位 |

#### 4.3 大块元素检查（🔴 关键）

```bash
# 检查宽度 > 200px 的绝对定位元素
grep -rn 'absolute.*w-\[2[0-9][0-9]' dist-react/src/optimized/**/*.tsx
grep -rn 'absolute.*w-\[[3-9][0-9][0-9]' dist-react/src/optimized/**/*.tsx
grep -rn 'absolute.*w-\[[0-9][0-9][0-9][0-9]' dist-react/src/optimized/**/*.tsx
```
- ✓ 输出应为空（无大块绝对定位元素）
- ✗ 如有匹配 → 检查是否为装饰层 → 如否则改用文档流

#### 4.4 内容元素定位检查

```bash
# 检查是否有面板/列表等内容元素使用定位
grep -rn 'panel.*absolute\|list.*absolute\|content.*absolute' dist-react/src/optimized/**/*.tsx
```
- ✓ 输出应为空（内容元素不应定位）
- ✗ 如有匹配 → 改用 flex/grid + gap/margin

#### 4.4.1 🔴 fixed 定位检查（关键）

```bash
# 检查是否使用了 fixed 定位
grep -rn '\bfixed\b' dist-react/src/optimized/**/*.tsx
```
- ✓ **输出必须为空**（组件场景禁止使用 fixed）
- ✗ 如有匹配 → 改为 `absolute` + 确保父容器有 `relative`

**fixed 改 absolute 示例**：
```tsx
// 修复前：fixed（会跑偏）
<header className="status-bar fixed top-0 left-0 w-[1000px]">

// 修复后：absolute + 容器 relative
<div className="page-viewport relative overflow-hidden">
  <header className="status-bar absolute top-0 left-0 w-full">
```

#### 4.5 布局合规检查
```bash
# 统计 absolute 数量对比
echo "=== Original ===" && grep -c 'absolute' dist-react/src/generated/*.tsx || echo "0"
echo "=== Optimized ===" && grep -c 'absolute' dist-react/src/optimized/**/*.tsx || echo "0"
```
- ✓ absolute 减少 **> 80%**（从原始代码的全 absolute）
- ✓ 主区块（占比 > 10%）无 absolute
- ✓ 所有 absolute 元素在 positioned 白名单中

#### 4.6 资源一致性检查（🔴 硬性指标）
```bash
# 提取 SVG 文件清单对比
grep -roh 'src="svgs/[^"]*"' dist-react/src/generated/*.tsx | sort | uniq > /tmp/original_svgs.txt
grep -roh 'src="svgs/[^"]*"' dist-react/src/optimized/**/*.tsx | sort | uniq > /tmp/optimized_svgs.txt
diff /tmp/original_svgs.txt /tmp/optimized_svgs.txt

# 提取 images 文件清单对比
grep -roh "url('[^']*images/[^']*')" dist-react/src/generated/*.tsx | sort | uniq > /tmp/original_images.txt
grep -roh "url('[^']*images/[^']*')" dist-react/src/optimized/**/*.tsx | sort | uniq > /tmp/optimized_images.txt
diff /tmp/original_images.txt /tmp/optimized_images.txt
```
- ✓ **diff 输出必须为空**（SVG 完全一致）
- ✓ **diff 输出必须为空**（images 完全一致）
- ✗ 如有差异 → 找出缺失资源 → 补充到对应组件 → 重新检查

#### 4.7 代码质量检查
```bash
# 检查 Component_xxx 命名
grep -r "Component_" dist-react/src/optimized --include="*.tsx"
# 检查单文件行数
find dist-react/src/optimized -name "*.tsx" -exec wc -l {} \;
```
- ✓ `Component_xxx` 清零
- ✓ 单组件 < 200 行（装饰层密集的组件可放宽到 400 行）

#### 4.8 🔴 rem 单位检查

```bash
# 统计 px 和 rem 的使用比例
echo "=== px usage ===" && grep -roh '\[[0-9]*px\]' dist-react/src/optimized/**/*.tsx | wc -l
echo "=== rem usage ===" && grep -roh '\[[0-9.]*rem\]' dist-react/src/optimized/**/*.tsx | wc -l
```

**硬性指标**：
| 指标 | 要求 | 失败处理 |
|------|------|----------|
| **容器尺寸** | 必须使用 rem | 将 px 转换为 rem（除以10） |
| **间距（gap/p/m）** | 必须使用 rem | 将 px 转换为 rem |
| **字号** | 必须使用 rem | 将 px 转换为 rem |
| **边框/阴影** | 可保持 px | - |

#### 4.9 🔴 视觉还原检查（对比设计稿 PNG）

```bash
# 检查是否有不必要的换行（宽度限制过小）
grep -rn 'w-\[4[0-9]px\].*text\|w-\[5[0-9]px\].*text' dist-react/src/optimized/**/*.tsx
# 检查短文本是否有 whitespace-nowrap
grep -rn 'text-\[1[0-2]' dist-react/src/optimized/**/*.tsx | head -20
```

**视觉检查清单**：
```
[ ] 对比设计稿 PNG 检查文本换行
[ ] 标签/badge 等短文本已添加 whitespace-nowrap
[ ] 无明显重复文案
[ ] 间距视觉协调（呼吸感）
```

#### 4.10 验证不通过时的处理

```
验证不通过 → 定位问题 → 修复代码 → 重新验证 → 直到全部通过
```

**验证不通过时禁止交付代码**

---

## 输出目录结构

```
dist-react/src/optimized/
├── Page.tsx                    # 入口组件（grid 三栏布局）
├── types.ts                    # 类型定义
├── mockData.ts                 # Mock 数据
└── components/
    ├── atoms/                  # 原子组件
    │   ├── Avatar.tsx
    │   ├── Badge.tsx
    │   ├── Icon.tsx
    │   ├── ProgressText.tsx
    │   └── TabItem.tsx
    └── composites/             # 复合组件
        ├── UserGreeting.tsx
        ├── DateWeather.tsx
        ├── ScheduleItem.tsx
        ├── ScheduleList.tsx
        ├── SubjectCard.tsx
        ├── QuickAccessItem.tsx
        ├── RecommendCard.tsx
        └── BottomTabBar.tsx
```

---

## 设计稿解读规则

### 截断内容 = 滚动区域
- 当设计稿中的内容被截断、只显示一半时，应理解为**可滚动区域**
- 不要将截断内容当作真正的半截元素处理
- 应添加 `overflow-auto` 或 `overflow-hidden` + scroll 交互

---

## 禁止行为清单

| 编号 | 禁止行为 | 正确做法 |
|------|----------|----------|
| **F0** | **大块元素使用 absolute（宽度 >200px）** | **使用 flex/grid + gap/margin** |
| **F0.1** | **面板/区块使用 absolute 定位** | **作为 flex/grid 子项** |
| **F0.2** | **使用 fixed 定位（组件场景）** | **使用 absolute + 容器 relative** |
| F1 | 用 absolute 实现并排布局 | 使用 flex-row + gap |
| F2 | 用 absolute 实现堆叠布局 | 使用 flex-col + gap |
| F3 | 用 absolute 实现网格布局 | 使用 grid + gap |
| F4 | 手动分行实现网格 | 使用 grid-cols-N 自动换行 |
| F5 | 给非白名单元素加 absolute | 只有 positioned[] 中的元素可以 |
| F6 | 用 left/top 像素值定位内容元素 | 使用 gap/padding/margin |
| F7 | 省略装饰层或用注释/placeholder 代替 | 完整迁移所有装饰层 |
| F8 | 创建蓝图未定义的组件 | 严格按 blueprint |
| F9 | 近似颜色/字号/间距值 | 使用原始值 |
| F10 | 导入路径错误 | atoms/composites 用 `../../types` |
| **F11** | **定位使用率超过 5%** | **重新审查，移除非必要定位** |
| **F12** | **内容元素（文本/列表/按钮）使用定位** | **使用文档流** |
| **F13** | **状态栏/导航栏使用 fixed** | **使用 absolute + 容器限制** |
| **F14** | **容器尺寸使用 px（非 rem）** | **转换为 rem（除以10）** |
| **F15** | **间距/字号使用 px** | **转换为 rem** |
| **F16** | **短文本换行（设计稿单行）** | **添加 whitespace-nowrap** |
| **F17** | **保留重复文案** | **删除重复，保留正确位置** |
| **F18** | **盲信 generated 代码** | **以设计稿 PNG 为准调整** |

---

## 完全自动化执行策略 🤖

### 核心理念：零人工介入

**执行模式**:
1. **一次性完成** - 从读取代码到生成报告，中间不暂停
2. **自动修复** - 发现问题立即修复，不询问用户
3. **结果导向** - 最终交付可直接使用的生产代码

### 自动化决策树

```
开始优化
  │
  ├─ Phase 1: 蓝图解析与资源清点
  │   ├─ 读取蓝图，构建白名单和策略映射
  │   └─ 清点原始代码资源（SVG/images/blur），生成清单
  │
  ├─ Phase 2: 由外向内实现
  │   ├─ Step 1: 创建目录结构
  │   ├─ Step 2: 实现 Page 布局框架（grid 三栏）
  │   ├─ Step 3: 实现 Composites（完整迁移装饰层）
  │   ├─ Step 4: 实现 Atoms
  │   ├─ Step 5: 回填检查装饰层
  │   └─ Step 6: 抽取 Mock 数据和类型
  │
  ├─ Phase 3: 布局转换
  │   └─ 按蓝图策略转换所有布局
  │
  └─ Phase 4: 自动化验证与修复
      ├─ 4.1 TypeScript 类型检查
      │   └─ 如有错误 → 自动修复 → 重新检查
      ├─ 4.2 布局合规检查
      │   └─ 如有违规 → 自动修复 → 重新检查
      ├─ 4.3 资源一致性检查（🔴 关键）
      │   └─ 如有缺失 → 找出缺失资源 → 补充 → 重新检查
      ├─ 4.4 代码质量检查
      │   └─ 如有问题 → 自动修复 → 重新检查
      └─ 全部通过 → 交付代码
```

---

## 执行检查清单

完成优化后，必须确认以下所有项目：

### 🔴 定位使用率检查（最高优先级）
```
[ ] 0. 定位使用率 < 5%（positioned / total < 5%）
[ ] 0.1 无大块定位元素（宽度 >200px 的元素不使用 absolute）
[ ] 0.2 无内容定位（文本/列表/按钮等不使用定位）
[ ] 0.3 main-panel、left-panel、right-panel 等主面板不使用 absolute
[ ] 0.4 🔴 无 fixed 定位（组件场景禁止 fixed，用 absolute 替代）
```

### 🔴 响应式单位检查
```
[ ] 1. 容器尺寸（w/h）使用 rem
[ ] 2. 间距（gap/p/m）使用 rem
[ ] 3. 字号使用 rem
[ ] 4. 边框/阴影可保持 px
[ ] 5. 根字号配置已添加（html { font-size: 10px }）
```

### 🔴 视觉审美检查（对比设计稿 PNG）
```
[ ] 6. 短文本（标签/badge）无不必要换行
[ ] 7. 短文本已添加 whitespace-nowrap
[ ] 8. 无重复文案
[ ] 9. 间距视觉协调（呼吸感）
[ ] 10. 文字层级清晰（主标题 > 副标题 > 正文）
```

### 布局合规检查
```
[ ] 11. PageContainer 使用 flex/grid 布局（不是 absolute 定位子面板）
[ ] 12. LeftPanel/CenterPanel/RightPanel 是 flex/grid 子项（无 absolute）
[ ] 13. SubjectCardGrid 使用 grid grid-cols-3（不是手动分行）
[ ] 14. QuickAccessBar 使用 flex-row（不是 absolute）
[ ] 15. 所有 composites 使用蓝图指定的 strategy
[ ] 16. 只有 positioned[] 中的元素使用定位
```

### 资源完整性检查
```
[ ] 17. SVG 资源清单完全一致（diff 为空）
[ ] 18. images 资源清单完全一致（diff 为空）
[ ] 19. 所有颜色/字号/间距使用原始值
```

### 代码质量检查
```
[ ] 20. TypeScript 类型检查通过
[ ] 21. 导入路径正确（atoms/composites 用 ../../types）
[ ] 22. Component_xxx 命名清零
```

---

## 示例：正确的 Page.tsx 结构

```tsx
// 🔴 注意：示例中使用 px 便于理解，实际输出应转换为 rem
// 转换规则：rem = px / 16（与 Tailwind CSS 一致，浏览器默认 16px）
// 例如：1000px → 62.5rem，600px → 37.5rem，16px → 1rem

export const Page: React.FC = () => {
  return (
    <div className="page-viewport w-[62.5rem] h-[37.5rem] overflow-hidden bg-white relative">
      {/* 背景层：装饰性，允许 absolute（<5% 面积） */}
      <div
        className="page-background absolute inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(...)',  // 完整保留原始值
        }}
      >
        {/* 模糊装饰元素：完整迁移 */}
        <div
          className="blur-decoration absolute left-[3.0625rem] top-[-8.875rem] w-[68.5rem] h-[25.9375rem]"
          style={{
            backgroundImage: "url('images/xxx.png')",
            filter: 'blur(20px)',  // blur 保持 px
          }}
        />
      </div>

      {/* 状态栏：absolute（组件场景禁止 fixed） */}
      <header className="status-bar absolute top-0 left-0 w-full h-[1.5rem] z-50 flex justify-between items-center px-[1.75rem]">
        {/* 🔴 状态栏内部使用 flex，不是 absolute */}
        <div className="time-display flex items-center gap-[0.25rem]">
          <span className="text-[0.875rem] whitespace-nowrap">9:41</span>
        </div>
        <div className="status-icons flex items-center gap-[0.5rem]">
          <SignalIcon />
          <WifiIcon />
          <BatteryIcon />
        </div>
      </header>

      {/* 🔴 主内容：flex 布局 + 边距控制（不是 absolute） */}
      <main className="page-content flex gap-[1.8125rem] h-full pt-[3rem] px-[1.75rem]">
        {/* 🔴 左侧主面板：flex 子项（不是 absolute） */}
        <div className="main-panel flex-1 flex">
          {/* 左栏：flex-column */}
          <aside className="left-panel w-[13.8125rem] flex flex-col gap-[1.25rem]">
            <UserGreeting />
            <DateWeather />
            <ScheduleList />
          </aside>

          {/* 中栏：flex-column */}
          <section className="center-panel flex-1 flex flex-col gap-[1.25rem] bg-white rounded-l-[1rem] ml-[1.75rem]">
            {/* 卡片网格：grid */}
            <div className="subject-grid grid grid-cols-3 gap-[1rem] p-[1.25rem]">
              {subjectCards.map(card => (
                <SubjectCard key={card.id} {...card} />
              ))}
            </div>
            {/* 快捷入口：flex-row */}
            <div className="quick-access flex flex-row justify-between px-[1.5rem]">
              {quickAccess.map(item => (
                <QuickAccessItem key={item.id} {...item} />
              ))}
            </div>
          </section>
        </div>

        {/* 🔴 右栏：flex 子项（不是 absolute） */}
        <aside className="right-panel relative w-[15rem] flex flex-col gap-[1rem]">
          <RecommendCard />
          {/* 吉祥物：absolute（在白名单中，purpose: decorative, <5% 面积） */}
          <div
            className="mascot-illustration absolute right-[1.0625rem] top-[1.375rem] w-[9.75rem] h-[9.75rem] pointer-events-none"
            style={{
              backgroundImage: "url('images/xxx.png')",
            }}
          />
        </aside>
      </main>

      {/* 底部导航：absolute（组件场景禁止 fixed） */}
      <BottomTabBar />
    </div>
  );
};
```

### 🔴 关键点说明

| 元素 | 正确做法 | 错误做法 |
|------|----------|----------|
| `main-panel` | `flex-1` 作为 flex 子项 | ❌ `absolute left-[1.75rem] top-[3rem]` |
| `right-panel` | `w-[15rem]` 作为 flex 子项 | ❌ `absolute left-[47.5rem] top-[0]` |
| `left-panel` | `w-[13.8125rem]` 固定宽度的 flex 子项 | ❌ `absolute` |
| 状态栏 | `absolute`（组件场景） | ❌ `fixed`（嵌入场景会跑偏） |
| 状态栏内部元素 | `flex justify-between` | ❌ 每个元素都 `absolute` |
| 短文本 | `whitespace-nowrap` | ❌ 允许换行 |
| 尺寸单位 | `rem`（响应式） | ❌ `px`（不响应式） |
| 装饰层 | `absolute`（白名单，<5% 面积） | ✅ 正确 |
| 吉祥物 | `absolute`（白名单，装饰性） | ✅ 正确 |
