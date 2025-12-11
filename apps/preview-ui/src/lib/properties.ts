import { TFunction } from "i18next";

export interface Node {
    id: string;
    name: string;
    type: string;
    visible?: boolean;
    opacity?: number;
    blendMode?: string;
    isMask?: boolean;
    effects?: any[];
    fills?: any[];
    strokes?: any[];
    strokeWeight?: number;
    strokeAlign?: string;
    layoutMode?: string;
    primaryAxisSizingMode?: string;
    counterAxisSizingMode?: string;
    primaryAxisAlignItems?: string;
    counterAxisAlignItems?: string;
    paddingLeft?: number;
    paddingRight?: number;
    paddingTop?: number;
    paddingBottom?: number;
    itemSpacing?: number;
    layoutGrids?: any[];
    overflowDirection?: string;
    clipsContent?: boolean;
    style?: any;
    layout?: any;
    absoluteTransform?: number[][];
    renderBounds?: { x: number; y: number; width: number; height: number };
    render?: { x: number; y: number; width: number; height: number };
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    children?: Node[];
    content?: { type: string; nodes?: Node[] };
    text?: any;
}

export interface PropertySection {
    title: string;
    type?: string;
    data?: any;
    rows?: { label: string; value: string; html?: boolean }[];
}

function esc(value: any): string {
    const s = String(value == null ? '' : value);
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatColor(color: any) {
    if (!color) return 'none';
    const r = Math.round(color.r * 255);
    const g = Math.round(color.g * 255);
    const b = Math.round(color.b * 255);
    const a = color.a !== undefined ? color.a : 1;
    const hex = '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    const rgba = `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
    return { hex, rgba, r, g, b, a };
}

function parseCornerRadiusFromCss(css: string): string | null {
    if (!css || typeof css !== 'string') return null;
    const m = css.match(/border-radius\s*:\s*([^;]+);/i);
    if (!m) return null;
    const raw = m[1].trim();
    if (!raw) return null;
    const cleaned = raw.replace(/\s*\/\s*/g, ' ').replace(/px/g, '').trim();
    return cleaned || null;
}

export function findNodeByIdInIR(id: string, ir: any): Node | null {
    if (!ir || !id) return null;

    function searchIRNodes(nodes: any[]): Node | null {
        if (!Array.isArray(nodes)) return null;
        for (const node of nodes) {
            if (node.id === id) return node;
            if (node.content?.type === 'children' && Array.isArray(node.content.nodes)) {
                const found = searchIRNodes(node.content.nodes);
                if (found) return found;
            }
        }
        return null;
    }

    return searchIRNodes(ir.nodes);
}

export function findNodeById(id: string, composition: any): Node | null {
    if (!composition || !id) return null;

    function searchSubtree(node: any): Node | null {
        if (!node) return null;
        if (node.id === id) return node;

        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                const found = searchSubtree(child);
                if (found) return found;
            }
        }

        return null;
    }

    if (Array.isArray(composition.children)) {
        for (const child of composition.children) {
            const found = searchSubtree(child);
            if (found) return found;
        }
    }

    return null;
}

function getElementDims(node: Node) {
    if (node && node.layout) {
        return {
            w: node.layout.width,
            h: node.layout.height,
            x: node.layout.left,
            y: node.layout.top
        };
    }
    return {
        w: node.width,
        h: node.height,
        x: node.x,
        y: node.y
    };
}

function getRenderBounds(node: Node) {
    if (node && node.renderBounds) {
        const { width, height, x, y } = node.renderBounds;
        return { w: width, h: height, x, y };
    }
    if (node && node.render) {
        const { width, height, x, y } = node.render;
        return { w: width, h: height, x, y };
    }
    return null;
}

const isNonNoneLayout = (m: any) => !!m && m !== 'NONE';

function getAutoLayout(node: Node) {
    const src = node as any;
    const layout = isNonNoneLayout(src.layoutMode) ? {
        layoutMode: src.layoutMode,
        itemSpacing: src.itemSpacing,
        paddingTop: src.paddingTop,
        paddingRight: src.paddingRight,
        paddingBottom: src.paddingBottom,
        paddingLeft: src.paddingLeft,
        primaryAxisSizingMode: src.primaryAxisSizingMode,
        counterAxisSizingMode: src.counterAxisSizingMode,
        primaryAxisAlignItems: src.primaryAxisAlignItems,
        counterAxisAlignItems: src.counterAxisAlignItems,
        layoutWrap: src.layoutWrap,
        counterAxisAlignContent: src.counterAxisAlignContent,
        counterAxisSpacing: src.counterAxisSpacing,
    } : null;
    const child = (src.layoutAlign || src.layoutGrow !== undefined || src.layoutPositioning) ? {
        layoutAlign: src.layoutAlign,
        layoutGrow: src.layoutGrow,
        layoutPositioning: src.layoutPositioning,
    } : null;
    return { layout, child };
}

