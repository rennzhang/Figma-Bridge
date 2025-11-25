# Story 4.3: 类名策略和单位配置实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.3 |
| **Story 名称** | 类名策略和单位配置实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.1 |

## 用户故事

作为前端开发者，我希望配置类名生成策略和单位系统，以适配不同的项目需求。

## 功能描述

### 需要实现

1. **类名策略配置**
   - 单选组：conservative / aggressive
   - 默认选中：conservative
   - 提示文字说明两种策略的区别

2. **单位系统配置**
   - 默认单位：px / rem（单选）
   - rem 基准值：数字输入框（默认 16，范围 1-100）
   - 转换行内样式：开关（默认关闭）

3. **联动逻辑**
   - 选择 px 时：隐藏 rem 基准值和转换行内开关
   - 选择 rem 时：显示 rem 基准值和转换行内开关

## 验收标准

- [ ] 类名策略两个选项正确显示
- [ ] 默认选中 conservative
- [ ] 单位系统切换联动正确
- [ ] rem 基准值输入验证（1-100）
- [ ] 转换行内开关默认关闭

## 技术实现

### 状态管理

```typescript
interface SettingsState {
  classExtension: 'conservative' | 'aggressive';
  units: {
    default: 'px' | 'rem';
    remBase: number;
    convertInline: boolean;
  };
}
```

### UI 提示文字

```
conservative: 只生成布局/文本/尺寸类，保守模式
aggressive: 生成所有支持的类（包括颜色/透明度等），激进模式
```

## PRD 追溯

- PRD 章节：5.4.1.2 类名策略
- PRD 章节：5.4.1.3 单位系统
