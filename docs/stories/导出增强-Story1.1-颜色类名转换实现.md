# Story 1.1: 颜色类名转换实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.1 |
| **Story 名称** | 颜色类名转换实现 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P0 |
| **预计工作量** | 1 天 |
| **依赖** | 无 |

## 用户故事

作为前端开发者，我希望导出的 HTML 包含标准 Tailwind 颜色类名（text-[#xxx]、bg-[#xxx]、border-[#xxx]），这样我可以直接用工具转换为 React 组件，而不是手动处理大量行内颜色样式。

## 功能描述

### 需要实现

1. **颜色归一化函数** `normalizeColor()`
   - `rgb(255,255,255)` → `rgba(255,255,255,1)`
   - `#fff` → `#ffffff`
   - `#FFF` → `#ffffff`（大小写统一）

2. **文本颜色转换**
   - CSS: `color: #333;` → Class: `text-[#333333]`
   - CSS: `color: rgba(0,0,0,0.8);` → Class: `text-[rgba(0,0,0,0.8)]`

3. **背景颜色转换**（仅纯色）
   - CSS: `background: #fff;` → Class: `bg-[#ffffff]`
   - CSS: `background-color: rgba(255,255,255,0.9);` → Class: `bg-[rgba(255,255,255,0.9)]`
   - 渐变背景保留行内样式，不转换

4. **边框颜色转换**
   - CSS: `border-color: #ccc;` → Class: `border-[#cccccc]`

### 不需要实现

- 渐变背景转换（保留行内）
- 图片背景转换（保留行内）

## 验收标准

- [ ] `normalizeColor()` 函数正确归一化 rgb/rgba、#短/#长 格式
- [ ] 文本颜色 `color` 正确转换为 `text-[...]` 类名
- [ ] 纯色背景正确转换为 `bg-[...]` 类名
- [ ] 渐变背景保留行内样式，不生成类名
- [ ] 边框颜色正确转换为 `border-[...]` 类名
- [ ] 单元测试覆盖所有颜色格式

## 技术实现

### 文件修改

- `src/utils/tailwind-mapper.ts`

### 关键代码

```typescript
// 颜色归一化函数
function normalizeColor(color: string): string {
  // rgb → rgba
  if (/^rgb\(([^)]+)\)$/.test(color)) {
    return color.replace(/^rgb\(([^)]+)\)$/, 'rgba($1,1)');
  }
  // #fff → #ffffff
  if (/^#[0-9a-fA-F]{3}$/.test(color)) {
    const [r, g, b] = color.slice(1).split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return color.toLowerCase();
}
```

## PRD 追溯

- PRD 章节：5.2.2 新增支持（aggressive 模式）- 颜色（任意值）
- 验收标准：AC1 类名覆盖扩展
