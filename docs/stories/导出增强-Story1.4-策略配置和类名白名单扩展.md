# Story 1.4: 策略配置和类名白名单扩展

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story1.4 |
| **Story 名称** | 策略配置和类名白名单扩展 |
| **所属 Epic** | Epic1-类名覆盖扩展 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story1.1、Story1.2、Story1.3 |

## 用户故事

作为前端开发者，我希望可以选择 conservative 或 aggressive 策略，根据项目需求控制类名生成范围。

## 功能描述

### 需要实现

1. **策略配置参数**
   - `classExtension: 'conservative' | 'aggressive'`
   - conservative（默认）：只生成布局/文本/尺寸类
   - aggressive：生成所有支持的类（包括颜色/透明度/z-index/边框/阴影）

2. **白名单扩展** `isAllowedClass()`
   - 颜色：`/^text-\[#[0-9a-fA-F]{6}\]$/`、`/^bg-\[rgba\([^\]]+\)\]$/`
   - 透明度：`/^opacity-\[0?\.\d+\]$/`
   - z-index：`/^z-\[-?\d+\]$/`
   - 边框：`/^border-\[(\d+(?:\.\d+)?)px\]$/`
   - 阴影：`/^shadow-\[[\d_\-rgba(),\.px\s]+\]$/`

3. **cssToClassCheckers 扩展**
   - 新增 background、color、border-color、opacity、z-index、border-width、box-shadow 的检查器

## 验收标准

- [ ] conservative 模式只生成当前支持的类（布局/文本/尺寸）
- [ ] aggressive 模式生成所有支持的类
- [ ] `isAllowedClass()` 正确验证所有新增类名格式
- [ ] 默认配置为 conservative
- [ ] 配置切换正常生效

## 技术实现

### 文件修改

- `src/utils/tailwind-mapper.ts`

### 关键代码

```typescript
// 白名单扩展
function isAllowedClass(tw: string): boolean {
  // 现有规则...

  // 颜色
  if (/^text-\[#[0-9a-fA-F]{6}\]$/.test(tw)) return true;
  if (/^text-\[rgba\([^\]]+\)\]$/.test(tw)) return true;
  if (/^bg-\[#[0-9a-fA-F]{6}\]$/.test(tw)) return true;
  if (/^bg-\[rgba\([^\]]+\)\]$/.test(tw)) return true;

  // 透明度
  if (/^opacity-\[0?\.\d+\]$/.test(tw)) return true;

  // z-index
  if (/^z-\[-?\d+\]$/.test(tw)) return true;

  // 边框
  if (/^border-\[(\d+(?:\.\d+)?)px\]$/.test(tw)) return true;

  // 阴影
  if (/^shadow-\[[\d_\-rgba(),\.px\s]+\]$/.test(tw)) return true;

  return false;
}
```

## PRD 追溯

## 后续扩展（2025-11-26）

- 为 `flexGrow > 0` 的 flex item 自动添加 `min-w-0` / `min-h-0` 类，替代原先在 `layoutToCss()` 中硬编码的 `min-width:0;min-height:0;`，确保最小尺寸逻辑通过 Tailwind utility 保持一致。
- 在 `renderTextNode()` 中增加 `<span>` 行内样式处理：对 `font-size` / `font-weight` / `line-height` / `color` 等排版属性复用 `cssToTailwindClasses()`（aggressive 策略），将样式转换为类名并同步写入 `usedClasses`，由 `buildUtilityCssSelective()` 生成对应 CSS。

- 新增：`border` 简写（仅限 `border:<px> solid <color>`）在所有策略下统一支持，拆解为 `border-[<px>]` + `border-[<color>]` + `border-solid`，并在检测到这三类同时存在时移除行内 `border` 样式。
- 新增：在所有策略下统一处理常见排版/滚动属性：`text-align` → `text-*`；`white-space` → `whitespace-*`；`overflow-x/y` → `overflow-x/y-*`；`font-style` → `italic` / `not-italic`；`text-decoration` → `underline` / `line-through` / `no-underline`，并在存在对应类名时移除同名 inline 样式。
- 新增：在所有策略下统一处理 `border-radius` 系列：支持 `border-radius` 的 1/2/3/4 值（非椭圆、无 `/`），以及 `border-*-radius` 的单值形态，全部映射为 `rounded-[...]` 与 `rounded-tl/tr/br/bl-[...]` 类，并由 `utility-css` 生成对应 `border-radius` 与 per-corner 圆角 CSS，在存在对应类名时移除行内圆角样式。

- PRD 章节：5.2.4 策略配置
- 验收标准：AC1 类名覆盖扩展
