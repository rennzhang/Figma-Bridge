# Story 4.2: 导出模式选择器实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.2 |
| **Story 名称** | 导出模式选择器实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.1 |

## 用户故事

作为前端开发者，我希望在配置面板中选择导出模式（local/tailwind-cdn/tailwind-ready），并在选择 tailwind-cdn 时看到额外的 Tailwind 配置选项。

## 功能描述

### 需要实现

1. **导出模式选择**
   - 单选组：local / tailwind-cdn / tailwind-ready
   - 默认选中：local

2. **Tailwind 配置（联动显示）**
   - 仅在 tailwind-cdn 模式下显示
   - 版本选择：v3 / v4（单选）
   - preflight 开关（默认关闭）
   - CDN URL 输入框（可选，placeholder: "https://cdn.tailwindcss.com"）

3. **联动逻辑**
   - 选择 local 或 tailwind-ready：隐藏 Tailwind 配置
   - 选择 tailwind-cdn：显示 Tailwind 配置

## 验收标准

- [ ] 三种导出模式正确显示
- [ ] 默认选中 local 模式
- [ ] 切换到 tailwind-cdn 时显示 Tailwind 配置
- [ ] 切换到其他模式时隐藏 Tailwind 配置
- [ ] preflight 开关默认关闭
- [ ] CDN URL 输入框支持自定义

## 技术实现

### 状态管理

```typescript
interface ExportModeState {
  mode: 'local' | 'tailwind-cdn' | 'tailwind-ready';
  tailwind: {
    version: 'v3' | 'v4';
    preflight: boolean;
    cdnUrl: string;
  };
}
```

### 联动逻辑

```typescript
const showTailwindConfig = mode === 'tailwind-cdn';
```

## PRD 追溯

- PRD 章节：5.4.1.1 导出模式
- 验收标准：AC4 配置面板 - 切换模式时，相关配置项联动显示/隐藏
