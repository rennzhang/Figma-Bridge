/**
 * 导出配置管理模块
 * 处理 rem 转换、Tailwind CDN、响应式布局等导出设置
 */

const EXPORT_CONFIG_KEY = 'figma-bridge-export-config';

const defaultExportConfig = {
  mode: 'local',
  classExtension: 'conservative',
  units: {
    default: 'px',
    remBase: 16,
    convertInline: false
  },
  tailwind: {
    version: 'v3',
    preflight: false
  },
  layout: {
    enabled: false
  }
};

let currentExportConfig = null;

/**
 * 加载导出配置
 */
function loadExportConfig() {
  try {
    const stored = localStorage.getItem(EXPORT_CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        ...defaultExportConfig,
        ...parsed,
        units: { ...defaultExportConfig.units, ...parsed.units },
        tailwind: { ...defaultExportConfig.tailwind, ...parsed.tailwind },
        layout: { ...defaultExportConfig.layout, ...parsed.layout }
      };
    }
    return { ...defaultExportConfig };
  } catch {
    return { ...defaultExportConfig };
  }
}

/**
 * 保存导出配置
 */
function saveExportConfig(config) {
  try {
    localStorage.setItem(EXPORT_CONFIG_KEY, JSON.stringify(config));
  } catch (e) {
    console.warn('[ExportConfig] Failed to save:', e);
  }
  syncExportConfigToServer(config);
}

/**
 * 同步配置到服务器
 */
async function syncExportConfigToServer(config) {
  try {
    await fetch('/api/export/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    // 同步后自动重新构建 output
    await rebuildOutput(config);
  } catch (e) {
    console.warn('[ExportConfig] Failed to sync to server:', e);
  }
}

/**
 * 调用服务器重新构建 output
 */
async function rebuildOutput(config) {
  try {
    const response = await fetch('/api/export/rebuild', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exportConfig: config })
    });
    const result = await response.json();
    if (result.success) {
      console.log('[ExportConfig] Output rebuilt with new config');
    } else if (response.status === 400) {
      // 没有缓存的 composition，跳过（首次加载或还未导出）
      console.log('[ExportConfig] No composition cached, skip rebuild');
    } else {
      console.warn('[ExportConfig] Rebuild failed:', result.error);
    }
  } catch (e) {
    console.warn('[ExportConfig] Failed to rebuild output:', e);
  }
}

/**
 * 更新导出设置 UI
 */
function updateExportUI(config) {
  // rem 开关
  const useRemToggle = document.getElementById('useRemToggle');
  if (useRemToggle) {
    const isRem = config.units.default === 'rem';
    useRemToggle.classList.toggle('active', isRem);
  }

  // rem 基准值输入
  const remBaseInput = document.getElementById('remBaseInput');
  if (remBaseInput) {
    remBaseInput.value = config.units.remBase;
  }

  // rem 选项组显示/隐藏
  const remOptionsGroup = document.getElementById('remOptionsGroup');
  if (remOptionsGroup) {
    remOptionsGroup.style.display = config.units.default === 'rem' ? 'block' : 'none';
  }

  // Tailwind CDN 开关
  const useTailwindCdnToggle = document.getElementById('useTailwindCdnToggle');
  if (useTailwindCdnToggle) {
    const isCdn = config.mode === 'tailwind-cdn';
    useTailwindCdnToggle.classList.toggle('active', isCdn);
  }

  // Tailwind 选项组显示/隐藏
  const tailwindOptionsGroup = document.getElementById('tailwindOptionsGroup');
  if (tailwindOptionsGroup) {
    tailwindOptionsGroup.style.display = config.mode === 'tailwind-cdn' ? 'block' : 'none';
  }

  // Tailwind 版本按钮
  document.querySelectorAll('[data-tw-version]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.twVersion === config.tailwind.version);
  });

  // 响应式布局开关
  const useResponsiveLayoutToggle = document.getElementById('useResponsiveLayoutToggle');
  if (useResponsiveLayoutToggle) {
    useResponsiveLayoutToggle.classList.toggle('active', config.layout.enabled);
  }
}

/**
 * 设置 rem 开关事件
 */
function setupRemToggle(config) {
  const useRemToggle = document.getElementById('useRemToggle');
  if (!useRemToggle) return;

  useRemToggle.addEventListener('click', () => {
    config.units.default = config.units.default === 'rem' ? 'px' : 'rem';
    saveExportConfig(config);
    updateExportUI(config);
    dispatchConfigChanged(config);
  });
}

/**
 * 设置 rem 基准值输入事件
 */
function setupRemBaseInput(config) {
  const remBaseInput = document.getElementById('remBaseInput');
  if (!remBaseInput) return;

  remBaseInput.addEventListener('change', (e) => {
    const value = parseInt(e.target.value, 10);
    if (value >= 1 && value <= 100) {
      config.units.remBase = value;
      saveExportConfig(config);
      dispatchConfigChanged(config);
    } else {
      e.target.value = config.units.remBase;
    }
  });

  remBaseInput.addEventListener('blur', (e) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value) || value < 1 || value > 100) {
      e.target.value = config.units.remBase;
    }
  });
}

/**
 * 设置 Tailwind CDN 开关事件
 */
function setupTailwindCdnToggle(config) {
  const useTailwindCdnToggle = document.getElementById('useTailwindCdnToggle');
  if (!useTailwindCdnToggle) return;

  useTailwindCdnToggle.addEventListener('click', () => {
    config.mode = config.mode === 'tailwind-cdn' ? 'local' : 'tailwind-cdn';
    saveExportConfig(config);
    updateExportUI(config);
    dispatchConfigChanged(config);
  });
}

/**
 * 设置 Tailwind 版本选择事件
 */
function setupTailwindVersionButtons(config) {
  document.addEventListener('click', (e) => {
    const versionBtn = e.target.closest('[data-tw-version]');
    if (versionBtn) {
      const version = versionBtn.dataset.twVersion;
      if (version !== config.tailwind.version) {
        config.tailwind.version = version;
        saveExportConfig(config);
        updateExportUI(config);
        dispatchConfigChanged(config);
      }
    }
  });
}

/**
 * 设置响应式布局开关事件
 */
function setupResponsiveLayoutToggle(config) {
  const useResponsiveLayoutToggle = document.getElementById('useResponsiveLayoutToggle');
  if (!useResponsiveLayoutToggle) return;

  useResponsiveLayoutToggle.addEventListener('click', () => {
    config.layout.enabled = !config.layout.enabled;
    saveExportConfig(config);
    updateExportUI(config);
    dispatchConfigChanged(config);
  });
}

/**
 * 分发配置变更事件
 */
function dispatchConfigChanged(config) {
  window.dispatchEvent(new CustomEvent('export-config-changed', { detail: config }));
}

/**
 * 获取当前导出配置
 */
export function getExportConfig() {
  return currentExportConfig;
}

/**
 * 初始化导出配置
 */
export function initExportConfig() {
  currentExportConfig = loadExportConfig();

  // 设置所有事件监听
  setupRemToggle(currentExportConfig);
  setupRemBaseInput(currentExportConfig);
  setupTailwindCdnToggle(currentExportConfig);
  setupTailwindVersionButtons(currentExportConfig);
  setupResponsiveLayoutToggle(currentExportConfig);

  // 初始化 UI
  setTimeout(() => {
    updateExportUI(currentExportConfig);
  }, 100);

  // 同步到服务器
  syncExportConfigToServer(currentExportConfig);

  return currentExportConfig;
}
