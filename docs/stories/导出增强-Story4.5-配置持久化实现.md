# Story 4.5: 配置持久化实现

## 基本信息

| 属性 | 值 |
|------|-----|
| **Story ID** | 导出增强-Story4.5 |
| **Story 名称** | 配置持久化实现 |
| **所属 Epic** | Epic4-配置面板 UI |
| **优先级** | P2 |
| **预计工作量** | 0.5 天 |
| **依赖** | Story4.2、Story4.3、Story4.4 |

## 用户故事

作为前端开发者，我希望配置在刷新插件后仍然保留，不需要每次重新设置。

## 功能描述

### 需要实现

1. **配置存储**
   - 使用 Figma 插件 clientStorage API（或 localStorage）
   - 存储 key：`figma-bridge-export-config`
   - 存储格式：JSON

2. **配置加载**
   - 插件启动时自动加载保存的配置
   - 配置不存在时使用默认配置
   - 配置格式不兼容时回退到默认配置

3. **配置保存**
   - 配置变更时自动保存
   - 使用防抖处理频繁变更

4. **导入/导出功能（可选）**
   - 导出配置为 JSON 文件
   - 导入 JSON 文件恢复配置

## 验收标准

- [ ] 配置在插件关闭后仍然保存
- [ ] 插件重新打开时自动加载配置
- [ ] 配置不存在时使用默认值
- [ ] 配置格式不兼容时优雅回退
- [ ] （可选）导入/导出功能正常

## 技术实现

### 存储接口

```typescript
// Figma 插件 API
async function saveConfig(config: ExportConfig) {
  await figma.clientStorage.setAsync('figma-bridge-export-config', config);
}

async function loadConfig(): Promise<ExportConfig> {
  const saved = await figma.clientStorage.getAsync('figma-bridge-export-config');
  if (saved && isValidConfig(saved)) {
    return saved;
  }
  return DEFAULT_CONFIG;
}

function isValidConfig(config: unknown): config is ExportConfig {
  // 验证配置格式
  return (
    typeof config === 'object' &&
    config !== null &&
    'styling' in config &&
    'units' in config
  );
}
```

### 防抖保存

```typescript
const debouncedSave = debounce(saveConfig, 500);

function onConfigChange(newConfig: ExportConfig) {
  setConfig(newConfig);
  debouncedSave(newConfig);
}
```

## PRD 追溯

- PRD 章节：5.4.2 持久化
- 验收标准：AC4 配置面板 - 配置持久化，刷新插件后配置保留
