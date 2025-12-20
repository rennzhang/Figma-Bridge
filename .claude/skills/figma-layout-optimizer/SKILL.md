---
name: figma-layout-optimizer-v0.3
description: 将机器生成的混乱的 react 组件转换为完全可在实际项目中使用的生产级别组件（v0.3：目录由 analyzer 创建）
---

## 核心目标

**将 `output/react-code/src/generated` 中的机器生成代码 → 生产级高可用组件**

生产级组件 = **语义化结构** + **最小化 Props** + **视觉一致性**

---

## 🔴 前置依赖（必须）

**必须先执行 `figma-component-analyzer-v0.3` skill 生成蓝图文件和目录结构**

| 依赖文件 | 路径 |
|---------|------|
| 组件蓝图 | `output/react-code/src/optimized/component-blueprint.json` |

**🆕 v0.3 变更**：
- 蓝图文件路径从 `src/component-blueprint.json` 迁移到 `src/optimized/component-blueprint.json`
- 目录结构由 `figma-component-analyzer-v0.3` 预先创建，本 skill 无需创建

### 蓝图强制约束

1. **组件命名**：必须使用蓝图中定义的 `name`
2. **布局策略**：必须使用蓝图中指定的 `strategy`（flex-row/flex-column/grid）
3. **组件层级**：严格遵循蓝图的 atoms/layouts/composites 分类
4. **定位元素**：蓝图中 `positioned` 数组定义的元素保留 absolute/fixed/sticky

**禁止行为**：
- ❌ 擅自新增蓝图未定义的组件
- ❌ 修改蓝图指定的布局策略
- ❌ 合并蓝图中独立定义的组件

---

## 生产级组件三支柱

### 支柱一：语义化结构

#### 1.1 布局转换三原则

**原则 1：层级原则** - 装饰层可保留 absolute，以下规则仅适用于纯装饰而非功能类组件，如按钮、输入框等等
- **z-index ≤ 10** 且无交互（按钮/输入框）→ 可能是装饰层 → 可保留 `absolute`
- **z-index > 10** 且有内容/交互 → 必须转换为 `flex` / `grid`
- 装饰层识别：`filter: blur(>20px)` 或 `opacity < 0.6` 或纯视觉元素

**原则 2：资源原则** - 装饰性资源保留定位
- **纯装饰性图片/SVG**（背景 blur、渐变叠加、透明度 < 0.6）→ 保留 `absolute`
- **内容性图片/SVG**（产品图、头像、图标按钮）→ 父容器转 `flex` / `grid`

**原则 3：流式布局（响应式布局）& 公共组件理解** 
- 单位转换：将 px 单位转换为 rem， 1rem=16px
- 默认设计稿1000*600，如组件实际宽高1000、600，应该使用 w-screen h-screen
- 布局相似度较高的组件，应封装 layout 组件进行复用。保证内容动态但位置统一

### 支柱二：最小化 Props


#### 2.1 Props 设计原则

**静态内容 = 完整内联到代码**
- 装饰层（背景、渐变、blur 效果）→ 完整保留所有层级
- 固定文案（当前需求范围内不会变化）
- UI图标（多层SVG组合）→ **禁止省略，必须完整迁移所有层级**

**动态内容 = Props**
- 业务数据（标题、数量、状态）
- 回调函数（onClick、onChange）
- 可变文案（多处且内容不同）

**关键**: "内置"指完整写入代码，而非省略或用注释代替！

#### 2.2 类型设计原则

1. **业务数据类型**：反映领域模型（`SubjectCardData`）
2. **组件 Props 类型**：最小化、明确化，避免 `any`
3. **枚举类型**：穷举业务状态（`SubjectType = '语文' | '数学' | ...`）
4. **Mock 数据**：与组件解耦，独立文件管理

---

### 支柱三：视觉一致性

#### 3.1 像素级还原

**所有视觉属性必须使用原始值**：
- 所有颜色必须使用原始值
- 所有字号必须使用原始值
- 所有 gap、padding、margin 等间距必须使用原始值
- 所有圆角、阴影、滤镜：必须完整保留


#### 3.2 装饰层完整保留

**必须逐层迁移**：
- 所有 `backgroundImage: url(...)`
- 所有 `filter: blur(...)` 特效
- 所有 `src="svgs/xxx.svg"` → **每个文件名都要迁移**
- 所有多层SVG组合（3-4层嵌套）→ **保留所有层级和定位**

**禁止**: 省略、简化、用注释代替

#### 3.3 资源定位不变

**装饰性资源必须保留 absolute 定位**：
- `src="svgs/xxx.svg"` 的装饰元素
- `backgroundImage: url(...)` 的背景元素
- `filter: blur()` 的模糊层

**内容性资源可调整布局**：
- 产品图、头像等业务图片（父容器转 flex/grid）

**资源数量一致性（硬性指标）**：
- 提取原始代码所有`src="svgs/xxx.svg"`文件名 → 生成清单A
- 提取优化代码所有`src="svgs/xxx.svg"`文件名 → 生成清单B
- **A 和 B 必须完全一致**，任何缺失都是严重错误

---

## 工作流程

### Phase 1: 加载蓝图与代码

**输入**：`output/react-code/src/optimized/component-blueprint.json` + `output/react-code/src/generated`

**输出**：验证后的执行计划

