/**
 * 归档服务 - 管理用户优化后的图层项目归档
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { resolveFromWorkspace } from './utils/paths';
import { createLogger } from './utils/logger';

const logger = createLogger('archive');

// 归档根目录
const ARCHIVES_ROOT = resolveFromWorkspace('archives');
const INDEX_FILE = path.join(ARCHIVES_ROOT, 'index.json');

// 类型定义
export interface ArchiveMeta {
  id: string;
  name: string;
  note?: string;
  createdAt: string;
  thumbnailUrl?: string;
}

export interface ArchiveIndex {
  version: number;
  archives: ArchiveMeta[];
}

// 确保归档目录存在
async function ensureArchivesDir(): Promise<void> {
  if (!fs.existsSync(ARCHIVES_ROOT)) {
    await fs.promises.mkdir(ARCHIVES_ROOT, { recursive: true });
    logger.info('Created archives directory', { path: ARCHIVES_ROOT });
  }
}

// 加载或初始化索引
async function loadIndex(): Promise<ArchiveIndex> {
  await ensureArchivesDir();
  
  if (!fs.existsSync(INDEX_FILE)) {
    const initial: ArchiveIndex = { version: 1, archives: [] };
    await fs.promises.writeFile(INDEX_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  
  try {
    const content = await fs.promises.readFile(INDEX_FILE, 'utf-8');
    return JSON.parse(content) as ArchiveIndex;
  } catch (e) {
    logger.error('Failed to load archive index, resetting', e);
    const initial: ArchiveIndex = { version: 1, archives: [] };
    await fs.promises.writeFile(INDEX_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

// 保存索引
async function saveIndex(index: ArchiveIndex): Promise<void> {
  await ensureArchivesDir();
  await fs.promises.writeFile(INDEX_FILE, JSON.stringify(index, null, 2), 'utf-8');
}

/**
 * 获取所有归档列表
 */
export async function listArchives(): Promise<ArchiveMeta[]> {
  const index = await loadIndex();
  return index.archives;
}

/**
 * 创建新归档
 */
export async function createArchive(
  name: string,
  note?: string
): Promise<{ id: string; path: string }> {
  const id = crypto.randomUUID();
  logger.info('Starting archive creation', { name, id });
  const archiveDir = path.join(ARCHIVES_ROOT, id);
  
  // 创建归档目录
  await fs.promises.mkdir(archiveDir, { recursive: true });
  
  // 复制当前 output 内容到归档
  const outputDir = resolveFromWorkspace('output');
  const htmlCodeSrc = path.join(outputDir, 'html-code');
  const reactCodeSrc = path.join(outputDir, 'react-code');
  const figmaRenderSrc = path.join(outputDir, 'figma-render.png');
  
  // 复制 HTML 代码
  if (fs.existsSync(htmlCodeSrc)) {
    const htmlCodeDest = path.join(archiveDir, 'html-code');
    logger.info('Archiving HTML code...', { from: htmlCodeSrc, to: htmlCodeDest });
    await copyRecursiveAsync(htmlCodeSrc, htmlCodeDest);
  }
  
  // 复制 React 代码
  if (fs.existsSync(reactCodeSrc)) {
    const reactCodeDest = path.join(archiveDir, 'react-code');
    logger.info('Archiving React code...', { from: reactCodeSrc, to: reactCodeDest });
    // 排除 node_modules 以免文件过多导致卡死
    await copyRecursiveAsync(reactCodeSrc, reactCodeDest, ['node_modules', '.git', 'dist']);
  }
  
  // 复制 Figma 渲染图
  if (fs.existsSync(figmaRenderSrc)) {
    logger.info('Archiving figma-render.png');
    await fs.promises.copyFile(figmaRenderSrc, path.join(archiveDir, 'figma-render.png'));
  }
  
  // 保存元数据
  const meta: ArchiveMeta = {
    id,
    name,
    note,
    createdAt: new Date().toISOString(),
    thumbnailUrl: `/archives/${id}/figma-render.png`,
  };
  
  const metaPath = path.join(archiveDir, 'meta.json');
  await fs.promises.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
  
  // 更新索引
  const index = await loadIndex();
  index.archives.unshift(meta); // 新归档排在前面
  await saveIndex(index);
  
  logger.info('Archive creation complete', { id, name });
  
  return { id, path: archiveDir };
}

