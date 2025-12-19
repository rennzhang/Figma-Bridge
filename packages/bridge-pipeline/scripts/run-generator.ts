import { generateReact } from '../src/react-generator';
import path from 'path';

// Adjust these paths as needed based on where you run the script from
// Assuming running from packages/bridge-pipeline root or scripts dir
const INPUT_PATH = path.resolve(__dirname, '../../../output/index.html');
const OUTPUT_PATH = path.resolve(__dirname, '../../../output/react-code');

async function main() {
    try {
        console.log(`Running generator...`);
        console.log(`Input: ${INPUT_PATH}`);
        console.log(`Output: ${OUTPUT_PATH}`);

        await generateReact({
            inputPath: INPUT_PATH,
            outputPath: OUTPUT_PATH,
            mode: 'project'
        });
        console.log('Generation completed successfully.');
    } catch (e) {
        console.error('Generation failed:', e);
        process.exit(1);
    }
}

main();
