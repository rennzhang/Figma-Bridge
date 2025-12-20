import fs from 'fs-extra';
import path from 'path';
import { GenerateOptions } from '../index';

// Bundle 模式标记文件
const BUNDLE_MARKER = '.bundle-root';
// 开发模式标记
const DEV_MARKERS = ['pnpm-workspace.yaml', '.git'];

/**
 * 检测是否为 bundle 模式
 */
function isBundleMode(): boolean {
    let dir = __dirname;
    for (let i = 0; i < 10; i++) {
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
    for (let i = 0; i < 10; i++) {
        if (fs.existsSync(path.join(dir, BUNDLE_MARKER))) {
            return dir;
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
    }
    return __dirname;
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
            return startDir;
        }
        dir = parent;
    }
}

// 根据运行模式确定根目录
const bundleMode = isBundleMode();
const workspaceRoot = bundleMode ? findBundleRoot() : findWorkspaceRoot(__dirname);

export class ProjectGenerator {
    private getTemplatePath(): string {
        return path.join(workspaceRoot, 'templates/react-code');
    }

    public async generate(options: GenerateOptions) {
        const { outputPath } = options;
        const templatePath = this.getTemplatePath();

        console.log(`Scaffolding project at: ${outputPath}`);
        console.log(`Using template from: ${templatePath}`);

        // 1. Copy Template
        if (!fs.existsSync(templatePath)) {
            throw new Error(`Template not found at ${templatePath}`);
        }

        await fs.copy(templatePath, outputPath);

        console.log('Template copied.');

        // 2. Ensure src/generated directory exists
        const generatedDir = path.join(outputPath, 'src/generated');
        await fs.ensureDir(generatedDir);

        return generatedDir;
    }
}
