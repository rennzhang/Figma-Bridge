# Story 2.4: tailwind-ready 模式实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story2.4 |
| **Story 名称** | tailwind-ready 模式实现 |
| **所属 Epic** | Epic2-导出模式支持 |
| **优先级** | P1 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story2.1 |

## 用户故事

作为前端开发者，我希望使用 tailwind-ready 模式只生成类名，不生成任何 CSS，这样我可以在自己的项目中集成 Tailwind 并配置 safelist。

## 功能描述

### 需要实现

1. **tailwind-ready 模式行为**
   - 只生成 Tailwind-like 类名
   - 不生成任何 CSS（finalCssText = ''）
   - 用户自己集成 Tailwind

2. **输出文件**
   - `index.html`：只包含类名和行内样式
   - `tailwind.config.js`（可选）：包含所有用到的任意值类的 safelist

3. **safelist 生成（可选功能）**
   - 收集所有使用的任意值类
   - 生成 safelist 配置

## 验收标准

- [ ] tailwind-ready 模式不生成任何 CSS 文件（或 CSS 文件为空）
- [ ] HTML 只包含类名和必要的行内样式
- [ ] 可选生成 tailwind.config.js 的 safelist

## 技术实现

### 文件修改

- `src/index.ts`（writeOutputPackage 函数）

### 关键代码

```typescript
if (config.styling.mode === 'tailwind-ready') {
  // 不生成任何 CSS
  finalCssText = '';

  // 可选：生成 safelist
  // const safelist = collectUsedClasses(bodyHtml);
  // writeFile('tailwind.config.js', generateSafelistConfig(safelist));
}
```

## PRD 追溯

- PRD 章节：5.1.3 tailwind-ready 模式
