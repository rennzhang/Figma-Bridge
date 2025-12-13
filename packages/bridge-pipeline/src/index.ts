export { figmaToHtml } from './public-api/figmaToHtml';
// Expose IR builder for upstream needs (e.g., inspector/sidebar trees)
export { compositionToIR } from './pipeline/ir';
export { normalizeComposition } from './utils/normalize';
export { normalizeHtml } from './utils/htmlPost';
export { extractFontsFromComposition, FontCollector } from './utils/fonts';
export { dslHtmlToComposition } from './utils/dslToComposition';

// Export config types and utilities
export type {
  ExportMode,
  ExportConfig,
  ExtendedExportConfig,
  UnitsConfig,
  TailwindConfig,
  TailwindVersion,
  ClassExtensionStrategy,
  UnitSystem,
  ResponsiveLayoutConfig,
} from './types/export-config';
export { DEFAULT_EXPORT_CONFIG, EXPORT_PRESETS } from './types/export-config';

// Unit converter utilities
export {
  convertClassNameToRem,
  convertInlineStyleToRem,
  convertHtmlClassNames,
  convertHtmlInlineStyles,
  generateRootFontSizeRule,
  pxToRem,
} from './utils/unit-converter';

export type { FigmaNode, CompositionInput, FigmaVec2, FigmaRect, FigmaStyle, FigmaPaint, FigmaEffect, FigmaText, FigmaTextSegment } from './types/figma';

// React Generator
export { generateReact, GenerateOptions } from './react-generator/index';
