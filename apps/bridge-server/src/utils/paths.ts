import fs from 'fs';
import path from 'path';

const MARKERS = ['pnpm-workspace.yaml', '.git'];

function findWorkspaceRoot(startDir: string): string {
  let dir = startDir;
  while (true) {
    for (const marker of MARKERS) {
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

export const workspaceRoot = findWorkspaceRoot(__dirname);
export const appRoot = path.join(workspaceRoot, 'apps', 'bridge-server');

export function resolveFromWorkspace(...segments: string[]): string {
  return path.join(workspaceRoot, ...segments);
}

export function resolveFromApp(...segments: string[]): string {
  return path.join(appRoot, ...segments);
}