1. **读取蓝图文件** `component-blueprint.json`
2. **验证蓝图完整性**：确保 atoms/layouts/composites/positioned 都有定义
3. **读取 generated 代码**：获取原始实现细节（颜色、间距、装饰层）
4. **交叉校验**：蓝图定义的组件在 generated 中都能找到对应实现
5. **标记装饰层**：根据蓝图 `positioned` 数组确定哪些保留 absolute

### Phase 2: 基于蓝图的组件划分

**输入**：蓝图定义

**输出**：组件树结构 + Props 接口设计

1. **严格按蓝图 `atoms` 创建原子组件**（命名、数量必须一致）
2. **严格按蓝图 `layouts` 创建布局组件**（使用指定的 strategy）
3. **严格按蓝图 `composites` 创建复合组件**（遵循 children 依赖关系）
4. **处理 `positioned` 元素**：按蓝图指定的 position 类型和 parent 归属
5. **设计 Props 接口**（静态内置 vs 动态外露）
6. **设计类型定义**（业务数据、枚举、组件 Props）

⚠️ **强制规则**：组件数量必须 ≥ 蓝图定义数量，不得擅自合并

### Phase 3: 由外向内实现

**输出**：代码实现

1. **先实现 Page 布局框架**（grid/flex 顶层结构）
2. **再实现 Composites**（业务组件）
3. **然后实现 Atoms**（原子组件）
4. **最后回填装饰层**（保留 absolute 定位）
5. 抽取 Mock 数据到独立文件

### Phase 4: 自动化验证与修复 🤖

**目标**: 完全自动化,无需人工介入

**输出**：验证报告（optimization-report.json）+ 自动修复的代码

#### 4.1 构建检查 (自动执行)
```bash
cd output/react-code && pnpm tsc --noEmit
```
- ✓ TypeScript 类型检查通过
- ✗ 如有错误 → 自动修复类型问题 → 重新检查

#### 4.2 布局合规检查 (自动统计)
```bash
# 统计absolute数量
grep -r "absolute" src/generated/*.tsx | wc -l
grep -r "absolute" src/optimized/*.tsx | wc -l
```
- ✓ absolute 减少 **> 60%**
- ✓ 主区块（占比 > 20%）无 absolute
- ✓ 所有 absolute 元素符合"三原则"

#### 4.3 代码质量检查 (自动验证)
```bash
# 检查Component_xxx命名
grep -r "Component_" src/optimized --include="*.tsx"
# 检查单文件行数
find src/optimized -name "*.tsx" -exec wc -l {} \;
```
- ✓ `Component_xxx` 清零
- ✓ 单组件 < 200 行 (装饰层密集的组件可放宽到400行)
- ✓ Props 最小化（静态内容内置）

#### 4.4 视觉一致性检查 (自动对比)
```bash
# 提取SVG文件清单
grep -roh 'src="svgs/[^"]*"' src/generated/*.tsx | sort | uniq > /tmp/original_svgs.txt
grep -roh 'src="svgs/[^"]*"' src/optimized/*.tsx | sort | uniq > /tmp/optimized_svgs.txt
diff /tmp/original_svgs.txt /tmp/optimized_svgs.txt
```
- ✓ 所有SVG文件名完全一致（diff输出为空）
- ✓ backgroundImage/blur数量一致
- ✓ 视觉属性使用原始值（颜色/字号/间距）


---

## 输出目录

```
output/react-code/src/optimized/
├── Page.tsx                    # 入口组件（≤ 50 行）
├── types.ts                    # 类型定义
├── mockData.ts                 # Mock 数据
├── optimization-report.json    # 优化报告
└── components/
    ├── atoms/                  # 原子组件（按钮、图标、徽章）
    └── composites/             # 复合组件（卡片、面板、列表项）
```

---

## 设计稿解读规则

### 截断内容 = 滚动区域
- 当设计稿中的文字内容被截断、只显示一半时，必须理解为**可滚动区域**
- 不要将截断内容当作真正的半截元素处理
- 应添加 `overflow-auto` 或 `overflow-hidden` + scroll 交互

---


## 完全自动化执行策略 🤖

### 核心理念：零人工介入

**执行模式**:
1. **一次性完成** - 从读取代码到生成报告,中间不暂停
2. **自动修复** - 发现问题立即修复,不询问用户
3. **结果导向** - 最终交付可直接使用的生产代码

### 自动化决策树

```
开始优化
  │
  ├─ Phase 1: 分析
  │   └─ 自动识别布局模式 (无需确认)
  │
  ├─ Phase 2: 设计
  │   ├─ 自动划分组件边界
  │   ├─ 检测不可拆分原子 (有absolute子元素?)
  │   └─ 如是 → 标记为完整组件,不拆分props
  │
  ├─ Phase 3: 实现
  │   ├─ 自动生成所有组件代码
  │   └─ 保留所有装饰层 (不简化)
  │
  └─ Phase 4: 验证与修复
      ├─ 执行 `pnpm tsc --noEmit`
      ├─ 如有类型错误 → 自动修复 → 重新检查
      ├─ 统计absolute数量
      ├─ 统计装饰层数量
      ├─ 检查定位迁移问题
      ├─ 如发现错位 → 自动回滚为完整组件
      └─ 生成optimization-report.json
```
