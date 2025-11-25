# Story 1.2: 透明度和 z-index 类名实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.2 |
| **Story 名称** | 透明度和 z-index 类名实现 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story1.1 |

## 用户故事

作为前端开发者，我希望导出的 HTML 包含标准 Tailwind 透明度和 z-index 类名，这样我可以更方便地管理元素的层级和可见性。

## 功能描述

### 需要实现

1. **透明度转换**
   - CSS: `opacity: 0.5;` → Class: `opacity-[0.5]`
   - CSS: `opacity: 0.85;` → Class: `opacity-[0.85]`
   - CSS: `opacity: 1;` → Class: `opacity-[1]`

2. **z-index 转换**
   - CSS: `z-index: 1;` → Class: `z-[1]`
   - CSS: `z-index: 10;` → Class: `z-[10]`
   - CSS: `z-index: -1;` → Class: `z-[-1]`

## 验收标准

- [ ] 透明度正确转换为 `opacity-[...]` 类名
- [ ] 支持 0-1 范围的小数透明度值
- [ ] z-index 正确转换为 `z-[...]` 类名
- [ ] 支持正数、负数 z-index 值
- [ ] 单元测试覆盖边界值

## 技术实现

### 文件修改

- `src/utils/tailwind-mapper.ts`

### 关键代码

```typescript
// 透明度转换
if (k === 'opacity') {
  const num = parseFloat(v);
  if (!isNaN(num)) {
    classes.add(`opacity-[${num}]`);
    continue;
  }
}

// z-index 转换
if (k === 'z-index') {
  const num = parseInt(v, 10);
  if (!isNaN(num)) {
    classes.add(`z-[${num}]`);
    continue;
  }
}
```

## PRD 追溯

- PRD 章节：5.2.2 新增支持 - 透明度、z-index
- 验收标准：AC1 类名覆盖扩展
