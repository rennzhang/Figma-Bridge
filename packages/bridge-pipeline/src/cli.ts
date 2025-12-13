import { generateReact } from './react-generator';
import path from 'path';

const args = process.argv.slice(2);
const command = args[0];

// Simple manual arg parsing for now to avoid 'commander' dep if not needed
// Usage: ts-node src/cli.ts raw --input <path> --output <path>

async function main() {
    if (command === 'raw' || command === 'project') {
        const inputIdx = args.indexOf('--input');
        const outputIdx = args.indexOf('--output');

        const input = inputIdx > -1 ? args[inputIdx + 1] : './output/index.html';

        // Default output depends on mode
        let defaultOutput = './src/generated/PageRaw.tsx';
        if (command === 'project') {
            defaultOutput = './dist-react';
        }

        const output = outputIdx > -1 ? args[outputIdx + 1] : defaultOutput;

        const absoluteInput = path.resolve(process.cwd(), input);
        const absoluteOutput = path.resolve(process.cwd(), output);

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
