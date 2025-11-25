# Story 3.3: 行内样式 rem 转换实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story3.3 |
| **Story 名称** | 行内样式 rem 转换实现 |
| **所属 Epic** | Epic3-rem 转换功能 |
| **优先级** | P1 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story3.1 |

## 用户故事

作为移动端开发者，我希望可选地将行内样式中的安全属性从 px 转换为 rem，同时保持定位、阴影等精度敏感属性不变。

## 功能描述

### 需要实现

`convertInlineStyleToRem()` 函数：

1. **转换的属性（安全属性）**
   - 尺寸：`width`、`height`、`min-width`、`max-width`、`min-height`、`max-height`
   - 间距：`padding`、`padding-*`、`margin`、`margin-*`、`gap`、`row-gap`、`column-gap`
   - 文本：`font-size`、`line-height`
   - 边框：`border-radius`、`border-*-radius`、`border-width`、`border-*-width`、`outline-offset`

2. **不转换的属性（精度敏感）**
   - 定位：`left`、`top`、`right`、`bottom`
   - 变换：`transform`
   - 滤镜：`filter`、`backdrop-filter`
   - 背景：`background-position`、`background-size`
   - 阴影：`box-shadow`、`text-shadow`

3. **特殊处理**
   - `letter-spacing`：只转换 px 单位，不转换 em 单位

## 验收标准

- [ ] 安全属性正确转换：`width:100px` → `width:6.25rem`
- [ ] 精度敏感属性保持不变：`left:123.456px` 不转换
- [ ] letter-spacing px 转换，em 不转换
- [ ] 精度保持 3 位小数
- [ ] 单元测试覆盖安全属性和不安全属性

## 技术实现

### 文件修改

- `src/utils/unit-converter.ts`

### 关键代码

```typescript
export function convertInlineStyleToRem(css: string, remBase: number): string {
  const safeProps = [
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'gap', 'row-gap', 'column-gap',
    'font-size', 'line-height',
    'border-radius',
    'border-top-left-radius', 'border-top-right-radius',
    'border-bottom-left-radius', 'border-bottom-right-radius',
    'border-width', 'border-top-width', 'border-right-width',
    'border-bottom-width', 'border-left-width',
    'outline-offset'
  ];

  const regex = new RegExp(`(${safeProps.join('|')})\\s*:\\s*(\\d+(?:\\.\\d+)?)px`, 'g');

  let result = css.replace(regex, (_, prop, pxStr) => {
    const px = parseFloat(pxStr);

    // ⚠️ 1px 边框保护：边框宽度 1px 保持原样，避免转换为 0.063rem 导致模糊/消失
    // 原因：移动端 DPR 计算时，0.063rem 可能被渲染为 <1px 的亚像素，视觉上模糊或消失
    if (prop.includes('border') && prop.includes('width') && Math.abs(px - 1) < 0.01) {
      return `${prop}:1px`;
    }

    const rem = px / remBase;
    return `${prop}:${rem.toFixed(3)}rem`;
  });

  // letter-spacing 特殊处理
  result = result.replace(/letter-spacing\s*:\s*(\d+(?:\.\d+)?)px/g, (_, px) => {
    const rem = parseFloat(px) / remBase;
    return `letter-spacing:${rem.toFixed(3)}rem`;
  });

  return result;
}
```

### 1px 边框保护说明

| 场景 | 问题 | 解决方案 |
|------|------|---------|
| `border-width: 1px` → `0.063rem` | 移动端 DPR 计算后可能 <1px，导致边框模糊或消失 | 保持 `1px` 不转换 |
| `border-width: 2px` → `0.125rem` | 转换后 ≥1px，渲染正常 | 正常转换 |

### 测试用例

| 输入 | 期望输出 |
|------|---------|
| `border-width:1px` | `border-width:1px`（保持不变）|
| `border-width:2px` | `border-width:0.125rem` |
| `border-top-width:1px` | `border-top-width:1px`（保持不变）|
| `width:100px` | `width:6.25rem` |

## PRD 追溯

- PRD 章节：5.3.1 行内样式转换（可选）
- 验收标准：AC3 rem 转换 - convertInline
