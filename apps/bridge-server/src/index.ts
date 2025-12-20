import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { exec, spawn, ChildProcess } from 'child_process';
import { processBatch as processImageBatch, ensureUploadsDir, listMissing } from './imageService';
import type { ImageItem } from './imageService';
import { figmaToHtml, normalizeComposition, compositionToIR, normalizeHtml } from 'figma-html-bridge';
import { UPLOAD_DIR } from './imageService';
import * as SvgService from './svgService';
import { warmupChineseFontsMapping, extractFontsFromComposition } from './utils/fonts';
import { getCacheStats, clearCache } from './cacheService';
import { createLogger, listLogFiles, readTail } from './utils/logger';
import { formatCss, formatHtml } from './utils/format';
import { resolveFromWorkspace } from './utils/paths';
import { generateReact } from 'figma-html-bridge';
import * as ArchiveService from './archiveService';

const logger = createLogger('main');

function loadEnvFile() {
  const envPath = resolveFromWorkspace('.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const contents = fs.readFileSync(envPath, 'utf8');
    contents.split(/\r?\n/).forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) return;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    });
  } catch (error) {
    console.warn('[bridge-env] failed to load .env file', error);
  }
}

loadEnvFile();

const app = express();
const PORT = 7788;

const corsOptions: cors.CorsOptions = {
  origin: true,
  credentials: false,
};
app.use(cors(corsOptions));
app.options('*', cors({ ...corsOptions, preflightContinue: true }), (req, res) => {
  const wantsPrivate = String(req.get('Access-Control-Request-Private-Network') || '').toLowerCase() === 'true';
  if (wantsPrivate) {
    res.set('Access-Control-Allow-Private-Network', 'true');
  }
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  const reqHeaders = req.get('Access-Control-Request-Headers');
  if (reqHeaders) res.set('Access-Control-Allow-Headers', reqHeaders);
  const origin = req.get('Origin');
  if (origin) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.sendStatus(204);
});

app.use(express.json({ limit: '25mb' }));


app.use((req, res, next) => {
  const rid = Math.random().toString(36).slice(2, 8);
  (req as any).rid = rid;
  res.setHeader('X-Request-Id', rid);
  next();
});

const DEBUG_ENABLED = !['0', 'false', 'no'].includes(String(process.env.BRIDGE_DEBUG || '').toLowerCase());
const DEBUG_ROOT = resolveFromWorkspace('debug');
const DEBUG_LATEST = path.join(DEBUG_ROOT, 'logs');
const OUTPUT_DIR = resolveFromWorkspace('output', 'html-code');
const OUTPUT_ROOT = resolveFromWorkspace('output');
const SVGS_DIR = resolveFromWorkspace('temp', 'svgs');
const PREVIEW_ASSETS_DIR = resolveFromWorkspace('temp', 'preview');
const REACT_UI_DIST = resolveFromWorkspace('apps', 'preview-ui', 'dist');
const LOCALES_DIR = resolveFromWorkspace('locales');
const IMAGES_ROOT = resolveFromWorkspace('temp', 'images');
const FIXTURES_ROOT = resolveFromWorkspace('fixtures');

type PreviewData = {
  composition: any;
  ir: any;
  html: string;
  debugHtml: string;
  debugCss: string;
  baseWidth: number;
  baseHeight: number;
  // Optional: alternative HTML used for DSL compare views (no extra viewport padding).
  compareHtml?: string;
};
type PreviewState = PreviewData | null;

type SSEClient = { id: number; res: express.Response };
let clientSeq = 1;
const clients: SSEClient[] = [];
ensureUploadsDir();

function sseSend(event: string, data: any) {
  const payload = `event: ${event}\n` + `data: ${JSON.stringify(data)}\n\n`;
  clients.forEach(({ res }) => res.write(payload));
}

class PreviewManager {
  private state: PreviewState = null;
  getSnapshot(): PreviewState { return this.state; }
  update(preview: PreviewData) {
    this.state = preview;
    sseSend('composition', {
      composition: preview.composition,
      ir: preview.ir,
      html: preview.html,
      debugHtml: preview.debugHtml,
      debugCss: preview.debugCss,
      baseWidth: preview.baseWidth,
      baseHeight: preview.baseHeight,
      compareHtml: preview.compareHtml,
    });
  }
}
// 全局任务状态
let currentTask: { 
  type: string; 
  status: 'running' | 'idle'; 
  startTime?: number;
  message?: string;
} = { type: 'none', status: 'idle' };

const previewManager = new PreviewManager();

app.get('/api/task/status', (_req, res) => {
  res.json(currentTask);
});

app.post('/api/task/start', (req, res) => {
  currentTask = { 
    type: req.body.type || 'optimization', 
    status: 'running', 
    startTime: Date.now(),
    message: req.body.message
  };
  sseSend('task-status', currentTask);
  res.json({ success: true });
});

app.post('/api/task/stop', (req, res) => {
  currentTask = { type: 'none', status: 'idle' };
  sseSend('task-status', currentTask);
  res.json({ success: true });
});

import { acpRouter } from './acp';
app.use('/api/acp', acpRouter);

// MCP SSE for IDE integration (Antigravity, Cursor, VSCode)
import { createMcpRouter } from './mcp';
const mcpRouter = createMcpRouter(`http://localhost:${PORT}`);
app.use('/mcp', mcpRouter);

app.get('/health', (_req, res) => {
  res.status(200).send('ok');
});

app.post('/api/open', (req, res) => {
  const { target, type } = req.body; // target: path or url
  if (!target) {
    res.status(400).json({ error: 'Missing target' });
    return;
  }

  logger.info('[open] Requesting open', { target, type });

  // Resolve relative paths from workspace root
  let finalTarget = target;
  if (type === 'file' && !path.isAbsolute(target)) {
    finalTarget = resolveFromWorkspace(target);
  }

  // 特殊处理：如果是 React 预览 URL，则先确保服务启动
  if (type === 'url' && target.includes(':5188')) {
    logger.info('[open] React preview URL detected, ensuring server is running...');
    startReactPreviewServer().then(result => {
      if ('error' in result) {
        logger.error('[open] Failed to start React preview server', result.error);
      }
    });
  }

  // Use 'open' command (macOS compatible, generic enough for now)
  // For cross-platform, we might check process.platform
  let cmd = 'open';
  let args = [finalTarget];

  if (process.platform === 'win32') {
    cmd = 'cmd';
    args = ['/c', 'start', '', finalTarget];
  } else if (process.platform === 'linux') {
    cmd = 'xdg-open';
    args = [finalTarget];
  }

  // If type is file, we might want to ensure it resolves safely, but for a local dev tool, 
  // absolute paths are often needed.

  const child = spawn(cmd, args);

  child.on('error', (err) => {
    logger.error('[open] Failed to spawn open command', { error: err, finalTarget });
    res.status(500).json({ success: false, error: err.message });
  });

  // We don't wait for close because 'open' returns immediately usually
  res.json({ success: true, resolvedTarget: finalTarget });
});

