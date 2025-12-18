import { generateReact } from './react-generator';
import { verify } from './verify';
import path from 'path';
import fs from 'fs';

const args = process.argv.slice(2);
const command = args[0];

// 查找 monorepo 根目录（通过 pnpm-workspace.yaml 或 .git 标识）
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
            return startDir; // 未找到，返回起始目录
        }
        dir = parent;
    }
}

const WORKSPACE_ROOT = findWorkspaceRoot(__dirname);

// Simple manual arg parsing for now to avoid 'commander' dep if not needed
// Usage: ts-node src/cli.ts raw --input <path> --output <path>

async function main() {
    if (command === 'verify') {
        const inputIdx = args.indexOf('--input');
        const projectIdx = args.indexOf('--project');

        // 默认路径相对于 workspace 根目录
        const input = inputIdx > -1 ? args[inputIdx + 1] : path.join(WORKSPACE_ROOT, 'output/html-code/index.html');
        const project = projectIdx > -1 ? args[projectIdx + 1] : path.join(WORKSPACE_ROOT, 'output/react-code');

        const absoluteInput = path.isAbsolute(input) ? input : path.resolve(process.cwd(), input);
        const absoluteProject = path.isAbsolute(project) ? project : path.resolve(process.cwd(), project);

        try {
            await verify({
                inputPath: absoluteInput,
                projectPath: absoluteProject
            });
        } catch (e) {
            console.error('Verification failed:', e);
            process.exit(1);
        }
    } else if (command === 'raw' || command === 'project') {
        const inputIdx = args.indexOf('--input');
        const outputIdx = args.indexOf('--output');

        // 默认路径相对于 workspace 根目录
        const defaultInput = path.join(WORKSPACE_ROOT, 'output/html-code/index.html');
        const input = inputIdx > -1 ? args[inputIdx + 1] : defaultInput;

        // Default output depends on mode，始终指向 workspace 根目录
        let defaultOutput = path.join(WORKSPACE_ROOT, 'src/generated/PageRaw.tsx');
        if (command === 'project') {
            defaultOutput = path.join(WORKSPACE_ROOT, 'output/react-code');
        }

        const output = outputIdx > -1 ? args[outputIdx + 1] : defaultOutput;

        const absoluteInput = path.isAbsolute(input) ? input : path.resolve(process.cwd(), input);
        const absoluteOutput = path.isAbsolute(output) ? output : path.resolve(process.cwd(), output);

        console.log(`Generating [${command}] from:\n Input: ${absoluteInput}\n Output: ${absoluteOutput}`);

        try {
            await generateReact({
                inputPath: absoluteInput,
                outputPath: absoluteOutput,
                mode: command === 'project' ? 'project' : 'component'
            });
            console.log('Done.');
        } catch (e) {
            console.error('Generation failed:', e);
            process.exit(1);
        }
    } else {
        console.log('Unknown command. Available commands: raw, project');
    }
}

main();
