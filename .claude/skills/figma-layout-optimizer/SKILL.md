---
name: figma-layout-optimizer
description: 将 Figma/设计工具导出的绝对定位布局转换为 Flex/Grid 响应式布局，提升代码可维护性和响应式能力。
---

## 适用场景

- Figma 导出的 HTML/React 代码
- 任何设计工具导出的、大量使用 `position: absolute` 的代码
- 需要将固定布局改为响应式布局的场景

## 核心原则

1. **视觉还原优先**：布局改变不能影响视觉效果
2. **渐进式重构**：逐个组件改造，每改一个验证一个
3. **最小化绝对定位**：仅装饰性元素保留 absolute

## 快速开始

```bash
# 1. 先提取布局骨架（减少 LLM 上下文，提高准确率）
cd packages/layout-skeleton-extractor
npx tsx src/test.ts

# 2. 查看生成的骨架文件
cat ../../output/layout-skeleton.yaml

# 3. 使用 skill 进行布局转换
# 在 Claude Code 中输入：
skill figma-layout-optimizer
```

## 执行流程

### Phase 0: 骨架提取（新增）

**为什么需要这一步？** Figma 导出的 HTML 通常有 50-100KB，直接作为 LLM 上下文会：
- 占用大量 token
- 降低识别准确率
- 容易遗漏布局关系

**使用 layout-skeleton-extractor：**
```bash
cd packages/layout-skeleton-extractor && npx tsx src/test.ts
```

**输出文件：**
- `output/layout-skeleton.yaml` - 骨架结构（压缩率约 66%）
- `output/layout-skeleton.md` - 带统计信息的报告

骨架提取会自动识别：
- 语义化组件名（button、title、container 等）
- 布局意图（水平/垂直/网格/层叠）
- 装饰性元素（背景、模糊、阴影）
- 文本内容预览

### Phase 1: 分析

1. 用户提供目标目录或文件
2. **参考骨架文件理解整体布局结构**
3. 扫描所有组件，统计 `absolute`/`relative` 使用情况
4. 输出分析报告，列出需要重构的组件

### Phase 2: 规划

1. 按组件依赖关系排序（根组件 → 子组件）
2. 为每个组件制定转换策略
3. 使用 TodoWrite 创建任务清单

### Phase 3: 重构

对每个组件执行：

1. **识别布局模式**
   - 水平排列 → `flex` + `gap`
   - 垂直排列 → `flex flex-col` + `gap`
   - 两端分布 → `flex justify-between`
   - 网格排列 → `grid grid-cols-N`
   - 层叠效果 → 保留 `absolute`（装饰性）

2. **转换代码**
   - 移除不必要的 `relative`/`absolute`
   - 用 `flex`/`grid` 替代位置计算
   - 用 `gap` 替代 margin/padding 间距
   - 固定尺寸改为 `flex-1`/`h-full`（可选）

3. **保留必要的绝对定位**
   - 背景装饰层
   - 图标多层叠加
   - 气泡箭头/角标
   - 浮动元素

### Phase 4: 验证

每个组件重构后：
1. 启动预览服务
2. 截图对比验证视觉效果
3. 检查控制台错误
4. 问题修复后继续下一个

## 转换规则速查

| 原始模式 | 目标模式 |
|---------|---------|
| `absolute left-X top-Y` + `absolute left-X2 top-Y` | `flex gap-[Xpx]` |
| `absolute left-0` + `absolute right-0` | `flex justify-between` |
| `absolute left-1/2 -translate-x-1/2` | `flex justify-center` |
| `absolute top-1/2 -translate-y-1/2` | `flex items-center` |
| `absolute bottom-0` | `mt-auto`（flex-col 容器内） |
| 多个等宽元素 absolute 排列 | `grid grid-cols-N gap-X` |

## 保留 absolute 的判断标准

以下情况保留绝对定位：
- 纯装饰性背景元素
- 图标由多个 SVG 层叠加组成
- 气泡/tooltip 的箭头指示器
- 徽章/角标/通知红点
- 需要脱离文档流的浮动元素

## 常见问题

| 问题 | 解决方案 |
|-----|---------|
| 元素消失/高度塌陷 | 父容器添加 `h-full` 或 `min-h-[Xpx]` |
| 间距不对 | 调整 `gap` 值，注意原始 padding/margin |
| 层叠顺序错误 | 恢复必要的 `z-index` |
| 内容溢出 | 检查 `overflow-hidden` 位置是否正确 |

## 输出要求

重构完成后输出汇总：
- 每个组件的 absolute 数量变化
- 采用的主要布局方式
- 保留 absolute 的原因说明