function extractPositionSection(node: Node, t: TFunction): PropertySection {
    const dims = getElementDims(node);
    let rotationDeg = 0;
    try {
        const M = Array.isArray(node?.absoluteTransform) ? node.absoluteTransform : null;
        if (M && Array.isArray(M[0]) && Array.isArray(M[1])) {
            const a = Number(M[0][0]);
            const b = Number(M[1][0]);
            if (isFinite(a) && isFinite(b)) rotationDeg = (Math.atan2(b, a) * 180 / Math.PI);
        } else if (node && node.layout && node.layout.transform2x2) {
            const a = Number(node.layout.transform2x2.a);
            const b = Number(node.layout.transform2x2.b);
            if (isFinite(a) && isFinite(b)) rotationDeg = (Math.atan2(b, a) * 180 / Math.PI);
        }
    } catch { }
    const isRelative = !!(node && node.layout && node.layout.position === 'relative');
    return {
        title: t('translations.properties.sections.position'),
        type: 'position',
        data: {
            x: isRelative ? '—' : Number(dims.x).toFixed(0),
            y: isRelative ? '—' : Number(dims.y).toFixed(0),
            rotation: Number(rotationDeg).toFixed(0)
        }
    };
}

function extractLayoutSection(node: Node, t: TFunction): PropertySection {
    const dims = getElementDims(node);
    const layout = node && node.layout ? node.layout : {};
    const isFlex = String(layout.display || '').toLowerCase() === 'flex';
    const flexDir = layout.flexDirection || 'row';
    const hasWrap = layout.flexWrap === 'wrap';

    const layoutMode = isFlex ? (hasWrap ? 'WRAP' : (flexDir === 'row' ? 'HORIZONTAL' : 'VERTICAL')) : 'NONE';
    const mainAxis = (flexDir === 'row') ? 'width' : 'height';
    const crossAxis = (flexDir === 'row') ? 'height' : 'width';

    function mapJcToFigma(v: string) {
        if (!v) return 'MIN';
        if (v === 'flex-start') return 'MIN';
        if (v === 'center') return 'CENTER';
        if (v === 'flex-end') return 'MAX';
        if (v === 'space-between') return 'SPACE_BETWEEN';
        return 'MIN';
    }
    function mapAiToFigma(v: string) {
        if (!v) return 'MIN';
        if (v === 'flex-start') return 'MIN';
        if (v === 'center') return 'CENTER';
        if (v === 'flex-end') return 'MAX';
        if (v === 'stretch') return 'STRETCH';
        if (v === 'baseline') return 'BASELINE';
        return 'MIN';
    }
    const padding = layout.padding || { t: 0, r: 0, b: 0, l: 0 };
    const jc = layout.justifyContent;
    const ai = layout.alignItems;
    const gap = typeof layout.gap === 'number' ? layout.gap : 0;

    return {
        title: t('translations.properties.sections.layout'),
        type: 'layout',
        data: {
            w: typeof dims.w === 'number' ? Number(dims.w).toFixed(0) : '',
            h: typeof dims.h === 'number' ? Number(dims.h).toFixed(0) : '',
            layoutMode,
            hasAutoLayout: isFlex,
            primaryAxisSizingMode: (isFlex && layout[mainAxis] === 'auto') ? 'AUTO' : 'FIXED',
            counterAxisSizingMode: (isFlex && layout[crossAxis] === 'auto') ? 'AUTO' : 'FIXED',
            primaryAxisAlignItems: mapJcToFigma(jc),
            counterAxisAlignItems: mapAiToFigma(ai),
            itemSpacing: gap,
            paddingLeft: padding.l || 0,
            paddingRight: padding.r || 0,
            paddingTop: padding.t || 0,
            paddingBottom: padding.b || 0,
            clipContent: String(layout.overflow || 'visible') === 'hidden'
        }
    };
}

function extractAppearanceSection(node: Node, t: TFunction): PropertySection {
    const opacityRaw = node?.style?.raw?.opacity;
    const opacity = (opacityRaw !== undefined) ? Math.round(opacityRaw * 100) : 100;
    let cornerRadius = '';
    try {
        const fromCss = parseCornerRadiusFromCss(node?.style?.boxCss || '');
        if (fromCss) cornerRadius = fromCss;
    } catch { }
    if (!cornerRadius && node?.style?.raw && node.style.raw.radii) {
        const r = node.style.raw.radii;
        if (typeof r.uniform === 'number') cornerRadius = String(r.uniform);
        else if (Array.isArray(r.corners)) cornerRadius = r.corners.map((v: any) => (v ?? 0)).join(' ');
    }
    return {
        title: t('translations.properties.sections.appearance'),
        type: 'appearance',
        data: {
            opacity,
            cornerRadius
        }
    };
}

