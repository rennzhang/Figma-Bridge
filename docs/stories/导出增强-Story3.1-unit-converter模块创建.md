# Story 3.1: unit-converter 模块创建

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story3.1 |
| **Story 名称** | unit-converter 模块创建 |
| **所属 Epic** | Epic3-rem 转换功能 |
| **优先级** | P1 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story2.1（配置接口） |

## 用户故事

作为开发者，我需要一个独立的单位转换模块，用于处理 px 到 rem 的转换逻辑。

## 功能描述

### 需要实现

1. **新建模块文件**
   - `src/utils/unit-converter.ts`

2. **UnitConfig 接口**

```typescript
export interface UnitConfig {
  default: 'px' | 'rem';
  remBase: number;
  convertInline: boolean;
}
```

3. **导出函数**
   - `convertClassNameToRem(className: string, remBase: number): string`
   - `convertInlineStyleToRem(css: string, remBase: number): string`

## 验收标准

- [ ] 模块文件创建成功
- [ ] UnitConfig 接口定义完整
- [ ] 导出函数签名正确
- [ ] TypeScript 类型检查通过
- [ ] 模块可被其他文件正确引用

## 技术实现

### 新建文件

- `src/utils/unit-converter.ts`

### 文件结构

```typescript
export interface UnitConfig {
  default: 'px' | 'rem';
  remBase: number;
  convertInline: boolean;
}

export function convertClassNameToRem(className: string, remBase: number): string {
  // TODO: 在 Story3.2 中实现
  return className;
}

export function convertInlineStyleToRem(css: string, remBase: number): string {
  // TODO: 在 Story3.3 中实现
  return css;
}
```

## PRD 追溯

- PRD 章节：6.1.3 unit-converter.ts（新建）
