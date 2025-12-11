# 配置面板架构设计 (Epic4)

## 设计目标

1. **短期部署**：配置面板首先放在预览界面 (`public/`)
2. **未来迁移**：保持架构灵活，支持迁移到 Figma 插件面板 (`ui.html`)
3. **代码复用**：核心逻辑可在两种环境中复用，避免重复开发

## 架构概览

```
┌─────────────────────────────────────────────────────────────────────┐
│                        配置面板架构                                    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐     ┌─────────────────┐                       │
│  │  Preview UI     │     │  Plugin UI      │  ← UI 宿主层            │
│  │  (public/)      │     │  (ui.html)      │    (可替换)             │
│  └────────┬────────┘     └────────┬────────┘                       │
│           │                       │                                 │
│           ▼                       ▼                                 │
│  ┌─────────────────────────────────────────┐                       │
│  │         配置面板 UI 组件                   │  ← UI 组件层            │
│  │  - UnitsConfigPanel (rem)              │    (声明式渲染)          │
│  │  - TailwindCdnPanel                    │                        │
│  │  - ResponsiveLayoutToggle              │                        │
│  └────────────────────┬────────────────────┘                       │
│                       │                                             │
│                       ▼                                             │
│  ┌─────────────────────────────────────────┐                       │
│  │         ExportConfigManager             │  ← 配置管理层            │
│  │  - loadConfig()                         │    (核心逻辑)            │
│  │  - saveConfig()                         │                        │
│  │  - applyPreset()                        │                        │
│  │  - validateConfig()                     │                        │
│  │  - getConfigDiff()                      │                        │
│  └───────────┬───────────┬─────────────────┘                       │
│              │           │                                          │
│              ▼           ▼                                          │
│  ┌───────────────┐ ┌───────────────────────┐                       │
│  │ StorageAdapter│ │ ServerSyncService     │  ← 基础设施层           │
│  │ - localStorage│ │ - POST /api/composition│    (可替换)           │
│  │ - figmaClient │ │ - error handling      │                        │
│  └───────────────┘ └───────────────────────┘                       │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## 分层设计

### 1. 配置核心层 (Config Core)

**文件**: `public/export-config/core.js`

负责：
- 配置类型定义和默认值
- 配置验证和规范化
- rem / Tailwind CDN / 响应式布局等核心选项归一
- 配置差异计算

```javascript
// 配置结构（与 export-config.ts 保持一致）
const DEFAULT_EXPORT_CONFIG = {
  mode: 'local',              // 'local' | 'tailwind-cdn'
  classExtension: 'conservative', // 'conservative' | 'aggressive'
  tailwind: undefined,        // 开启 CDN 时由内部填充 { version, preflight:false, cdnUrl }
  units: {
    default: 'px',            // 'px' | 'rem'
    remBase: 16,
    convertInline: false      // 永远不对 inline style 做 px→rem
  },
  layout: {
    enabled: false
  }
};
```

### 2. 存储适配器层 (Storage Adapter)

**抽象接口**：
```javascript
interface StorageAdapter {
  get(key: string): any;
  set(key: string, value: any): void;
  onChange(key: string, callback: Function): void;
}
```

**Preview 实现** (`public/export-config/storage.js`):
```javascript
// 直接使用 localStorage
const PreviewStorageAdapter = {
  get: (key) => JSON.parse(localStorage.getItem(key) || 'null'),
  set: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
  onChange: (key, cb) => window.addEventListener('storage', ...)
};
```

**Plugin 实现** (ui.html 内联):
```javascript
// 通过 parent.postMessage 中转
// Figma 插件的 localStorage 实际上是通过 figma.clientStorage
const PluginStorageAdapter = {
  get: (key) => { /* from figma.clientStorage */ },
  set: (key, value) => { /* to figma.clientStorage */ },
  onChange: (key, cb) => { /* via message events */ }
};
```

### 3. 配置管理器 (ExportConfigManager)

**文件**: `public/export-config/manager.js`

```javascript
class ExportConfigManager {
  constructor(storageAdapter, serverSync) {
    this.storage = storageAdapter;
    this.serverSync = serverSync;
    this.listeners = [];
    this.config = null;
  }

  // 加载配置
  load() {
    const saved = this.storage.get(STORAGE_KEY);
    this.config = mergeWithDefaults(saved, DEFAULT_EXPORT_CONFIG);
    return this.config;
  }