function extractFillSection(node: Node, t: TFunction): PropertySection {
    const fills: any[] = [];
    const rawStyle = node?.style?.raw;
    if (rawStyle?.fills && rawStyle.fills.length > 0) {
        fills.push(...rawStyle.fills.map((fill: any) => {
            if (fill.type === 'SOLID' && fill.color) {
                const c = formatColor(fill.color);
                const opacity = fill.opacity !== undefined ? Math.round(fill.opacity * 100) : 100;
                return {
                    type: 'SOLID',
                    hex: typeof c === 'object' ? c.hex : '',
                    rgba: typeof c === 'object' ? c.rgba : '',
                    opacity: opacity,
                    visible: fill.visible !== false
                };
            }
            return {
                type: fill.type,
                visible: fill.visible !== false
            };
        }));
    }

    return {
        title: t('translations.properties.sections.fill'),
        type: 'fill',
        data: { fills }
    };
}

function extractStrokeSection(node: Node, t: TFunction): PropertySection {
    const strokes: any[] = [];

    const rawStyle = node?.style?.raw;
    if (rawStyle?.strokes && rawStyle.strokes.length > 0) {
        strokes.push(...rawStyle.strokes.map((stroke: any) => {
            if (stroke.type === 'SOLID' && stroke.color) {
                const c = formatColor(stroke.color);
                const opacity = stroke.opacity !== undefined ? Math.round(stroke.opacity * 100) : 100;
                return {
                    type: 'SOLID',
                    hex: typeof c === 'object' ? c.hex : '',
                    rgba: typeof c === 'object' ? c.rgba : '',
                    opacity: opacity,
                    visible: stroke.visible !== false
                };
            }
            return {
                type: stroke.type,
                visible: stroke.visible !== false
            };
        }));
    }

    const strokeWeight = rawStyle?.strokeWeights?.t ?? 0;
    const strokeAlign = rawStyle?.strokeAlign ?? 'INSIDE';

    return {
        title: t('translations.properties.sections.stroke'),
        type: 'stroke',
        data: {
            strokes,
            strokeWeight,
            strokeAlign
        }
    };
}

function extractEffectsSection(node: Node, t: TFunction): PropertySection {
    const effects: any[] = [];
    const rawStyle = node?.style?.raw;
    if (rawStyle?.effects && rawStyle.effects.length > 0) {
        effects.push(...rawStyle.effects.map((effect: any) => ({
            type: effect.type,
            visible: effect.visible !== false
        })));
    }
    return {
        title: t('translations.properties.sections.effects'),
        type: 'effects',
        data: { effects }
    };
}

function extractRenderBoundsSection(node: Node, t: TFunction): PropertySection | null {
    const rb = getRenderBounds(node);
    if (!rb) return null;

    return {
        title: t('translations.properties.sections.renderBounds'),
        rows: [
            { label: 'Width', value: `${rb.w.toFixed(2)}px` },
            { label: 'Height', value: `${rb.h.toFixed(2)}px` },
            { label: 'X', value: `${rb.x.toFixed(2)}px` },
            { label: 'Y', value: `${rb.y.toFixed(2)}px` }
        ]
    };
}

function extractAutoLayoutSection(node: Node, t: TFunction): PropertySection[] {
    const { layout, child } = getAutoLayout(node);
    const sections: PropertySection[] = [];

    if (layout) {
        const rows = [{ label: 'Mode', value: layout.layoutMode }];
        if (layout.itemSpacing !== undefined) rows.push({ label: 'Spacing', value: `${layout.itemSpacing}px` });
        if (layout.paddingLeft !== undefined || layout.paddingTop !== undefined) {
            const pt = layout.paddingTop ?? 0;
            const pr = layout.paddingRight ?? 0;
            const pb = layout.paddingBottom ?? 0;
            const pl = layout.paddingLeft ?? 0;
            rows.push({ label: 'Padding', value: `${pt} ${pr} ${pb} ${pl}` });
        }
        if (layout.primaryAxisSizingMode) rows.push({ label: 'Primary Sizing', value: layout.primaryAxisSizingMode });
        if (layout.counterAxisSizingMode) rows.push({ label: 'Counter Sizing', value: layout.counterAxisSizingMode });
        if (layout.primaryAxisAlignItems) rows.push({ label: 'Primary Align', value: layout.primaryAxisAlignItems });
        if (layout.counterAxisAlignItems) rows.push({ label: 'Counter Align', value: layout.counterAxisAlignItems });
        if (layout.layoutWrap) rows.push({ label: 'Wrap', value: layout.layoutWrap });
        if (layout.counterAxisAlignContent) rows.push({ label: 'Align Content', value: layout.counterAxisAlignContent });
        if (layout.counterAxisSpacing !== undefined && layout.counterAxisSpacing !== null) {
            rows.push({ label: 'Counter Spacing', value: `${layout.counterAxisSpacing}px` });
        }
        sections.push({ title: t('translations.properties.sections.autoLayout'), rows });
    }

    if (child) {
        const rows = [];
        if (child.layoutAlign) rows.push({ label: 'Align', value: child.layoutAlign });
        if (child.layoutGrow !== undefined) rows.push({ label: 'Grow', value: String(child.layoutGrow) });
        if (child.layoutPositioning) rows.push({ label: 'Positioning', value: child.layoutPositioning });
        if (rows.length) sections.push({ title: t('translations.properties.sections.layoutChild'), rows });
    }

    return sections;
}

