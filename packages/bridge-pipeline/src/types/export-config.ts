/**
 * 导出配置类型定义
 * 用于管理所有导出相关的设置，包括样式模式、类名策略和单位系统
 */

/**
 * 导出模式
 * - local: 生成完整本地 utility CSS，零依赖
 * - tailwind-cdn: 注入 Tailwind CDN，最小化本地 CSS
 */
export type ExportMode = 'local' | 'tailwind-cdn';

/**
 * 类名扩展策略
 * - conservative: 保守策略，仅转换简单值
 * - aggressive: 激进策略，尽可能多地转换为 Tailwind 类名
 */
export type ClassExtensionStrategy = 'conservative' | 'aggressive';

/**
 * Tailwind 版本
 */
export type TailwindVersion = 'v3' | 'v4';

/**
 * Tailwind CDN 配置
 */
export interface TailwindConfig {
  /** Tailwind 版本，默认 v3 */
  version: TailwindVersion;
  /** 是否启用 preflight，默认 false */
  preflight: boolean;
  /** 自定义 CDN URL，支持企业内网镜像 */
  cdnUrl?: string;
}

/**
 * 导出配置接口（服务器端实际使用结构）
 * 注意：当前实现使用扁平结构，而非嵌套 styling 对象
 */
export interface ExportConfig {
  /** 导出模式 */
  mode: ExportMode;
  /** 类名扩展策略 */
  classExtension: ClassExtensionStrategy;
  /** Tailwind 配置（仅 tailwind-cdn 模式需要） */
  tailwind?: TailwindConfig;
  /** 单位配置 */
  units: UnitsConfig;
}

/**
 * 单位系统
 */
export type UnitSystem = 'px' | 'rem';

/**
 * 单位配置
 */
export interface UnitsConfig {
  /** 默认单位 */
  default: UnitSystem;
  /** rem 基准值（通常为 16） */
  remBase: number;
  /** 是否转换行内样式中的单位 */
  convertInline: boolean;
}

/**
 * 默认配置
 */
export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  mode: 'local',
  classExtension: 'conservative',
  units: {
    default: 'px',
    remBase: 16,
    convertInline: false,
  },
};

/**
 * 预设配置
 * 注意：convertInline 始终为 false（Epic4 约束）
 */
export const EXPORT_PRESETS = {
  /** 桌面端默认配置 */
  desktop: {
    mode: 'local' as ExportMode,
    classExtension: 'conservative' as ClassExtensionStrategy,
    units: {
      default: 'px' as UnitSystem,
      remBase: 16,
      convertInline: false,
    },
  },
  /** 移动端配置 */
  mobile: {
    mode: 'local' as ExportMode,
    classExtension: 'aggressive' as ClassExtensionStrategy,
    units: {
      default: 'rem' as UnitSystem,
      remBase: 16,
      convertInline: false, // Epic4: convertInline 始终为 false
    },
  },
  /** React 集成配置 */
  reactIntegration: {
    mode: 'tailwind-cdn' as ExportMode,
    classExtension: 'aggressive' as ClassExtensionStrategy,
    units: {
      default: 'rem' as UnitSystem,
      remBase: 16,
      convertInline: false, // Epic4: convertInline 始终为 false
    },
  },
} as const;

/**
 * 响应式布局配置（实验性）
 */
export interface ResponsiveLayoutConfig {
  /** 是否启用响应式布局 */
  enabled: boolean;
  /** 设计稿参考宽度，默认从主 Frame 宽度推断 */
  referenceWidth?: number;
  /** 触发 viewport 转换的比例阈值，默认 0.3 */
  widthThreshold?: number;
  /** 仅对顶层布局节点生效 */
  applyTo?: Array<'frame' | 'section' | 'artboard'>;
}

/**
 * 扩展导出配置（包含响应式布局）
 */
export interface ExtendedExportConfig extends ExportConfig {
  /** 响应式布局配置（实验性） */
  layout?: ResponsiveLayoutConfig;
}
