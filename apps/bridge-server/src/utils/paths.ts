import fs from 'fs';
import path from 'path';

// Bundle 模式标记文件
const BUNDLE_MARKER = '.bundle-root';
// 开发模式标记
const DEV_MARKERS = ['pnpm-workspace.yaml', '.git'];

/**
 * 检测是否为 bundle 模式
 * Bundle 模式：__dirname 所在目录包含 .bundle-root 标记文件
 */
function isBundleMode(): boolean {
  // 检查 __dirname 及其父目录是否包含 bundle 标记
  let dir = __dirname;
  for (let i = 0; i < 3; i++) { // 最多向上查找 3 层
    if (fs.existsSync(path.join(dir, BUNDLE_MARKER))) {
      return true;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return false;
}

/**
 * 查找 bundle 模式的根目录
 */
function findBundleRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 3; i++) {
    if (fs.existsSync(path.join(dir, BUNDLE_MARKER))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return __dirname; // fallback
}

/**
 * 查找开发模式的 workspace 根目录
 */
function findWorkspaceRoot(startDir: string): string {
  let dir = startDir;
  while (true) {
    for (const marker of DEV_MARKERS) {
      if (fs.existsSync(path.join(dir, marker))) {
        return dir;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return dir;
    }
    dir = parent;
  }
}

// 根据运行模式确定根目录
const bundleMode = isBundleMode();
export const workspaceRoot = bundleMode ? findBundleRoot() : findWorkspaceRoot(__dirname);
export const appRoot = bundleMode ? workspaceRoot : path.join(workspaceRoot, 'apps', 'bridge-server');

export function resolveFromWorkspace(...segments: string[]): string {
  return path.join(workspaceRoot, ...segments);
}

export function resolveFromApp(...segments: string[]): string {
  return path.join(appRoot, ...segments);
}

// 导出模式信息，便于调试
export const runtimeMode = bundleMode ? 'bundle' : 'development';
