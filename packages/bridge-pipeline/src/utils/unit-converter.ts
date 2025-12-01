/**
 * 单位转换模块
 * 支持 px→rem 转换，用于移动端适配
 */

export interface UnitConvertOptions {
  /** rem 基准值，默认 16 */
  remBase?: number;
  /** 是否转换行内样式，默认 false */
  convertInline?: boolean;
}

const DEFAULT_REM_BASE = 16;

/**
 * 将 px 值转换为 rem
 * @param pxValue - 像素值（数字或带单位的字符串）
 * @param remBase - rem 基准值
 * @returns rem 值字符串，保留 3 位小数
 */
export function pxToRem(pxValue: number | string, remBase: number = DEFAULT_REM_BASE): string {
  const px = typeof pxValue === 'string' ? parseFloat(pxValue) : pxValue;
  if (!isFinite(px) || remBase <= 0) return '0rem';

  const rem = px / remBase;
  // 保留 3 位小数，去除末尾多余的 0
  const formatted = rem.toFixed(3).replace(/\.?0+$/, '');
  return `${formatted}rem`;
}

/**
 * 需要转换的 Tailwind 类名前缀
 * 尺寸、间距、文本、边框、圆角等
 */
const CONVERTIBLE_CLASS_PREFIXES = [
  // 尺寸类
  'w-', 'h-', 'min-w-', 'max-w-', 'min-h-', 'max-h-',
  // 间距类
  'm-', 'mx-', 'my-', 'mt-', 'mr-', 'mb-', 'ml-',
  'p-', 'px-', 'py-', 'pt-', 'pr-', 'pb-', 'pl-',
  'gap-', 'gap-x-', 'gap-y-',
  // 文本类
  'text-', 'leading-', 'tracking-',
  // 边框/圆角类
  'rounded-', 'border-', 'outline-offset-',
];

/**
 * 不转换的类名前缀（定位相关）
 */
const NON_CONVERTIBLE_PREFIXES = [
  'left-', 'top-', 'right-', 'bottom-',
  'inset-', 'inset-x-', 'inset-y-',
];

/**
 * 检查类名是否应该转换
 */
