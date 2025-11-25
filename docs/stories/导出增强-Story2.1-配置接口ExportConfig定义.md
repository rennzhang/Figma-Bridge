# Story 2.1: 配置接口 ExportConfig 定义

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story2.1 |
| **Story 名称** | 配置接口 ExportConfig 定义 |
| **所属 Epic** | Epic2-导出模式支持 |
| **优先级** | P0 |
| **预计工作量** | 0.5 天 |
| **依赖** | 无 |

## 用户故事

作为开发者，我需要一个统一的配置接口来管理所有导出相关的设置，包括样式模式、类名策略和单位系统。

## 功能描述

### 需要实现

1. **ExportConfig 接口定义**

```typescript
export interface ExportConfig {
  styling: {
    mode: 'local' | 'tailwind-cdn' | 'tailwind-ready';
    classExtension: 'conservative' | 'aggressive';
    tailwind?: {
      version: 'v3' | 'v4';
      preflight: boolean;
      cdnUrl?: string;
    };
  };
  units: {
    default: 'px' | 'rem';
    remBase: number;
    convertInline: boolean;
  };
}
```

2. **默认配置定义**

```typescript
export const DEFAULT_CONFIG: ExportConfig = {
  styling: {
    mode: 'local',
    classExtension: 'conservative'
  },
  units: {
    default: 'px',
    remBase: 16,
    convertInline: false
  }
};
```

3. **预设配置定义**

```typescript
export const PRESETS = {
  desktop: { ... },    // 桌面端默认
  mobile: { ... },     // 移动端
  reactIntegration: { ... }  // React 集成
};
```

## 验收标准

- [ ] ExportConfig 接口定义完整，包含所有配置项
- [ ] DEFAULT_CONFIG 提供合理的默认值
- [ ] PRESETS 包含三种预设配置
- [ ] TypeScript 类型检查通过
- [ ] 配置接口可被其他模块正确引用

## 技术实现

### 文件修改/新建

- `src/types/config.ts`（新建）或扩展现有类型文件

## PRD 追溯

- PRD 章节：6.2 配置流程
- PRD 章节：7.1 简化版配置接口
- PRD 章节：7.2 预设示例