function extractTextSection(node: Node, t: TFunction): PropertySection | null {
    if (!node || !node.text) return null;

    const text = node.text;
    const rows = [];

    if (text.characters) {
        const preview = text.characters.length > 30
            ? text.characters.slice(0, 30) + '...'
            : text.characters;
        rows.push({ label: 'Content', value: preview });
    }

    if (text.textAutoResize) {
        rows.push({ label: 'Auto Resize', value: text.textAutoResize });
    }

    if (text.textAlignHorizontal) {
        rows.push({ label: 'Align H', value: text.textAlignHorizontal });
    }
    if (text.textAlignVertical) {
        rows.push({ label: 'Align V', value: text.textAlignVertical });
    }

    if (text.paragraphIndent) {
        rows.push({ label: 'Indent', value: `${text.paragraphIndent}px` });
    }
    if (text.paragraphSpacing) {
        rows.push({ label: 'P Spacing', value: `${text.paragraphSpacing}px` });
    }

    return rows.length > 0 ? { title: t('translations.properties.sections.text'), rows } : null;
}

async function extractTextStylesSection(node: Node, t: TFunction): Promise<PropertySection | null> {
    if (!node || !node.text || !Array.isArray(node.text.segments)) return null;

    const segments = node.text.segments;
    if (segments.length === 0) return null;

    const rows: { label: string; value: string; html?: boolean }[] = [];

    const fonts = new Map();
    for (const seg of segments) {
        if (seg.fontName && seg.fontName.family) {
            const style = seg.fontName.style ?? 'Regular';
            const key = `${seg.fontName.family}|${style}`;
            if (!fonts.has(key)) {
                const weight = seg.fontWeight ?? 400;
                fonts.set(key, {
                    family: seg.fontName.family,
                    style,
                    weight
                });
            }
        }
    }

    for (const [key, font] of fonts) {
        // Simplified font check - assuming available for now or implementing check later
        const displayName = `${font.family} ${font.style}`;
        rows.push({ label: 'Font', value: displayName });
    }

    const weights = new Set();
    for (const seg of segments) {
        if (typeof seg.fontWeight === 'number') {
            weights.add(seg.fontWeight);
        }
    }
    if (weights.size > 0) {
        const weightArray = Array.from(weights).sort((a: any, b: any) => a - b);
        rows.push({ label: 'Weight', value: weightArray.join(', ') });
    }

    const sizes = new Set();
    for (const seg of segments) {
        if (typeof seg.fontSize === 'number') {
            sizes.add(seg.fontSize);
        }
    }
    if (sizes.size > 0) {
        const sizeStr = Array.from(sizes).sort((a: any, b: any) => a - b).map(s => `${s}px`).join(', ');
        rows.push({ label: 'Size', value: sizeStr });
    }

    return rows.length > 0 ? { title: t('translations.properties.sections.typography'), rows } : null;
}

function extractChildrenSection(node: Node, t: TFunction): PropertySection | null {
    const kids = (node && node.content && node.content.type === 'children' && Array.isArray(node.content.nodes))
        ? node.content.nodes
        : null;
    if (kids && kids.length > 0) {
        return { title: t('translations.properties.sections.children'), rows: [{ label: 'Count', value: String(kids.length) }] };
    }
    return null;
}

export async function extractProperties(node: Node, t: TFunction): Promise<PropertySection[]> {
    const sections = [
        extractPositionSection(node, t),
        extractLayoutSection(node, t),
        extractAppearanceSection(node, t),
        extractFillSection(node, t),
        extractStrokeSection(node, t),
        extractEffectsSection(node, t),
        extractRenderBoundsSection(node, t),
        // extractFillsSection(node), // Redundant with extractFillSection
        ...extractAutoLayoutSection(node, t),
        extractTextSection(node, t),
        await extractTextStylesSection(node, t),
        extractChildrenSection(node, t)
    ].filter(Boolean) as PropertySection[];
    return sections;
}
