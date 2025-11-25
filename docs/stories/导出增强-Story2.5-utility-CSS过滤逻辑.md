# Story 2.5: utility CSS 过滤逻辑

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story2.5 |
| **Story 名称** | utility CSS 过滤逻辑 |
| **所属 Epic** | Epic2-导出模式支持 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | 无 |

## 用户故事

作为前端开发者，我希望 tailwind-cdn 模式下的 styles.css 极小，只包含基础样式和 Tailwind 无法表达的兜底样式。

## 功能描述

### 需要实现

`filterUtilityClasses()` 函数：

1. **保留的样式**
   - 基础样式：`.figma-export`、`.svg-container`、`html`、`body`
   - 兜底样式：transform matrix、clip-path、复杂 filter 等

2. **移除的样式（utility 类）**
   - 布局：`flex`、`inline-flex`、`items-*`、`justify-*`、`gap-*`
   - 间距：`p-*`、`px-*`、`py-*`、`m-*`、`mx-*`、`my-*`
   - 尺寸：`w-*`、`h-*`
   - 文本：`text-*`、`leading-*`、`tracking-*`、`font-*`
   - 圆角：`rounded-*`
   - 颜色：`bg-*`、`border-*`、`opacity-*`
   - 其他：`z-*`、`shadow-*`、`overflow-*`、`box-*`、`whitespace-*`

3. **scope 处理**
   - 支持带 scope 的选择器：`.figma-export .flex{...}`
   - 支持无 scope 的选择器：`.flex{...}`

## 验收标准

- [ ] 基础样式（.figma-export、.svg-container）被保留
- [ ] 所有 utility 类被正确移除
- [ ] 支持带 scope 和不带 scope 的选择器
- [ ] 过滤后的 CSS 大小 <5KB（典型场景）
- [ ] 单元测试覆盖各种 utility 类前缀

## 技术实现

### 文件修改

- `src/index.ts` 或新建 `src/utils/css-filter.ts`

### 关键代码

```typescript
function filterUtilityClasses(cssText: string, scope?: string): string {
  const lines = cssText.split('\n');

  const utilityPrefixes = [
    'flex', 'inline-flex', 'items-', 'justify-', 'gap-',
    'p-', 'px-', 'py-', 'pt-', 'pr-', 'pb-', 'pl-',
    'm-', 'mx-', 'my-', 'mt-', 'mr-', 'mb-', 'ml-',
    'w-', 'h-',
    'text-', 'leading-', 'tracking-', 'font-',
    'rounded-',
    'bg-', 'border-', 'opacity-', 'z-', 'shadow-',
    'overflow-', 'box-', 'whitespace-'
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

    // 移除 utility 类
    const prefix = scope ? `${scope} .` : '.';
    for (const util of utilityPrefixes) {
      if (trimmed.startsWith(`${prefix}${util}`) && trimmed.includes('{')) {
        return false;
      }
    }

    return true;
  });

  return kept.join('\n');
}
```

## PRD 追溯

- PRD 章节：6.1.4 index.ts 改动 - filterUtilityClasses
- PRD 章节：FR1 Tailwind CDN 注入 - styles.css 只包含基础和兜底样式
