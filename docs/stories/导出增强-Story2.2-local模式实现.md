# Story 2.2: local 模式实现（默认）

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story2.2 |
| **Story 名称** | local 模式实现（默认） |
| **所属 Epic** | Epic2-导出模式支持 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story2.1 |

## 用户故事

作为前端开发者，我希望使用默认的 local 模式导出，生成 Tailwind-like 类名和完整的本地 utility CSS，实现零依赖、离线可用。

## 功能描述

### 需要实现

1. **local 模式行为**
   - 生成 Tailwind-like 类名
   - 生成完整本地 utility CSS
   - 零依赖、离线可用

2. **输出文件**
   - `index.html`：包含类名和行内样式
   - `styles.css`：包含所有 utility 类的 CSS

3. **确保现有逻辑兼容**
   - local 模式应与当前默认行为一致
   - 配置未指定时默认使用 local 模式

## 验收标准

- [ ] local 模式生成完整的 utility CSS
- [ ] 输出的 HTML 和 CSS 在离线环境下正常渲染
- [ ] 配置为空或未指定时默认使用 local 模式
- [ ] 与现有导出行为向后兼容

## 技术实现

### 文件修改

- `src/index.ts`（writeOutputPackage 函数）

### 关键逻辑

```typescript
// 默认 local 模式
if (!config || config.styling.mode === 'local') {
  // 使用现有逻辑，生成完整 utility CSS
  finalCssText = cssText;
}
```

## PRD 追溯

- PRD 章节：5.1.1 local 模式（默认）
