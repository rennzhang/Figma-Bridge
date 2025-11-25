# Story 4.4: 预设功能实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.4 |
| **Story 名称** | 预设功能实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.2、Story4.3 |

## 用户故事

作为团队负责人，我希望使用预设快速切换配置，避免每次手动调整参数。

## 功能描述

### 需要实现

1. **预设按钮组**
   - 桌面端（默认）
   - 移动端
   - React 集成

2. **预设配置定义**

```typescript
const PRESETS = {
  desktop: {
    styling: { mode: 'local', classExtension: 'conservative' },
    units: { default: 'px', remBase: 16, convertInline: false }
  },
  mobile: {
    styling: { mode: 'local', classExtension: 'aggressive' },
    units: { default: 'rem', remBase: 16, convertInline: false }
  },
  reactIntegration: {
    styling: {
      mode: 'tailwind-cdn',
      classExtension: 'aggressive',
      tailwind: { version: 'v3', preflight: false }
    },
    units: { default: 'px', remBase: 16, convertInline: false }
  }
};
```

3. **预设应用逻辑**
   - 点击预设按钮时，一键应用所有配置
   - 应用后高亮当前预设按钮
   - 手动修改配置后取消预设高亮

## 验收标准

- [ ] 三个预设按钮正确显示
- [ ] 点击预设按钮后所有配置正确应用
- [ ] 当前预设按钮高亮显示
- [ ] 手动修改配置后预设高亮取消
- [ ] 预设配置与 PRD 定义一致

## 技术实现

### 状态管理

```typescript
interface PresetState {
  activePreset: 'desktop' | 'mobile' | 'reactIntegration' | null;
}

function applyPreset(presetName: string) {
  const preset = PRESETS[presetName];
  setConfig(preset);
  setActivePreset(presetName);
}

function onConfigChange() {
  setActivePreset(null); // 手动修改后清除预设标记
}
```

## PRD 追溯

- PRD 章节：5.4.1.4 预设（快速配置）
- 验收标准：AC4 配置面板 - 预设功能正常，一键切换配置