app.get('/api/config', (_req, res) => {
  res.json({
    debugMode: DEBUG_ENABLED
  });
});

function ensureDebugDir() {
  if (!DEBUG_ENABLED) return;
  fs.rmSync(DEBUG_LATEST, { recursive: true, force: true });
  fs.mkdirSync(DEBUG_LATEST, { recursive: true });
}

function writeDebugJson(name: string, data: unknown) {
  if (!DEBUG_ENABLED) return;
  const filePath = path.join(DEBUG_LATEST, `${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeDebugHtml(name: string, html: string) {
  if (!DEBUG_ENABLED) return;
  const filePath = path.join(DEBUG_LATEST, `${name}.html`);
  fs.writeFileSync(filePath, html, 'utf8');
}

function buildHeadFontLinks(googleFontsUrl?: string | null, chineseFontsUrls?: string[]): string {
  const lines: string[] = [];
  const seenOrigins = new Set<string>();
  const seenHrefs = new Set<string>();
  if (googleFontsUrl) {
    if (!seenOrigins.has('https://fonts.googleapis.com')) {
      lines.push(`    <link rel="preconnect" href="https://fonts.googleapis.com">`);
      seenOrigins.add('https://fonts.googleapis.com');
    }
    if (!seenOrigins.has('https://fonts.gstatic.com')) {
      lines.push(`    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`);
      seenOrigins.add('https://fonts.gstatic.com');
    }
    if (!seenHrefs.has(googleFontsUrl)) {
      lines.push(`    <link href="${googleFontsUrl}" rel="stylesheet">`);
      seenHrefs.add(googleFontsUrl);
    }
  }
  if (Array.isArray(chineseFontsUrls)) {
    for (const href of chineseFontsUrls) {
      try {
        const origin = new URL(href).origin;
        if (!seenOrigins.has(origin)) {
          lines.push(`    <link rel="preconnect" href="${origin}">`);
          seenOrigins.add(origin);
        }
        if (!seenHrefs.has(href)) {
          lines.push(`    <link href="${href}" rel="stylesheet">`);
          seenHrefs.add(href);
        }
      } catch { }
    }
  }
  return lines.length ? lines.join('\n') + '\n' : '';
}

function injectHeadLinks(html: string, headLinks: string): string {
  if (!headLinks) return html;
  return html.replace(/<\/head>/i, headLinks + '</head>');
}

function writeDebugBinary(filename: string, data: Buffer) {
  if (!DEBUG_ENABLED) return;
  const filePath = path.join(DEBUG_LATEST, filename);
  fs.writeFileSync(filePath, data);
}

function writeDebugDataUrl(name: string, dataUrl: string) {
  if (!DEBUG_ENABLED) return;
  try {
    const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.*)$/);
    if (!m) return;
    const mime = m[1];
    const base64 = m[2];
    const buf = Buffer.from(base64, 'base64');
    const ext = mime === 'image/jpeg' ? 'jpg' : (mime === 'image/webp' ? 'webp' : 'png');
    writeDebugBinary(`${name}.${ext}`, buf);
  } catch { }
}

let globalSettings = {
  useOnlineFonts: true
};

let globalExportConfig: any = {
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

function ensureOutputDir() {
  try {
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    fs.mkdirSync(path.join(OUTPUT_DIR, 'images'), { recursive: true });
    fs.mkdirSync(path.join(OUTPUT_DIR, 'svgs'), { recursive: true });
  } catch (e) {
    // ignore: non-critical output dir preparation error; API will still respond
  }
}

function ensurePreviewAssetsDir() {
  try {
    fs.mkdirSync(PREVIEW_ASSETS_DIR, { recursive: true });
  } catch (e) {
    // ignore: non-critical preview assets dir preparation error
  }
}

function rewriteUploadsToImages(html: string): string {
  return html.replace(/\/uploads\/([a-zA-Z0-9_-]+)\.png/g, 'images/$1.png');
}

type Bounds = { width: number; height: number };
type Rect = { x: number; y: number; width: number; height: number };

function buildViewportWrapper(
  contentHtml: string,
  bounds: Bounds,
  renderUnion: Rect,
  padding: number,
  headLinks: string
): { html: string; viewportWidth: number; viewportHeight: number } {
  const minX = Math.min(0, renderUnion.x) - padding;
  const minY = Math.min(0, renderUnion.y) - padding;
  const maxX = Math.max(bounds.width, renderUnion.x + renderUnion.width) + padding;
  const maxY = Math.max(bounds.height, renderUnion.y + renderUnion.height) + padding;
  const viewportWidth = Math.ceil(maxX - minX);
  const viewportHeight = Math.ceil(maxY - minY);

  const viewportStyles = `
.viewport {
  position: relative;
  width: ${viewportWidth}px;
  min-height: max(${viewportHeight}px, 100vh);
  background: transparent;
  box-sizing: border-box;
  transform-origin: top left;
}
.view-offset {
  position: absolute;
  left: ${-minX}px;
  top: ${-minY}px;
  width: 100%;
  min-height: 100%;
  background: transparent;
  box-sizing: border-box;
}
.composition {
  position: relative;
  left: 0;
  top: 0;
  width: ${bounds.width}px;
  min-height: max(${bounds.height}px, 100vh);
  background: transparent;
  box-sizing: border-box;
}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>km-figma2code Preview</title>
${headLinks}    <base href="/">
    <link rel="stylesheet" href="/preview/styles.css?t=${Date.now()}"/>
    <style>${viewportStyles}</style>
  </head>
  <body>
    <div class="viewport">
      <div class="view-offset">
        <div class="composition" data-figma-render="1">
${contentHtml}
        </div>
      </div>
    </div>
  </body>
</html>`;

  return { html, viewportWidth, viewportHeight };
}

function writeOutputPackage(
  bodyHtml: string,
  cssText: string,
  headLinks: string,
  imageIds: string[],
  svgFiles: string[],
  baseWidth: number,
  baseHeight: number,
  exportConfig?: any
) {
  try {
    ensureOutputDir();

    // 复制图片资源
    for (const id of imageIds) {
      if (typeof id !== 'string') continue;
      const src = path.join(UPLOAD_DIR, `${id}.png`);
      if (fs.existsSync(src)) {
        const dst = path.join(OUTPUT_DIR, 'images', `${id}.png`);
        try {
          fs.copyFileSync(src, dst);
        } catch (e) {
          // ignore individual copy failures; continue others
        }
      }
    }

    // 复制 SVG 资源
    for (const name of svgFiles || []) {
      const src = path.join(SVGS_DIR, name);
      if (fs.existsSync(src)) {
        const dst = path.join(OUTPUT_DIR, 'svgs', name);
        try {
          fs.copyFileSync(src, dst);
        } catch (e) {
          // ignore individual copy failures; continue others
        }
      }
    }

    // 根据导出模式处理 CSS 和 HTML
    const mode = exportConfig?.mode || 'local';
    let finalCssText = cssText;
    let cssLinkTag = '    <link rel="stylesheet" href="styles.css"/>\n';
    let tailwindScript = '';

    if (mode === 'tailwind-cdn') {
      // tailwind-cdn 模式：注入 Tailwind CDN
      const tw = exportConfig?.tailwind || { version: 'v3', preflight: false };
      const cdnUrl = tw.cdnUrl || 'https://cdn.tailwindcss.com';
      const preflight = tw.preflight ?? false;

      tailwindScript = `    <script src="${cdnUrl}"></script>
    <script>
      tailwind.config = {
        corePlugins: { preflight: ${preflight} }
      };
    </script>\n`;

      const sizeKb = Buffer.byteLength(finalCssText, 'utf8') / 1024;
      logger.info('[output] Export mode: tailwind-cdn', { cdnUrl, preflight, cssSizeKb: Number(sizeKb.toFixed(2)) });
    } else {
      // local 模式：完整 CSS（默认）
      logger.info('[output] Export mode: local (full CSS)');
    }

    // 写入 CSS 文件
    const formattedCss = formatCss(finalCssText);
    fs.writeFileSync(path.join(OUTPUT_DIR, 'styles.css'), formattedCss, 'utf8');

    // 构建 HTML（增加viewport缩放支持）
    const viewportStyles = `
    html, body {
      margin: 0;
      padding: 0;
      width: 100vw;
      min-height: 100vh;
      overflow-x: hidden;
      overflow-y: auto;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      background: #f0f0f0;
    }
    .viewport {
      width: ${baseWidth}px;
      min-height: ${baseHeight}px;
      transform-origin: top center;
    }`;

    const viewportScript = `
    window.addEventListener('DOMContentLoaded', function() {
      var baseWidth = ${baseWidth};

      function fit() {
        var viewport = document.querySelector('.viewport');
        if (!viewport) return;

        var scale = window.innerWidth / baseWidth;

        viewport.style.transform = 'scale(' + scale + ')';
      }

      fit();
      window.addEventListener('resize', fit);
    });`;

    const wrappedBody = `<div class="viewport">\n${bodyHtml}\n    </div>`;

    let rawHtmlDoc = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Exported Content</title>
${headLinks}${tailwindScript}${cssLinkTag}    <style>${viewportStyles}</style>
  </head>
  <body>
${wrappedBody}
    <script>${viewportScript}</script>  
  </body>
</html>`;

    try {
      const post = normalizeHtml(rawHtmlDoc);
      if (post && post.html) rawHtmlDoc = post.html;
    } catch { }

    const htmlDoc = formatHtml(rawHtmlDoc);
    fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), htmlDoc, 'utf8');
    logger.info('Output package written', { path: 'output/index.html', mode });
  } catch (e) {
    // ignore: output package write failure will be surfaced via API usage
  }
}

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const id = clientSeq++;
  clients.push({ id, res });

  res.write(`event: ready\n`);
  const cur = previewManager.getSnapshot();
  const snap = cur ? {
    latestComposition: cur.composition,
    latestIr: cur.ir,
    latestHtml: cur.html,
    latestDebugHtml: cur.debugHtml,
    latestDebugCss: cur.debugCss,
    latestBaseWidth: cur.baseWidth,
    latestBaseHeight: cur.baseHeight,
    latestCompareHtml: cur.compareHtml,
  } : {};
  res.write(`data: ${JSON.stringify(snap)}\n\n`);

  req.on('close', () => {
    const idx = clients.findIndex(c => c.id === id);
    if (idx >= 0) clients.splice(idx, 1);
  });
});

