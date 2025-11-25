# Story 3.2: 类名 rem 转换实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story3.2 |
| **Story 名称** | 类名 rem 转换实现 |
| **所属 Epic** | Epic3-rem 转换功能 |
| **优先级** | P1 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story3.1 |

## 用户故事

作为移动端开发者，我希望类名中的 px 值自动转换为 rem，这样可以更好地适配不同屏幕尺寸。

## 功能描述

### 需要实现

`convertClassNameToRem()` 函数：

1. **转换规则**
   - `w-[100px]` → `w-[6.25rem]`
   - `gap-[16px]` → `gap-[1rem]`
   - `text-[14px]` → `text-[0.875rem]`
   - 精度：保留 3 位小数

2. **正则匹配**
   - 匹配模式：`\[(\d+(?:\.\d+)?)px\]`
   - 替换为：`[{remValue}rem]`

3. **计算公式**
   - `remValue = pxValue / remBase`
   - 默认 remBase = 16

## 验收标准

- [ ] 整数 px 值正确转换：`w-[100px]` → `w-[6.25rem]`
- [ ] 小数 px 值正确转换：`gap-[16.5px]` → `gap-[1.031rem]`
- [ ] 精度保持 3 位小数
- [ ] 非 px 值不受影响：`w-full`、`gap-4` 保持不变
- [ ] 单元测试覆盖各种类名格式

## 技术实现

### 文件修改

- `src/utils/unit-converter.ts`

### 关键代码

```typescript
export function convertClassNameToRem(className: string, remBase: number): string {
  return className.replace(/\[(\d+(?:\.\d+)?)px\]/g, (_, px) => {
    const rem = parseFloat(px) / remBase;
    return `[${rem.toFixed(3)}rem]`;
  });
}
```

### 示例

| 输入 | remBase | 输出 |
|------|---------|------|
| `w-[100px]` | 16 | `w-[6.250rem]` |
| `gap-[16px]` | 16 | `gap-[1.000rem]` |
| `text-[14px]` | 16 | `text-[0.875rem]` |
| `p-[8px]` | 16 | `p-[0.500rem]` |

## PRD 追溯

- PRD 章节：5.3.1 类名转换
- 验收标准：AC3 rem 转换