  // 保存配置
  save(config) {
    this.config = validateConfig(config);
    this.storage.set(STORAGE_KEY, this.config);
    this.serverSync.sync(this.config);
    this.notifyListeners(this.config);
  }

  // 应用预设
  applyPreset(presetName) {
    const preset = EXPORT_PRESETS[presetName];
    if (preset) this.save({ ...this.config, ...preset });
  }

  // 订阅配置变更
  subscribe(listener) {
    this.listeners.push(listener);
    return () => this.listeners = this.listeners.filter(l => l !== listener);
  }

  // 导出配置 JSON
  exportJSON() {
    return JSON.stringify(this.config, null, 2);
  }

  // 导入配置 JSON
  importJSON(jsonString) {
    const imported = JSON.parse(jsonString);
    this.save(validateConfig(imported));
  }
}
```

### 4. 服务器同步服务 (ServerSyncService)

**文件**: `public/export-config/sync.js`

	  ```javascript
	  class ServerSyncService {
	    constructor(apiBase = '') {
	      this.apiBase = apiBase;
	      this.pendingSync = null;
	    }
	
	    async sync(config) {
	      // 防抖：合并快速连续的变更
	      if (this.pendingSync) {
	        clearTimeout(this.pendingSync.timer);
	      }
	
	      return new Promise((resolve) => {
	        this.pendingSync = {
	          config,
	          timer: setTimeout(async () => {
	            try {
	              // 实际实现会：
	              // 1) POST /api/export/config 写入统一 ExportConfig
	              // 2) POST /api/export/rebuild 基于缓存 composition 立即重建预览/导出包
	              // 具体代码见 public/export-config/sync.js
	              resolve({ success: true });
	            } catch (e) {
	              console.warn('[ExportConfig] Sync failed:', e);
	              resolve({ success: false, error: e });
	            }
	            this.pendingSync = null;
	          }, 300)
	        };
	      });
	    }
	  }
	  ```

### 5. UI 组件层

**文件**: `public/export-config/ui.js`

采用**函数式组件**模式，易于在不同环境中复用：

```javascript
// 渲染 rem 配置面板
function renderUnitsConfigPanel(container, config, onChange) {
  // Use rem + Rem base (px)
}

// 渲染 Tailwind CDN 配置面板
function renderTailwindCdnPanel(container, config, onChange) {
  // Use Tailwind CDN + Tailwind version v3/v4
}

// 渲染响应式布局实验性开关
function renderResponsiveLayoutToggle(container, config, onChange) {
  // Responsive layout (experimental) → layout.enabled
}

// 主渲染函数：组合所有组件
function renderExportConfigPanel(container, configManager) {
  const config = configManager.load();

  // 创建容器结构
  container.innerHTML = `
    <div class="export-config-panel">
      <div id="unitsSection"></div>
      <div id="tailwindSection"></div>
      <div id="layoutSection"></div>
    </div>
  `;

  const handleChange = (partial) => {
    const newConfig = { ...configManager.config, ...partial };
    configManager.save(newConfig);
  };

  renderUnitsConfigPanel(container.querySelector('#unitsSection'), config, handleChange);
  renderTailwindCdnPanel(container.querySelector('#tailwindSection'), config, handleChange);
  renderResponsiveLayoutToggle(container.querySelector('#layoutSection'), config, handleChange);
}
```

## 文件结构

```
public/
├── export-config/
│   ├── core.js           # 配置核心逻辑（类型、默认值、验证、预设）
│   ├── storage.js        # 存储适配器（localStorage 实现）
│   ├── sync.js           # 服务器同步服务
│   ├── manager.js        # ExportConfigManager 类
│   ├── ui.js             # UI 组件函数
│   └── index.js          # 统一导出
├── styles/
│   └── export-config.css # 配置面板样式
└── index.html            # 集成入口
```

## 迁移路径

### Phase 1: Preview 部署 (当前)

1. 在 `public/` 下创建 `export-config/` 模块
2. 在 `public/index.html` 的 Settings 视图中添加配置面板 section
3. 通过 `initSettings()` 初始化配置管理器
4. 配置变更时，更新本地存储并通知其他组件

### Phase 2: Plugin 迁移 (未来)

1. 将 `export-config/core.js` 的核心逻辑内联到 `ui.html`
2. 实现 `PluginStorageAdapter` 使用 `figma.clientStorage`
3. 复用相同的 UI 组件函数（调整样式以匹配 Figma 插件风格）
4. 通过 `postMessage` 将配置传递给主代码

```javascript
// ui.html 中的集成示例
<script>
  // 内联核心逻辑
  const DEFAULT_EXPORT_CONFIG = { ... };
  const EXPORT_PRESETS = { ... };

  // 使用 Figma 存储适配器
  const PluginStorageAdapter = {
    get: async (key) => {
      return new Promise(resolve => {
        parent.postMessage({ pluginMessage: { type: 'storage-get', key } }, '*');
        // 监听响应...
      });
    },
    set: (key, value) => {
      parent.postMessage({ pluginMessage: { type: 'storage-set', key, value } }, '*');
    }
  };

  // 初始化配置管理器
  const configManager = new ExportConfigManager(PluginStorageAdapter, serverSync);
  renderExportConfigPanel(document.querySelector('#configContainer'), configManager);
