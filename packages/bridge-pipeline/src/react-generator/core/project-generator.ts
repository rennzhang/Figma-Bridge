import fs from 'fs-extra';
import path from 'path';
import { GenerateOptions } from '../index';

export class ProjectGenerator {
    private templatePath = path.resolve(__dirname, '../templates/vite-react-ts');

    public async generate(options: GenerateOptions) {
        const { outputPath } = options;

        console.log(`Scaffolding project at: ${outputPath}`);

        // 1. Copy Template
        if (!fs.existsSync(this.templatePath)) {
            // Fallback for build structure if needed, but assuming source layout for now
            // If running from dist, the path might need adjustment
            throw new Error(`Template not found at ${this.templatePath}`);
        }

        await fs.copy(this.templatePath, outputPath);

        console.log('Template copied.');

        // 2. We will need to return the 'src/generated' path so the core generator knows where to put PageRaw
        return path.join(outputPath, 'src/generated');
    }
}
