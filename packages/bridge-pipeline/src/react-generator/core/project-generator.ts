import fs from 'fs-extra';
import path from 'path';
import { GenerateOptions } from '../index';

// 查找 monorepo 根目录
function findWorkspaceRoot(startDir: string): string {
    const markers = ['pnpm-workspace.yaml', '.git'];
    let dir = startDir;
    while (true) {
        for (const marker of markers) {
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

export class ProjectGenerator {
    private getTemplatePath(): string {
        const workspaceRoot = findWorkspaceRoot(__dirname);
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
