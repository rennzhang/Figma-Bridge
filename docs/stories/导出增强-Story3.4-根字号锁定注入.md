# Story 3.4: 根字号锁定注入

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story3.4 |
| **Story 名称** | 根字号锁定注入 |
| **所属 Epic** | Epic3-rem 转换功能 |
| **优先级** | P1 |
| **预计工作量** | 0.25 天 |
| **依赖** | Story3.1 |

## 用户故事

作为移动端开发者，我希望使用 rem 模式时自动锁定根字号为 16px，确保 rem 值准确渲染。

## 功能描述

### 需要实现

当 `units.default = 'rem'` 时，在 `<style>` 中自动注入：

```css
html { font-size: 16px; }
```

### 注入位置

- 在 styles.css 的最开头
- 或在 `<style>` 标签内的最开头

### 配置联动

- `remBase` 配置值决定注入的字号
- 默认 16px，可配置为其他值

## 验收标准

- [ ] rem 模式下自动注入根字号样式
- [ ] 注入的字号与 remBase 配置一致
- [ ] px 模式下不注入根字号样式
- [ ] 样式在 CSS 文件最开头

## 技术实现

### 文件修改

- `src/index.ts` 或 `src/pipeline/html.ts`

### 关键代码

```typescript
function generateRootFontSize(config: ExportConfig): string {
  if (config.units.default === 'rem') {
    return `html{font-size:${config.units.remBase}px;}`;
  }
  return '';
}

// 在生成 CSS 时
let finalCssText = cssText;
if (config.units.default === 'rem') {
  finalCssText = `html{font-size:${config.units.remBase}px;}\n${cssText}`;
}
```

## PRD 追溯

- PRD 章节：5.3.3 根字号锁定
- 验收标准：AC3 rem 转换 - `<style>` 包含 `html{font-size:16px;}`
