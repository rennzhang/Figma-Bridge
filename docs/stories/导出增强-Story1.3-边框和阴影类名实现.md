# Story 1.3: 边框和阴影类名实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.3 |
| **Story 名称** | 边框和阴影类名实现 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P0 |
| **预计工作量** | 1 天 |
| **依赖** | Story1.1 |

## 用户故事

作为前端开发者，我希望导出的 HTML 包含标准 Tailwind 边框宽度和简单阴影类名，减少行内样式的使用。

## 功能描述

### 需要实现

1. **边框宽度转换**
   - CSS: `border-width: 1px;` → Class: `border-[1px]`
   - CSS: `border-width: 2px;` → Class: `border-[2px]`
   - CSS: `border-top-width: 2px;` → Class: `border-t-[2px]`
   - 支持小数值：`border-width: 0.5px;` → Class: `border-[0.5px]`

2. **简单外阴影转换**
   - 判断条件：单个阴影 && 非内阴影
   - CSS: `box-shadow: 0 2px 4px rgba(0,0,0,0.1);`
   - Class: `shadow-[0_2px_4px_rgba(0,0,0,0.1)]`
   - 空格替换为下划线

### 不需要实现（保留行内）

- 多重阴影：`box-shadow: 0 2px 4px rgba(0,0,0,0.1), 0 4px 8px rgba(0,0,0,0.05);`
- 内阴影：`box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);`
- 文本阴影：`text-shadow`（Tailwind 不支持任意值）

## 验收标准

- [ ] 边框宽度正确转换为 `border-[...]` 类名
- [ ] 支持各方向边框：`border-t-`、`border-r-`、`border-b-`、`border-l-`
- [ ] 简单外阴影正确转换为 `shadow-[...]` 类名
- [ ] 空格正确替换为下划线
- [ ] 多重阴影保留行内样式
- [ ] 内阴影保留行内样式
- [ ] 单元测试覆盖各种阴影场景

## 技术实现

### 文件修改

- `src/utils/tailwind-mapper.ts`

### 关键代码

```typescript
// 边框宽度
if (k === 'border-width') {
  const n = parsePx(v);
  if (n !== null) {
    classes.add(`border-[${n}px]`);
    continue;
  }
}

// box-shadow：只转换简单外阴影
// ⚠️ 重要：不能使用 split(',') 判断多重阴影
// 因为 rgba(0, 0, 0, 0.5) 内部也包含逗号，会被错误拆分
if (k === 'box-shadow') {
  // 内阴影保留行内
  if (v.includes('inset')) continue;

  // 使用正则检测"顶层逗号"（不在括号内的逗号）
  // 顶层逗号存在 = 多重阴影，保留行内
  const hasTopLevelComma = /,(?![^(]*\))/.test(v);
  if (hasTopLevelComma) continue;

  // 单个外阴影，转换为类名
  // 空格替换为下划线，括号需要转义
  const escaped = v.replace(/\s+/g, '_').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  classes.add(`shadow-[${escaped}]`);
  continue;
}
```

### 正则说明

- `/,(?![^(]*\))/` - 匹配"顶层逗号"
  - `,` - 匹配逗号
  - `(?![^(]*\))` - 负向前瞻，排除后面紧跟"非左括号字符 + 右括号"的情况
  - 效果：`rgba(0, 0, 0, 0.5)` 内部的逗号不会被匹配，而多重阴影之间的逗号会被匹配

### 测试用例

| 输入 | 期望输出 |
|------|---------|
| `0 2px 4px rgba(0, 0, 0, 0.1)` | `shadow-[0_2px_4px_rgba\(0,_0,_0,_0.1\)]` |
| `0 2px 4px #000` | `shadow-[0_2px_4px_#000]` |
| `0 2px 4px rgba(0,0,0,0.1), 0 4px 8px rgba(0,0,0,0.05)` | 保留行内 |
| `inset 0 2px 4px rgba(0,0,0,0.1)` | 保留行内 |

## PRD 追溯

- PRD 章节：5.2.2 新增支持 - 边框宽度、阴影
- PRD 章节：5.2.3 保留行内的样式 - 多重阴影、内阴影
- 验收标准：AC1 类名覆盖扩展
