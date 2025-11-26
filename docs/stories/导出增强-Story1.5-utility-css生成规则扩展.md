# Story 1.5: utility-css 生成规则扩展

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.5 |
| **Story 名称** | utility-css 生成规则扩展 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story1.1、Story1.2、Story1.3 |

## 用户故事

作为前端开发者，我希望 local 模式下生成的 utility CSS 包含所有新增类名的样式定义，确保样式正确渲染。

## 功能描述

### 需要实现

在 `buildUtilityCssSelective()` 函数中新增以下 CSS 生成规则：

1. **文本颜色**
   - Class: `text-[#333333]` → CSS: `.text-\[\#333333\]{color:#333333;}`

2. **背景颜色**
   - Class: `bg-[#ffffff]` → CSS: `.bg-\[\#ffffff\]{background-color:#ffffff;}`

3. **边框颜色**
   - Class: `border-[#cccccc]` → CSS: `.border-\[\#cccccc\]{border-color:#cccccc;}`

4. **透明度**
   - Class: `opacity-[0.5]` → CSS: `.opacity-\[0\.5\]{opacity:0.5;}`

5. **z-index**
   - Class: `z-[10]` → CSS: `.z-\[10\]{z-index:10;}`

6. **边框宽度**
   - Class: `border-[1px]` → CSS: `.border-\[1px\]{border-width:1px;}`

7. **阴影**
   - Class: `shadow-[0_2px_4px_rgba(0,0,0,0.1)]`
   - CSS: `.shadow-\[0_2px_4px_rgba\(0\,0\,0\,0\.1\)\]{box-shadow:0 2px 4px rgba(0,0,0,0.1);}`
   - 下划线还原为空格

## 验收标准

- [ ] 所有新增类名正确生成对应 CSS 规则
- [ ] CSS 选择器正确转义特殊字符（`[]`、`.`、`#`、`()`）
- [ ] 阴影类名中的下划线正确还原为空格
- [ ] 生成的 CSS 在浏览器中正确渲染
- [ ] 单元测试覆盖所有新增规则

## 技术实现

### 文件修改

- `src/utils/utility-css.ts`

### 关键代码

```typescript
export function buildUtilityCssSelective(classes: Iterable<string>, scope?: string): string {
  // 现有逻辑...

  for (const c of set) {
    // 文本颜色
    const mTextColor = c.match(/^text-\[(#[0-9a-fA-F]{6}|rgba\([^\]]+\))\]$/);
    if (mTextColor) {
      push(`${pre}.${escClassForSelector(c)}{color:${mTextColor[1]};}`);
      continue;
    }

    // 背景颜色
    const mBgColor = c.match(/^bg-\[(#[0-9a-fA-F]{6}|rgba\([^\]]+\))\]$/);
    if (mBgColor) {
      push(`${pre}.${escClassForSelector(c)}{background-color:${mBgColor[1]};}`);
      continue;
    }

    // 透明度
    const mOpacity = c.match(/^opacity-\[(0?\.\d+|\d+)\]$/);
    if (mOpacity) {
      push(`${pre}.${escClassForSelector(c)}{opacity:${mOpacity[1]};}`);
      continue;
    }

    // z-index
    const mZIndex = c.match(/^z-\[(-?\d+)\]$/);
    if (mZIndex) {
      push(`${pre}.${escClassForSelector(c)}{z-index:${mZIndex[1]};}`);
      continue;
    }

    // 边框宽度
    const mBorderWidth = c.match(/^border-\[(\d+(?:\.\d+)?)px\]$/);
    if (mBorderWidth) {
      push(`${pre}.${escClassForSelector(c)}{border-width:${mBorderWidth[1]}px;}`);
      continue;

- 额外支持 `leading-[125%]` 这类基于百分比的行高类，生成 `line-height:125%;`，用于覆盖 Figma 导出中常见的 `line-height:125%` 样式。

    }

    // 阴影（下划线还原为空格）
    const mShadow = c.match(/^shadow-\[(.+)\]$/);
    if (mShadow) {
      const shadowValue = mShadow[1].replace(/_/g, ' ');
      push(`${pre}.${escClassForSelector(c)}{box-shadow:${shadowValue};}`);
- `border-solid`：生成 `border-style:solid;`，与 `border-[Npx]` / `border-[color]` 组合，用于承接 `border:<px> solid <color>` 简写拆解。

      continue;
    }
  }
}
```

## PRD 追溯

- PRD 章节：6.1.2 utility-css.ts 扩展
- 验收标准：AC1 类名覆盖扩展
