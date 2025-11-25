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

- PRD 章节：5.2.4 策略配置
- 验收标准：AC1 类名覆盖扩展