/**
 * 获取指定归档的详细信息
 */
export async function getArchive(id: string): Promise<ArchiveMeta | null> {
  const index = await loadIndex();
  return index.archives.find(a => a.id === id) || null;
}

/**
 * 获取归档目录路径
 */
export function getArchivePath(id: string): string | null {
  const archiveDir = path.join(ARCHIVES_ROOT, id);
  if (!fs.existsSync(archiveDir)) {
    return null;
  }
  return archiveDir;
}

/**
 * 删除归档
 */
export async function deleteArchive(id: string): Promise<boolean> {
  const archiveDir = path.join(ARCHIVES_ROOT, id);
  
  if (!fs.existsSync(archiveDir)) {
    return false;
  }
  
  // 删除目录
  await fs.promises.rm(archiveDir, { recursive: true, force: true });
  
  // 更新索引
  const index = await loadIndex();
  index.archives = index.archives.filter(a => a.id !== id);
  await saveIndex(index);
  
  logger.info('Archive deleted', { id });
  
  return true;
}

/**
 * 加载归档到当前工作区（覆盖 output 目录）
 */
export async function loadArchiveToWorkspace(id: string): Promise<boolean> {
  const archiveDir = path.join(ARCHIVES_ROOT, id);
  
  if (!fs.existsSync(archiveDir)) {
    logger.warn('Archive not found', { id });
    return false;
  }
  
  const outputDir = resolveFromWorkspace('output');
  
  // 复制 HTML 代码
  const htmlCodeSrc = path.join(archiveDir, 'html-code');
  if (fs.existsSync(htmlCodeSrc)) {
    const htmlCodeDest = path.join(outputDir, 'html-code');
    if (fs.existsSync(htmlCodeDest)) {
      await fs.promises.rm(htmlCodeDest, { recursive: true, force: true });
    }
    await copyRecursiveAsync(htmlCodeSrc, htmlCodeDest);
  }
  
  // 复制 React 代码
  const reactCodeSrc = path.join(archiveDir, 'react-code');
  if (fs.existsSync(reactCodeSrc)) {
    const reactCodeDest = path.join(outputDir, 'react-code');
    if (fs.existsSync(reactCodeDest)) {
      await fs.promises.rm(reactCodeDest, { recursive: true, force: true });
    }
    await copyRecursiveAsync(reactCodeSrc, reactCodeDest, ['node_modules', '.git', 'dist']);
  }
  
  // 复制 Figma 渲染图
  const figmaRenderSrc = path.join(archiveDir, 'figma-render.png');
  if (fs.existsSync(figmaRenderSrc)) {
    await fs.promises.copyFile(figmaRenderSrc, path.join(outputDir, 'figma-render.png'));
  }
  
  logger.info('Archive loaded to workspace', { id });
  
  return true;
}

// 递归复制目录 (异步版本)
async function copyRecursiveAsync(src: string, dest: string, exclude: string[] = []): Promise<void> {
  const stats = await fs.promises.stat(src);
  const isDirectory = stats.isDirectory();
  
  if (isDirectory) {
    if (!fs.existsSync(dest)) {
      await fs.promises.mkdir(dest, { recursive: true });
    }
    const children = await fs.promises.readdir(src);
    for (const childItemName of children) {
      if (exclude.includes(childItemName)) continue;
      await copyRecursiveAsync(
        path.join(src, childItemName),
        path.join(dest, childItemName),
        exclude
      );
    }
  } else {
    await fs.promises.copyFile(src, dest);
  }
}

export { ARCHIVES_ROOT };