function shouldConvertClass(className: string): boolean {
  // 检查是否为任意值类（包含 [*px]）
  if (!className.includes('[') || !className.includes('px]')) {
    return false;
  }

  // 检查是否为不转换的前缀
  for (const prefix of NON_CONVERTIBLE_PREFIXES) {
    if (className.startsWith(prefix)) {
      return false;
    }
  }

  // 检查是否为可转换的前缀
  for (const prefix of CONVERTIBLE_CLASS_PREFIXES) {
    if (className.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * 转换单个类名中的 px 值为 rem
 * @example
 * convertSingleClass('w-[100px]', 16) => 'w-[6.25rem]'
 * convertSingleClass('gap-[16px]', 16) => 'gap-[1rem]'
 */
function convertSingleClass(className: string, remBase: number): string {
  // 匹配 [数字px] 或 [-数字px] 格式
  const regex = /\[(-?\d+(?:\.\d+)?)px\]/g;

  return className.replace(regex, (_match, pxValue) => {
    const rem = pxToRem(parseFloat(pxValue), remBase);
    return `[${rem}]`;
  });
}

/**
 * 转换类名字符串中的 px 值为 rem
 * @param classNames - 空格分隔的类名字符串
 * @param options - 转换选项
 * @returns 转换后的类名字符串
 *
 * @example
 * convertClassNameToRem('w-[100px] gap-[16px] left-[10px]', { remBase: 16 })
 * => 'w-[6.25rem] gap-[1rem] left-[10px]'
 */
export function convertClassNameToRem(
  classNames: string,
  options: UnitConvertOptions = {}
): string {
  const remBase = options.remBase ?? DEFAULT_REM_BASE;

  if (!classNames || remBase <= 0) return classNames;

  const tokens = classNames.split(/\s+/).filter(Boolean);
  const converted = tokens.map(token => {
    if (shouldConvertClass(token)) {
      return convertSingleClass(token, remBase);
    }
    return token;
  });

  return converted.join(' ');
}

/**
 * 需要转换的 CSS 属性列表
 */
const CONVERTIBLE_CSS_PROPERTIES = new Set([
  // 尺寸
  'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
  // 间距
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'gap', 'row-gap', 'column-gap',
  // 文本
  'font-size', 'line-height', 'letter-spacing',
  // 边框/圆角
  'border-radius',
  'border-top-left-radius', 'border-top-right-radius',
  'border-bottom-right-radius', 'border-bottom-left-radius',
  'border-width', 'border-top-width', 'border-right-width',
  'border-bottom-width', 'border-left-width',
  'outline-offset',
]);

/**
 * 不转换的 CSS 属性列表（精度敏感）
 */
const NON_CONVERTIBLE_CSS_PROPERTIES = new Set([
  // 定位
  'left', 'top', 'right', 'bottom',
  'inset', 'inset-inline', 'inset-block',
  // 变换
  'transform',
  // 滤镜
  'filter', 'backdrop-filter',
  // 背景
  'background-position', 'background-size',
  // 阴影
  'box-shadow', 'text-shadow',
]);

/**
 * 转换 CSS 值中的 px 为 rem（支持复合值）
 * @example
 * convertCssValue('10px 20px', 16) => '0.625rem 1.25rem'
 * convertCssValue('4px 8px 12px 16px', 16) => '0.25rem 0.5rem 0.75rem 1rem'
 */
function convertCssValue(value: string, remBase: number): string {
  // 匹配所有 px 值（包括负值和小数）
  return value.replace(/(-?\d+(?:\.\d+)?)px/g, (_match, pxValue) => {
    return pxToRem(parseFloat(pxValue), remBase);
  });
}

/**
 * 转换行内样式中的 px 值为 rem
 * @param cssText - CSS 样式文本（如 "width:100px;height:50px;"）
 * @param options - 转换选项
 * @returns 转换后的样式文本
 *
 * @example
 * convertInlineStyleToRem('width:100px;height:50px;left:10px;', { remBase: 16, convertInline: true })
 * => 'width:6.25rem;height:3.125rem;left:10px;'
 */
export function convertInlineStyleToRem(
  cssText: string,
  options: UnitConvertOptions = {}
): string {
  const remBase = options.remBase ?? DEFAULT_REM_BASE;
  const convertInline = options.convertInline ?? false;

  // 如果不启用行内转换，直接返回原值
  if (!convertInline || !cssText || remBase <= 0) {
    return cssText;
  }

  // 解析并转换每个 CSS 声明
  const declarations = cssText.split(';').filter(Boolean);
  const converted = declarations.map(decl => {
    const colonIndex = decl.indexOf(':');
    if (colonIndex === -1) return decl;

    const property = decl.slice(0, colonIndex).trim().toLowerCase();
    const value = decl.slice(colonIndex + 1).trim();

    // 检查是否为可转换的属性
    if (CONVERTIBLE_CSS_PROPERTIES.has(property) && !NON_CONVERTIBLE_CSS_PROPERTIES.has(property)) {
      const convertedValue = convertCssValue(value, remBase);
      return `${property}:${convertedValue}`;
    }

    return decl;
  });

  return converted.join(';') + (cssText.endsWith(';') ? ';' : '');
}

/**
 * 生成根字号锁定 CSS 规则
 * @param remBase - rem 基准值
 * @returns CSS 规则字符串
 */
export function generateRootFontSizeRule(remBase: number = DEFAULT_REM_BASE): string {
  return `html{font-size:${remBase}px;}`;
}

/**
 * 批量转换 HTML 中的类名（用于最终导出）
 * @param html - HTML 字符串
 * @param options - 转换选项
 * @returns 转换后的 HTML
 */
export function convertHtmlClassNames(html: string, options: UnitConvertOptions = {}): string {
  if (!html) return html;

  // 匹配 class="..." 属性
  return html.replace(/class="([^"]*)"/g, (_match, classValue) => {
    const converted = convertClassNameToRem(classValue, options);
    return `class="${converted}"`;
  });
}

/**
 * 批量转换 HTML 中的行内样式（用于最终导出）
 * @param html - HTML 字符串
 * @param options - 转换选项
 * @returns 转换后的 HTML
 */
export function convertHtmlInlineStyles(html: string, options: UnitConvertOptions = {}): string {
  if (!html || !options.convertInline) return html;

  // 匹配 style="..." 属性
  return html.replace(/style="([^"]*)"/g, (_match, styleValue) => {
    const converted = convertInlineStyleToRem(styleValue, options);
    return `style="${converted}"`;
  });
}
