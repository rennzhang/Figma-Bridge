import { normalizeComposition } from '../utils/normalize';
import { compositionToIR } from '../pipeline/ir';
import { createPreviewAssets, createContentAssets } from '../pipeline/html';
import type { RenderNodeIR, Rect } from '../pipeline/types';
import type { ExportMode, ExportConfig, ExtendedExportConfig } from '../types/export-config';
import { DEFAULT_EXPORT_CONFIG } from '../types/export-config';
import {
  convertHtmlClassNames,
  convertHtmlInlineStyles,
  generateRootFontSizeRule
} from '../utils/unit-converter';

export type AssetType = 'image' | 'svg';
export type AssetUrlProvider = (id: string, type: AssetType, data?: string) => string;

export type FigmaToHtmlOptions = {
  assetUrlProvider?: AssetUrlProvider;
  debugEnabled?: boolean;
  /** @deprecated 使用 exportConfig.mode 替代 */
  exportMode?: ExportMode;
  /** 完整导出配置 */
  exportConfig?: Partial<ExtendedExportConfig>;
};

/**
 * 合并导出配置，确保所有必需字段都有值
 */
function mergeExportConfig(partial?: Partial<ExtendedExportConfig>): ExtendedExportConfig {
  if (!partial) return { ...DEFAULT_EXPORT_CONFIG };

  return {
    mode: partial.mode ?? DEFAULT_EXPORT_CONFIG.mode,
    classExtension: partial.classExtension ?? DEFAULT_EXPORT_CONFIG.classExtension,
    tailwind: partial.tailwind,
    units: {
      default: partial.units?.default ?? DEFAULT_EXPORT_CONFIG.units.default,
      remBase: partial.units?.remBase ?? DEFAULT_EXPORT_CONFIG.units.remBase,
      // Epic4 约束：convertInline 始终为 false
      convertInline: false,
    },
    layout: partial.layout,
  };
}

/**
 * 应用 rem 转换到 HTML
 */
function applyRemConversion(html: string, config: ExtendedExportConfig): string {
  if (config.units.default !== 'rem') return html;

  const options = {
    remBase: config.units.remBase,
    convertInline: config.units.convertInline,
  };

  // 转换类名中的 px 为 rem
  let result = convertHtmlClassNames(html, options);

  // 转换行内样式（仅当 convertInline 为 true，但根据 Epic4 约束始终为 false）
  result = convertHtmlInlineStyles(result, options);

  return result;
}

/**
 * 应用 rem 转换到 CSS
 */
function applyRemToCss(css: string, config: ExtendedExportConfig): string {
  if (config.units.default !== 'rem') return css;

  // 在 CSS 开头注入根字号锁定规则
  const rootRule = generateRootFontSizeRule(config.units.remBase);
  return `${rootRule}\n${css}`;
}

export async function figmaToHtml(input: { composition: any }, options: FigmaToHtmlOptions = {}) {
  const { composition } = input || {};
  if (!composition || typeof composition !== 'object') throw new Error('figmaToHtml: composition required');
  normalizeComposition(composition);
  const ir = compositionToIR(composition);

  // 合并配置：支持旧的 exportMode 参数
  const exportConfig = mergeExportConfig({
    ...options.exportConfig,
    mode: options.exportConfig?.mode ?? options.exportMode,
  });

  const preview = await createPreviewAssets({
    composition,
    irNodes: ir.nodes,
    cssRules: ir.cssRules,
    renderUnion: ir.renderUnion,
    debugEnabled: !!options.debugEnabled,
  });

  // Also build content assets (for export packages)
  const content = await createContentAssets({
    composition,
    irNodes: ir.nodes,
    cssRules: ir.cssRules,
    renderUnion: ir.renderUnion,
    debugEnabled: false,
  }, {
    mode: exportConfig.mode
  });

  const mappedPreview = applyAssetUrlProvider(preview.html, preview.cssText, ir.nodes, options.assetUrlProvider);
  const mappedContent = applyAssetUrlProvider(content.bodyHtml, content.cssText, ir.nodes, options.assetUrlProvider);

  // 应用 rem 转换（仅对导出内容）
  const convertedBodyHtml = applyRemConversion(mappedContent.htmlFragment || mappedContent.html, exportConfig);
  const convertedCssText = applyRemToCss(mappedContent.cssText, exportConfig);

  return {
    html: mappedPreview.html,
    cssText: mappedPreview.cssText,
    baseWidth: preview.baseWidth,
    baseHeight: preview.baseHeight,
    renderUnion: preview.renderUnion as Rect,
    assets: ir.assetMeta,
    debugHtml: preview.debugHtml,
    debugCss: preview.debugCss,
    content: {
      bodyHtml: convertedBodyHtml,
      cssText: convertedCssText,
      headLinks: '',
      baseWidth: content.baseWidth,
      baseHeight: content.baseHeight,
    }
  };
}

function applyAssetUrlProvider(htmlOrFragment: string, cssText: string, nodes: RenderNodeIR[], provider?: AssetUrlProvider): { html: string; cssText: string; htmlFragment?: string } {
  if (!provider) return { html: htmlOrFragment, cssText };
  let outHtml = htmlOrFragment;
  let outCss = cssText;
  let isFragment = false;

  // Detect if this is a fragment (no <html> tag)
  if (!/<!doctype html>/i.test(htmlOrFragment) && !/<html\b/i.test(htmlOrFragment)) {
    isFragment = true;
    outHtml = htmlOrFragment;
  } else {
    outHtml = htmlOrFragment;
  }

  // Build svg file -> content map if available
  const svgMap = new Map<string, string>();
  const stack: RenderNodeIR[] = [...nodes];
  while (stack.length) {
    const n = stack.pop()!;
    if (n && n.svgFile && n.svgContent) svgMap.set(n.svgFile, n.svgContent);
    if (n && n.content && n.content.type === 'children') stack.push(...n.content.nodes);
  }

  // Replace image URLs in CSS and HTML (backgrounds)
  const imgRe = /(["'\(])(?:\/)?images\/([a-zA-Z0-9_-]+)\.png(["'\)])/g;
  outCss = outCss.replace(imgRe, (_m: string, p1: string, id: string, p3: string) => {
    const url = provider(String(id), 'image');
    return `${p1}${url}${p3}`;
  });
  outHtml = outHtml.replace(imgRe, (_m: string, p1: string, id: string, p3: string) => {
    const url = provider(String(id), 'image');
    return `${p1}${url}${p3}`;
  });

  // Replace svg <img src="svgs/<file>"> or <img src="/svgs/<file>">
  const svgRe = /(src=\")(?:[^\"]*\/)?svgs\/([^\"]+)(\")/g;
  outHtml = outHtml.replace(svgRe, (_m: string, p1: string, file: string, p3: string) => {
    const data = svgMap.get(String(file));
    const url = provider(String(file), 'svg', data);
    return `${p1}${url}${p3}`;
  });

  return isFragment ? { html: outHtml, cssText: outCss, htmlFragment: outHtml } : { html: outHtml, cssText: outCss };
}