</script>
```

## 与现有代码的集成

### 1. 与 ui.html 现有配置的兼容

当前 `ui.html` 已有简单的 `exportConfig` 对象：
```javascript
let exportConfig = {
  mode: 'tailwind-cdn',
  tailwind: { version: 'v3', preflight: false, cdnUrl: '...' }
};
```

迁移策略：
- 新配置管理器会读取旧格式并升级
- 保持 `localStorage key` 不变 (`figma-bridge-export-config`)
- 添加版本字段用于迁移检测

### 2. 与服务器 API 的集成

当前有三条相关 API：

- `POST /api/composition`：初次导出或重新从 Figma 导出时，携带 `exportConfig` 字段，服务端会合并到全局 `currentExportConfig`，并驱动 pipeline 生成 HTML/CSS 与导出包；
- `GET/POST /api/export/config`：预览/插件 UI 读取与更新统一的导出配置；
- `POST /api/export/rebuild`：在已有 composition 快照的前提下，基于最新 `currentExportConfig` 立即重建预览和导出包，用于“改配置即时重建”。

Preview 端导出配置面板使用 `public/export-config/sync.js` 中的 `ServerSyncService` 调用后两条 API，实现 **配置变更 = 立即重建** 的语义。

### 3. 与 settings.js 的整合

在 `public/settings.js` 的 `initSettings()` 中添加配置面板初始化：
```javascript
import { initExportConfig } from './export-config/index.js';

export async function initSettings() {
  // ... 现有初始化代码 ...

  // 初始化导出配置面板
  initExportConfig();
}
```

## UI 设计规范

### 配置面板位置

在 Settings 视图中新增 "Export" section，位于 "Appearance" 之后：

```
Settings 侧边栏导航:
├── Appearance (现有)
├── Language (现有)
├── Export (新增) ← 配置面板入口
├── Cache (现有)
└── About (现有)
```

### 样式设计

复用现有 `settings.css` 的组件样式：
- `.settings-section` - 分组容器
- `.setting-row` - 配置行
- `.setting-label` - 标签
- `.radio-group` / `.radio-item` - 单选组（参考 ui.html）
- `.toggle-btn` - 开关按钮
- `.input-field` - 文本输入

## 实施步骤

### Step 1: 创建配置核心模块
- 创建 `public/export-config/core.js`
- 定义类型、默认值、预设、验证函数

### Step 2: 创建存储和同步模块
- 创建 `public/export-config/storage.js`
- 创建 `public/export-config/sync.js`

### Step 3: 创建配置管理器
- 创建 `public/export-config/manager.js`
- 实现加载、保存、订阅功能

### Step 4: 创建 UI 组件
- 创建 `public/export-config/ui.js`
- 实现各配置组件的渲染函数

### Step 5: 集成到 Settings 视图
- 更新 `public/index.html` 添加 Export section
- 更新 `public/styles/settings.css` 添加必要样式
- 在 `initSettings()` 中初始化

### Step 6: 测试和验证
- 验证配置持久化
- 验证预设功能
- 验证与服务器的同步

## 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| Figma 插件存储 API 差异 | 迁移时需要适配 | 使用存储适配器模式隔离差异 |
| UI 样式不一致 | 用户体验割裂 | 设计时考虑两种环境的样式兼容 |
| 配置版本升级 | 旧配置可能失效 | 添加版本字段和迁移逻辑 |

## 总结

本架构通过**分层解耦**实现：
1. **核心逻辑复用** - 配置类型、验证、预设在两种环境中共用
2. **存储抽象** - 通过适配器模式支持不同存储实现
3. **UI 组件化** - 函数式组件易于在不同宿主中渲染
4. **渐进式迁移** - 先在 Preview 部署验证，再迁移到 Plugin