app.post('/api/images/batch', (req, res) => {
  type ImageBatchBody = { items?: unknown[] } | null;
  const body = req.body as ImageBatchBody;
  const items = (Array.isArray(body?.items) ? (body!.items as unknown[]) : []) as ImageItem[];
  if (!items.length) {
    res.status(400).json({ success: false, error: 'Missing items' });
    return;
  }
  try {
    const result = processImageBatch(items);
    if (result.failed.length && result.saved === 0) {
      res.status(500).json({ success: false, ...result });
    } else {
      res.json({ success: true, ...result });
    }
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/images/check', (req, res) => {
  type CheckBody = { ids?: unknown[] } | null;
  const body = req.body as CheckBody;
  const rawIds = Array.isArray(body?.ids) ? (body!.ids as unknown[]) : [];
  const ids = rawIds.filter((x): x is string => typeof x === 'string');
  if (!ids.length) {
    res.status(400).json({ success: false, error: 'Missing ids' });
    return;
  }
  try {
    const missing = listMissing(ids);
    res.json({ success: true, missing });
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/svgs/check', (req, res) => {
  type CheckBody = { ids?: unknown[] } | null;
  const body = req.body as CheckBody;
  const rawIds = Array.isArray(body?.ids) ? (body!.ids as unknown[]) : [];
  const ids = rawIds.filter((x): x is string => typeof x === 'string');
  if (!ids.length) {
    res.status(400).json({ success: false, error: 'Missing ids' });
    return;
  }
  try {
    const missing = SvgService.listMissing(ids);
    res.json({ success: true, missing });
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/svgs/batch', (req, res) => {
  type SvgBatchBody = { items?: unknown[] } | null;
  const body = req.body as SvgBatchBody;
  const items = (Array.isArray(body?.items) ? (body!.items as unknown[]) : []) as Array<{ id: string; data: string }>;
  if (!items.length) {
    res.status(400).json({ success: false, error: 'Missing items' });
    return;
  }
  try {
    const result = SvgService.processBatch(items);
    if (result.failed.length && result.saved === 0) {
      res.status(500).json({ success: false, ...result });
    } else {
      res.json({ success: true, ...result });
    }
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/settings', (req, res) => {
  try {
    const settings = req.body || {};
    if (typeof settings.useOnlineFonts === 'boolean') {
      globalSettings.useOnlineFonts = settings.useOnlineFonts;
    }
    res.json({ success: true, settings: globalSettings });
  } catch (e: any) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.get('/api/export/config', (_req, res) => {
  res.json(globalExportConfig);
});

app.post('/api/export/config', (req, res) => {
  try {
    const config = req.body || {};

    // 合并配置
    if (config.mode) globalExportConfig.mode = config.mode;
    if (config.classExtension) globalExportConfig.classExtension = config.classExtension;

    if (config.units) {
      globalExportConfig.units = {
        ...globalExportConfig.units,
        ...config.units,
        // convertInline 始终为 false（Epic4 约束）
        convertInline: false
      };
    }

    if (config.tailwind) {
      globalExportConfig.tailwind = {
        ...globalExportConfig.tailwind,
        ...config.tailwind
      };
    }

    if (config.layout) {
      globalExportConfig.layout = {
        ...globalExportConfig.layout,
        ...config.layout
      };
    }

    logger.info('[export-config] Updated', { config: globalExportConfig });
    res.json({ success: true, config: globalExportConfig });
  } catch (e: any) {
    res.status(400).json({ error: String(e?.message || e) });
  }
});

app.post('/api/export/rebuild', async (req, res) => {
  try {
    // 使用请求中的配置或全局配置
    const exportConfig = req.body?.exportConfig || globalExportConfig;

    // 获取缓存的预览数据
    const cached = previewManager.getSnapshot();
    if (!cached || !cached.composition) {
      res.status(400).json({ success: false, error: 'No cached composition available. Please export from Figma first.' });
      return;
    }

    logger.info('[rebuild] Rebuilding output with new config', {
      mode: exportConfig?.mode,
      units: exportConfig?.units
    });

    // 重新调用 figmaToHtml 生成新的 output
    const composition = cached.composition;
    const result = await figmaToHtml({ composition }, {
      assetUrlProvider: (id, type, data) => {
        if (type === 'image') return `images/${id}.png`;
        if (type === 'svg' && data) {
          const encoded = Buffer.from(data).toString('base64');
          return `data:image/svg+xml;base64,${encoded}`;
        }
        return `svgs/${id}`;
      },
      debugEnabled: false,
      exportConfig: exportConfig
    });

    // 重新构建字体链接
    const fc = extractFontsFromComposition(composition);
    const googleFontsUrl = globalSettings.useOnlineFonts ? fc.getGoogleFontsUrl() : null;
    const chineseFontsUrls = globalSettings.useOnlineFonts ? fc.getChineseFontsUrls() : [];
    const headLinks = buildHeadFontLinks(googleFontsUrl, chineseFontsUrls);

    // 获取资产列表
    const images = Array.isArray(result.assets?.images) ? result.assets.images : [];
    const svgs = Array.isArray(result.assets?.svgs) ? result.assets.svgs : [];
    const baseWidth = result.content.baseWidth || cached.baseWidth;
    const baseHeight = result.content.baseHeight || cached.baseHeight;

    // 重新写入 output
    writeOutputPackage(
      result.content.bodyHtml,
      result.content.cssText,
      headLinks,
      images,
      svgs,
      baseWidth,
      baseHeight,
      exportConfig
    );

    logger.info('[rebuild] Output rebuilt successfully');
    res.json({ success: true, message: 'Output rebuilt with new export config' });
  } catch (e: any) {
    logger.error('[rebuild] Failed to rebuild output', { error: e });
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.get('/api/cache/stats', (_req, res) => {
  try {
    const stats = getCacheStats();
    res.json(stats);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/cache/clear', (_req, res) => {
  try {
    const result = clearCache();
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/languages', (_req, res) => {
  try {
    if (!fs.existsSync(LOCALES_DIR)) {
      return res.json([]);
    }

    const files = fs.readdirSync(LOCALES_DIR);
    const languages = [];

    for (const file of files) {
      if (file.endsWith('.json')) {
        try {
          const filePath = path.join(LOCALES_DIR, file);
          const content = fs.readFileSync(filePath, 'utf8');
          const lang = JSON.parse(content);
          if (lang.code && lang.name) {
            languages.push({ code: lang.code, name: lang.name });
          }
        } catch (e) { /* ignore parse error; skip file */ }
      }
    }

    res.json(languages);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.get('/api/languages/:code', (req, res) => {
  try {
    const code = req.params.code;
    if (!code || !/^[a-z]{2}(-[A-Z]{2})?$/.test(code)) {
      return res.status(400).json({ error: 'Invalid language code' });
    }

    const filePath = path.join(LOCALES_DIR, `${code}.json`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Language not found' });
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const lang = JSON.parse(content);
    res.json(lang);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/composition', async (req, res) => {
  const originalPayload = req.body ?? null;
  const composition = originalPayload?.composition ?? null;
  // 优先使用请求中的 exportConfig，否则使用服务器端存储的全局配置
  const exportConfig = originalPayload?.exportConfig ?? globalExportConfig;

  logger.info('[composition] Processing with export config', {
    mode: exportConfig?.mode,
    units: exportConfig?.units,
    fromRequest: !!originalPayload?.exportConfig
  });

  if (!composition) {
    res.status(400).json({ error: 'composition payload missing' });
    return;
  }

  if (DEBUG_ENABLED) {
    try {
      ensureDebugDir();
      const cleanPayload = originalPayload?.composition ?? originalPayload;
      if (cleanPayload !== undefined) writeDebugJson('original', cleanPayload);
      const fr = originalPayload && (originalPayload as any).figmaRender;
      const pp = originalPayload && (originalPayload as any).pluginPreview;
      const snap = (fr && typeof fr === 'object') ? fr : ((pp && typeof pp === 'object') ? pp : null);
      if (snap) {
        if (typeof (snap as any).dataUrl === 'string') {
          writeDebugDataUrl('figma-render', (snap as any).dataUrl);
        } else if (typeof (snap as any).base64 === 'string') {
          const buf = Buffer.from((snap as any).base64, 'base64');
          writeDebugBinary('figma-render.png', buf);
        }
      }
    } catch (e) { /* ignore debug write failures */ }
  }

  let renderRes: { html: string; baseWidth: number; baseHeight: number; renderUnion: any; debugHtml: string; debugCss: string };
  let lastResult: any;
  let irResult: { nodes: any[]; fontMeta?: any } | null = null;
  let compareHtml: string | undefined;
  // Fonts: compute once and reuse for preview + export
  let googleFontsUrl: string | null = null;
  let chineseFontsUrls: string[] = [];
  try {
    normalizeComposition(composition);
    if (DEBUG_ENABLED) {
      try {
        writeDebugJson('composition', composition);
      } catch (e) {
        console.error('[Debug] Failed to write composition.json:', e);
      }
    }

    const fc = extractFontsFromComposition(composition);
    googleFontsUrl = globalSettings.useOnlineFonts ? fc.getGoogleFontsUrl() : null;
    chineseFontsUrls = globalSettings.useOnlineFonts ? fc.getChineseFontsUrls() : [];

    // Build IR for sidebar/properties (keep structure used by frontend; include fontMeta for font preloading)
    try {
      const ir = compositionToIR(composition as any);
      irResult = { nodes: ir.nodes, fontMeta: ir.fontMeta };
      if (DEBUG_ENABLED) {
        try {
          writeDebugJson('ir', { nodes: ir.nodes, fontMeta: ir.fontMeta });
        } catch (e) {
          console.error('[Debug] Failed to write ir.json:', e);
        }
      }
    } catch (e) {
      console.error('[IR] Generation failed; sidebar tree may be empty:', e);
    }

    const result = await figmaToHtml({ composition }, {
      assetUrlProvider: (id, type, data) => {
        if (type === 'image') return `images/${id}.png`;
        if (type === 'svg' && data) {
          const encoded = Buffer.from(data).toString('base64');
          return `data:image/svg+xml;base64,${encoded}`;
        }
        return `svgs/${id}`;
      },
      debugEnabled: true,
      // 传递完整的 exportConfig 而不仅仅是 mode
      exportConfig: exportConfig
    });
    lastResult = result;
    try {
      ensurePreviewAssetsDir();
      fs.writeFileSync(path.join(PREVIEW_ASSETS_DIR, 'styles.css'), result.cssText, 'utf8');
    } catch (e) {
      // ignore preview styles write failure
    }
    const headLinks = buildHeadFontLinks(googleFontsUrl, chineseFontsUrls);

    // Host-level viewport/composition wrappers: core pipeline now returns content-only HTML.
    const bounds = composition.bounds;
    const renderUnion = result.renderUnion;

    // Preview viewport (with 4px padding for debug overlay)
    const previewWrapper = buildViewportWrapper(result.html, bounds, renderUnion, 4, headLinks);

    // Compare viewport (no padding for pixel-perfect comparison)
    const compareWrapper = buildViewportWrapper(result.html, bounds, renderUnion, 0, headLinks);
    compareHtml = compareWrapper.html;

    renderRes = {
      html: previewWrapper.html,
      baseWidth: previewWrapper.viewportWidth,
      baseHeight: previewWrapper.viewportHeight,
      renderUnion: result.renderUnion,
      debugHtml: result.debugHtml,
      debugCss: result.debugCss
    };
    if (DEBUG_ENABLED) {
      try {
        if (renderRes.html) writeDebugHtml('render.before', renderRes.html);
        if (renderRes.debugHtml) writeDebugHtml('debug-overlay', renderRes.debugHtml);
      } catch { }
    }
  } catch (error: any) {
    res.status(400).json({ error: error?.message || 'failed to render composition' });
    return;
  }

  const post = normalizeHtml(renderRes.html);

  try {
    // 生成导出内容
    const headLinks2 = buildHeadFontLinks(googleFontsUrl, chineseFontsUrls);
    const images = Array.isArray((lastResult as any)?.assets?.images) ? (lastResult as any).assets.images : [];
    const svgs = Array.isArray((lastResult as any)?.assets?.svgs) ? (lastResult as any).assets.svgs : [];
    const baseWidth = (lastResult.content as any).baseWidth || renderRes.baseWidth;
    const baseHeight = (lastResult.content as any).baseHeight || renderRes.baseHeight;

    writeOutputPackage(
      lastResult.content.bodyHtml,
      lastResult.content.cssText,
      headLinks2,
      images,
      svgs,
      baseWidth,
      baseHeight,
      exportConfig
    );
  } catch (e) {
    // ignore content build failure
  }

  // Save figma-render.png to output/ (after writeOutputPackage to avoid being deleted)
  try {
    const fr = originalPayload && (originalPayload as any).figmaRender;
    const pp = originalPayload && (originalPayload as any).pluginPreview;
    const snap = (fr && typeof fr === 'object') ? fr : ((pp && typeof pp === 'object') ? pp : null);
    if (snap) {
      let buf: Buffer | null = null;
      if (typeof (snap as any).dataUrl === 'string') {
        const m = String((snap as any).dataUrl || '').match(/^data:([^;]+);base64,(.*)$/);
        if (m && m[2]) {
          buf = Buffer.from(m[2], 'base64');
        }
      } else if (typeof (snap as any).base64 === 'string') {
        buf = Buffer.from((snap as any).base64, 'base64');
      }
      if (buf) {
        fs.writeFileSync(path.join(OUTPUT_ROOT, 'figma-render.png'), buf);
        logger.info('[composition] Saved figma-render.png to output/');
      }
    }
  } catch (e) { /* ignore figma-render save failure */ }

  if (DEBUG_ENABLED) {
    try {
      writeDebugHtml('render.after', post.html);
      // omit runtime logging of post-processing; data remains available in report
    } catch { }
  }

  // Auto-generate React code for sync
  try {
    const inputPath = path.join(OUTPUT_DIR, 'index.html');
    // Use 'project' mode to generate to output/react-code for API access
    const resolvedOutputPath = REACT_OUTPUT_DIR;

    logger.info('[composition] Auto-generating React code...');
    await generateReact({
      inputPath,
      outputPath: resolvedOutputPath,
      mode: 'project'
    });
    logger.info('[composition] Auto-generation complete');

    // Notify clients via SSE if available?
    // previewManager.update might already do this for HTML, but maybe we need a specific event for React?
    // Typically previewManager emits 'update' event. Frontend refetches HTML.
    // We might need to ensure frontend ALSO refetches React code on 'update'.
  } catch (e) {
    logger.error('[composition] Auto-generation failed', e);
  }

  // Update preview manager (notifies clients via SSE) AFTER React generation is done
  // This ensures frontend fetching React code gets the new version
  previewManager.update({
    composition,
    ir: irResult || undefined,
    html: post.html,
    debugHtml: renderRes.debugHtml,
    debugCss: renderRes.debugCss,
    baseWidth: renderRes.baseWidth,
    baseHeight: renderRes.baseHeight,
    compareHtml,
  });

  res.status(204).end();
});

app.post('/api/debug/html-render', (req, res) => {
  if (!DEBUG_ENABLED) {
    res.status(200).json({ success: true, skipped: true });
    return;
  }
  try {
    const body = req.body || {};
    const hr = body && body.htmlRender ? body.htmlRender : null;
    const dataUrl = typeof (hr && hr.dataUrl) === 'string' ? hr.dataUrl : (typeof body.dataUrl === 'string' ? body.dataUrl : '');
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      res.status(400).json({ success: false, error: 'htmlRender.dataUrl required' });
      return;
    }
    writeDebugDataUrl('html-render', dataUrl);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/debug/snapshot', (req, res) => {
  if (!DEBUG_ENABLED) {
    res.status(200).json({ success: true, skipped: true });
    return;
  }
  try {
    const body = req.body || {};
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      res.status(400).json({ success: false, error: 'dataUrl required' });
      return;
    }
    writeDebugDataUrl('html-render', dataUrl);
    res.json({ success: true, legacy: true });
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

// removed /api/debug/* routes per request: no runtime logging nor log endpoints

app.get('/api/files', (_req, res) => {
  try {
    if (!fs.existsSync(OUTPUT_DIR)) {
      return res.json([]);
    }

    const files: any[] = [];

    const entries = fs.readdirSync(OUTPUT_DIR, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (['.html', '.css', '.json'].includes(ext)) {
          files.push({
            name: entry.name,
            path: `output/${entry.name}`,
            type: ext.slice(1)
          });
        }
      }
    }

    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Failed to list files' });
  }
});

app.get('/api/files/:filename', (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(OUTPUT_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const content = fs.readFileSync(filePath, 'utf8');
    res.json({ content, filename });
  } catch (error) {
    res.status(500).json({ error: 'Failed to read file' });
  }
});

app.post('/api/open-directory', (req, res) => {
  try {
    const { filePath: requestPath } = req.body;
    if (!requestPath) {
      return res.status(400).json({ error: 'File path is required' });
    }

    const filename = path.basename(requestPath);
    const fullPath = path.join(OUTPUT_DIR, filename);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    let command: string;
    const platform = process.platform;

    if (platform === 'darwin') {
      command = `open -R "${fullPath}"`;
    } else if (platform === 'win32') {
      command = `explorer /select,"${fullPath.replace(/\//g, '\\')}"`;
    } else {
      command = `xdg-open "${OUTPUT_DIR}"`;
    }

    exec(command, (error) => {
      if (error) {
        return res.status(500).json({ error: 'Failed to open directory' });
      }
      res.json({ success: true });
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to open directory' });
  }
});


app.get('/api/languages', (_req, res) => {
  try {
    if (!fs.existsSync(LOCALES_DIR)) {
      return res.json([]);
    }
    const entries = fs.readdirSync(LOCALES_DIR, { withFileTypes: true });
    const langs = entries
      .filter(e => e.isFile() && e.name.endsWith('.json'))
      .map(e => {
        try {
          const full = path.join(LOCALES_DIR, e.name);
          const raw = fs.readFileSync(full, 'utf8');
          const obj = JSON.parse(raw);
          const code = (obj && obj.code) || e.name.replace(/\.json$/, '');
          const name = (obj && obj.name) || code;
          return { code, name };
        } catch { return null; }
      })
      .filter(Boolean);
    res.json(langs);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});


app.get('/api/languages/:code', (req, res) => {
  try {
    const code = String(req.params.code || '').toLowerCase();
    const file = path.join(LOCALES_DIR, `${code}.json`);
    if (!fs.existsSync(file)) {
      return res.status(404).json({ error: 'Language not found' });
    }
    const raw = fs.readFileSync(file, 'utf8');
    const obj = JSON.parse(raw);
    res.json(obj);
  } catch (e: any) {
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/generate', async (req, res) => {
  const { mode = 'component', outputPath } = req.body || {};

  try {
    const inputPath = path.join(OUTPUT_DIR, 'index.html');
    if (!fs.existsSync(inputPath)) {
      res.status(400).json({ success: false, error: 'No output/index.html found. Please preview content first.' });
      return;
    }

    let resolvedOutputPath: string;
    if (outputPath) {
      // Treat as relative to workspace root if relative
      resolvedOutputPath = path.isAbsolute(outputPath) ? outputPath : resolveFromWorkspace(outputPath);
    } else {
      // Defaults
      if (mode === 'project') {
        resolvedOutputPath = resolveFromWorkspace('output/react-code');
      } else {
        resolvedOutputPath = resolveFromWorkspace('src', 'generated', 'PageRaw.tsx');
      }
    }

    logger.info('[generate] Starting generation', { mode, inputPath, resolvedOutputPath });

    await generateReact({
      inputPath,
      outputPath: resolvedOutputPath,
      mode: mode as 'component' | 'project'
    });

    res.json({ success: true, path: resolvedOutputPath });
  } catch (e: any) {
    logger.error('[generate] Failed', e);
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), display-capture=(), clipboard-write=(self)');
  next();
});
app.use('/images', express.static(IMAGES_ROOT));
app.use('/svgs', express.static(SVGS_DIR));
app.use('/preview', express.static(PREVIEW_ASSETS_DIR));
app.use('/fixtures', express.static(FIXTURES_ROOT));

// Special route for figma-render.png in output root directory
app.all('/output/figma-render.png', (req, res) => {
  const filePath = path.join(OUTPUT_ROOT, 'figma-render.png');
  logger.info(`[figma-render] Request received: ${req.method} ${req.url}`);
  if (fs.existsSync(filePath)) {
    if (req.method === 'HEAD') {
      res.status(200).end();
    } else {
      res.sendFile(filePath);
    }
  } else {
    logger.warn(`[figma-render] File not found at ${filePath}`);
    res.status(404).send('figma-render.png not found');
  }
});

// Serve archive static files
app.use('/archives', express.static(ArchiveService.ARCHIVES_ROOT));

// Archive API routes
app.get('/api/archives', async (_req, res) => {
  try {
    const archives = await ArchiveService.listArchives();
    res.json(archives);
  } catch (error: any) {
    logger.error('[archives] Failed to list', error);
    res.status(500).json({ error: 'Failed to list archives' });
  }
});

app.post('/api/archive', async (req, res) => {
  try {
    const { name, note } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const result = await ArchiveService.createArchive(name.trim(), note?.trim());
    res.json({ success: true, id: result.id, path: result.path });
  } catch (error: any) {
    logger.error('[archive] Failed to create', error);
    res.status(500).json({ error: 'Failed to create archive' });
  }
});

app.get('/api/archive/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const archive = await ArchiveService.getArchive(id);
    if (!archive) {
      return res.status(404).json({ error: 'Archive not found' });
    }
    res.json(archive);
  } catch (error: any) {
    logger.error('[archive] Failed to get', error);
    res.status(500).json({ error: 'Failed to get archive' });
  }
});

app.post('/api/archive/:id/load', async (req, res) => {
  try {
    const { id } = req.params;
    const success = await ArchiveService.loadArchiveToWorkspace(id);
    if (!success) {
      return res.status(404).json({ error: 'Archive not found' });
    }
    res.json({ success: true });
  } catch (error: any) {
    logger.error('[archive] Failed to load', error);
    res.status(500).json({ error: 'Failed to load archive' });
  }
});

app.delete('/api/archive/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const success = await ArchiveService.deleteArchive(id);
    if (!success) {
      return res.status(404).json({ error: 'Archive not found' });
    }
    res.json({ success: true });
  } catch (error: any) {
    logger.error('[archive] Failed to delete', error);
    res.status(500).json({ error: 'Failed to delete archive' });
  }
});

// Serve HTML output files
app.use('/output', express.static(OUTPUT_DIR));

// Serve React UI
app.use('/', express.static(REACT_UI_DIST, { extensions: ['html'] }));

app.get('*', (req, res, next) => {
  const p = String(req.path || '').toLowerCase();
  if (p.startsWith('/api') || p.startsWith('/preview') || p.startsWith('/images') || p.startsWith('/svgs') || p.startsWith('/fixtures') || p.startsWith('/output')) {
    return next();
  }
  const indexPath = path.join(REACT_UI_DIST, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Not Found');
  }
});

const REACT_OUTPUT_DIR = resolveFromWorkspace('output/react-code');
app.use('/output/react-code', express.static(REACT_OUTPUT_DIR));

app.get('/api/project-files', (_req, res) => {
  try {
    if (!fs.existsSync(REACT_OUTPUT_DIR)) {
      return res.json([]);
    }

    const files: any[] = [];

    // Recursive walker function
    function walk(dir: string, base: string) {
      const list = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of list) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = path.join(base, entry.name);

        if (entry.isDirectory()) {
          if (entry.name !== 'node_modules' && entry.name !== '.git') {
            walk(fullPath, relativePath);
          }
        } else {
          const ext = path.extname(entry.name).toLowerCase();
          if (['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json'].includes(ext)) {
            files.push({
              name: relativePath, // Use relative path as name
              path: `output/react-code/${relativePath}`,
              type: ext.slice(1)
            });
          }
        }
      }
    }

    walk(REACT_OUTPUT_DIR, '');
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Failed to list project files' });
  }
});

app.get('/api/project-files/*', (req, res) => {
  try {
    const filename = (req.params as any)[0]; // Capture wildcard
    const filePath = path.join(REACT_OUTPUT_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const content = fs.readFileSync(filePath, 'utf8');
    res.json({ content, filename });
  } catch (error) {
    res.status(500).json({ error: 'Failed to read file' });
  }
});

// React Preview Server Management
let reactPreviewProcess: ChildProcess | null = null;
let reactPreviewPort: number | null = null;
let reactPreviewStatus: 'stopped' | 'starting' | 'running' | 'error' = 'stopped';
let reactPreviewError: string | null = null;

function killProcessOnPort(port: number): Promise<void> {
  return new Promise((resolve) => {
    // macOS/Linux: lsof -ti:port | xargs kill -9
    // Windows: for /f "tokens=5" %a in ('netstat -aon ^| findstr :port') do taskkill /f /pid %a
    const cmd = process.platform === 'win32'
      ? `for /f "tokens=5" %a in ('netstat -aon ^| findstr :${port}') do taskkill /f /pid %a`
      : `lsof -ti:${port} | xargs kill -9`;

    logger.info(`[react-preview] Attempting to clear port ${port}...`);
    exec(cmd, (err) => {
      // 忽略错误，因为如果没有进程占用端口也会报错
      resolve();
    });
  });
}

async function startReactPreviewServer(): Promise<{ port: number } | { error: string }> {
  if (reactPreviewProcess && reactPreviewStatus === 'running') {
    return { port: reactPreviewPort! };
  }

  if (reactPreviewStatus === 'starting') {
    return { error: 'Server is already starting' };
  }

  reactPreviewStatus = 'starting';
  reactPreviewError = null;

  const projectDir = REACT_OUTPUT_DIR;

  if (!fs.existsSync(projectDir)) {
    reactPreviewStatus = 'error';
    reactPreviewError = 'output/react-code directory not found';
    return { error: reactPreviewError };
  }

  // Check if dependencies are properly installed
  // Check for vite binary existence as a marker of complete installation
  const nodeModulesPath = path.join(projectDir, 'node_modules');
  const viteBinPath = path.join(nodeModulesPath, '.bin', 'vite');
  const viteDistPath = path.join(nodeModulesPath, 'vite', 'dist', 'node', 'cli.js');
  
  const needsInstall = !fs.existsSync(nodeModulesPath) || 
                       (!fs.existsSync(viteBinPath) && !fs.existsSync(viteDistPath));
  
  if (needsInstall) {
    logger.info('[react-preview] Dependencies missing or incomplete, installing...');
    try {
      // 先清理可能损坏的 node_modules
      if (fs.existsSync(nodeModulesPath)) {
        logger.info('[react-preview] Removing corrupted node_modules...');
        fs.rmSync(nodeModulesPath, { recursive: true, force: true });
      }
      
      await new Promise<void>((resolve, reject) => {
        // 优先使用 pnpm，其次 npm
        const installCmd = 'pnpm install || npm install';
        exec(installCmd, { cwd: projectDir, timeout: 120000 }, (error, stdout, stderr) => {
          if (error) {
            reject(new Error(`Failed to install dependencies: ${stderr || error.message}`));
          } else {
            logger.info('[react-preview] Dependencies installed successfully');
            resolve();
          }
        });
      });
    } catch (e: any) {
      reactPreviewStatus = 'error';
      reactPreviewError = e.message;
      return { error: e.message };
    }
  }

  // 锁定 5188 端口
  const port = 5188;
  reactPreviewPort = port;

  // 启动前先清理端口
  await killProcessOnPort(port);

  logger.info('[react-preview] Starting Vite dev server on port', { port });

  return new Promise((resolve) => {
    const viteProcess = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
      cwd: projectDir,
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    reactPreviewProcess = viteProcess;

    let started = false;
    const timeout = setTimeout(() => {
      if (!started) {
        reactPreviewStatus = 'error';
        reactPreviewError = 'Timeout waiting for Vite to start';
        resolve({ error: reactPreviewError });
      }
    }, 30000);

    viteProcess.stdout?.on('data', (data: Buffer) => {
      const output = data.toString();
      logger.info('[react-preview] stdout:', output);
      if (output.includes('Local:') && !started) {
        started = true;
        clearTimeout(timeout);
        reactPreviewStatus = 'running';
        resolve({ port });
      }
    });

    viteProcess.stderr?.on('data', (data: Buffer) => {
      const output = data.toString();
      logger.warn('[react-preview] stderr:', output);
    });

    viteProcess.on('close', (code) => {
      logger.info('[react-preview] Process exited with code', { code });
      reactPreviewProcess = null;
      reactPreviewStatus = 'stopped';
      reactPreviewPort = null;
      if (!started) {
        clearTimeout(timeout);
        reactPreviewError = `Vite process exited with code ${code}`;
        resolve({ error: reactPreviewError });
      }
    });

    viteProcess.on('error', (err) => {
      logger.error('[react-preview] Process error', { err });
      reactPreviewStatus = 'error';
      reactPreviewError = err.message;
      if (!started) {
        clearTimeout(timeout);
        resolve({ error: err.message });
      }
    });
  });
}

function stopReactPreviewServer() {
  if (reactPreviewProcess) {
    reactPreviewProcess.kill();
    reactPreviewProcess = null;
    reactPreviewStatus = 'stopped';
    reactPreviewPort = null;
    reactPreviewError = null;
  }
}

app.get('/api/react-preview/status', (_req, res) => {
  res.json({
    status: reactPreviewStatus,
    port: reactPreviewPort,
    error: reactPreviewError,
    url: reactPreviewPort ? `http://localhost:${reactPreviewPort}` : null
  });
});

app.post('/api/react-preview/start', async (_req, res) => {
  try {
    const result = await startReactPreviewServer();
    if ('error' in result) {
      res.status(500).json({ success: false, error: result.error });
    } else {
      res.json({ success: true, port: result.port, url: `http://localhost:${result.port}` });
    }
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/react-preview/stop', (_req, res) => {
  stopReactPreviewServer();
  res.json({ success: true });
});

app.post('/api/react-preview/restart', async (_req, res) => {
  stopReactPreviewServer();
  try {
    const result = await startReactPreviewServer();
    if ('error' in result) {
      res.status(500).json({ success: false, error: result.error });
    } else {
      res.json({ success: true, port: result.port, url: `http://localhost:${result.port}` });
    }
  } catch (e: any) {
    res.status(500).json({ success: false, error: String(e?.message || e) });
  }
});

app.post('/api/select-directory', (req, res) => {
  const platform = process.platform;
  
  if (platform !== 'darwin') {
    // 暂时仅支持 Mac
    return res.status(400).json({ 
      success: false, 
      error: 'Directory selection is currently only supported on macOS.' 
    });
  }

  // macOS 使用 AppleScript 弹出文件夹选择器
  const script = `osascript -e 'POSIX path of (choose folder with prompt "请选择导出目标目录")'`;
  
  exec(script, (error, stdout, stderr) => {
    if (error) {
      if (stderr.includes('User canceled')) {
        return res.json({ success: true, canceled: true });
      }
      logger.error('[select-directory] Failed', error);
      return res.status(500).json({ success: false, error: 'Failed to open directory picker' });
    }
    
    const selectedPath = stdout.trim();
    res.json({ success: true, path: selectedPath });
  });
});

app.post('/api/export/optimized', async (req, res) => {
  try {
    const { targetPath = 'output', folderName } = req.body;
    
    if (!folderName) {
      return res.status(400).json({ success: false, error: 'Folder name is required' });
    }

    const sourceDir = path.join(REACT_OUTPUT_DIR, 'src', 'optimized');
    if (!fs.existsSync(sourceDir)) {
      return res.status(404).json({ success: false, error: 'Optimized source directory not found' });
    }

    // 计算绝对目标路径
    const resolvedBase = path.isAbsolute(targetPath) ? targetPath : resolveFromWorkspace(targetPath);
    const destinationDir = path.join(resolvedBase, folderName);

    logger.info('[export-optimized] Starting export', { 
      source: sourceDir, 
      destination: destinationDir 
    });

    // 确保目标父目录存在
    if (!fs.existsSync(resolvedBase)) {
      fs.mkdirSync(resolvedBase, { recursive: true });
    }

    // 递归复制文件夹
    // 使用 fs.cpSync (Node 16.7+)，如果 Node 版本较低则需要降级到定制的递归复制
    if (typeof fs.cpSync === 'function') {
      fs.cpSync(sourceDir, destinationDir, { recursive: true, force: true });
    } else {
      // 降级方案
      const copyRecursiveSync = (src: string, dest: string) => {
        const exists = fs.existsSync(src);
        const stats = exists && fs.statSync(src);
        const isDirectory = exists && stats && stats.isDirectory();
        if (isDirectory) {
          if (!fs.existsSync(dest)) fs.mkdirSync(dest);
          fs.readdirSync(src).forEach((childItemName) => {
            copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
          });
        } else {
          fs.copyFileSync(src, dest);
        }
      };
      copyRecursiveSync(sourceDir, destinationDir);
    }

    logger.info('[export-optimized] Export complete');
    res.json({ success: true, path: destinationDir });
  } catch (error: any) {
    logger.error('[export-optimized] Failed', error);
    res.status(500).json({ success: false, error: String(error?.message || error) });
  }
});

// Start server (non-blocking font warmup)
app.listen(PORT, () => {
  logger.info(`Server started on port ${PORT}`);
});

warmupChineseFontsMapping().catch(err => {
  logger.error('Font warmup failed', err);
});
