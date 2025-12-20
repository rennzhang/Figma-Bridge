import { HtmlParser } from './core/html-parser';
import { JsxGenerator } from './core/jsx-generator';
import { ProjectGenerator } from './core/project-generator';
import fs from 'fs-extra';
import path from 'path';

export interface GenerateOptions {
    inputPath: string;
    outputPath: string;
    mode?: 'component' | 'project';
}

export async function generateReact(options: GenerateOptions) {
    const { inputPath, outputPath, mode = 'component' } = options;

    if (!fs.existsSync(inputPath)) {
        throw new Error(`Input file not found: ${inputPath}`);
    }

    // Determine actual target directory for the React component
    let targetDir = path.dirname(outputPath);
    let targetFileName = path.basename(outputPath);

    // If Project Mode, scaffold first
    if (mode === 'project') {
        const projectGen = new ProjectGenerator();
        // For project mode, outputPath is the ROOT of the new project
        // The component goes into src/generated/
        const srcGeneratedDir = await projectGen.generate(options);

        // Copy Assets (Images & SVGs)
        try {
            const inputDir = path.dirname(inputPath);
            const publicDir = path.join(outputPath, 'public');
            await fs.ensureDir(publicDir);

            // Copy images directory if exists
            const imagesSrc = path.join(inputDir, 'images');
            if (await fs.pathExists(imagesSrc)) {
                await fs.copy(imagesSrc, path.join(publicDir, 'images'));
                console.log(`Copied images to ${publicDir}`);
            }

            // Copy svgs directory if exists
            const svgsSrc = path.join(inputDir, 'svgs');
            if (await fs.pathExists(svgsSrc)) {
                await fs.copy(svgsSrc, path.join(publicDir, 'svgs'));
                console.log(`Copied svgs to ${publicDir}`);
            }
        } catch (e) {
            console.warn('Failed to copy assets:', e);
        }

        targetDir = srcGeneratedDir;
        targetFileName = 'PageRaw.tsx'; // Enforce standard name in project mode
    }

    // 1. Read Input
    const html = await fs.readFile(inputPath, 'utf8');

    // 2. Parse (A-Layer)
    const parser = new HtmlParser();
    const ast = await parser.parse(html); // Note: this returns parse5 Document



    // 3. Generate Baseline Code (A-Layer)
    // We generate this first before potentially mutating the AST for composite generation
    const generator = new JsxGenerator();
    const rawCode = generator.generate(ast, { componentName: 'PageRaw' });

    // Write PageRaw
    const pageRawPath = path.join(targetDir, 'PageRaw.tsx');
    await fs.ensureDir(targetDir);
    await fs.writeFile(pageRawPath, rawCode, 'utf8');
    console.log(`React baseline generated at: ${pageRawPath}`);

    // B-Layer: Component Extraction & Composite Generation
    if (mode === 'project') {
        try {
            const { ComponentExtractor } = require('./core/component-extractor');
            const extractor = new ComponentExtractor(ast); // Note: Extractor holds reference to ast
            
            // 1. Extract components (just analysis, no AST replacement yet)
            const candidates = extractor.extractWithoutReplacement();

            // 2. Deduplicate component names (add hash suffix if duplicated)
            // This MUST happen BEFORE AST replacement so that component nodes use correct names
            const nameCount = new Map<string, number>();
            for (const comp of candidates) {
                const count = nameCount.get(comp.name) || 0;
                nameCount.set(comp.name, count + 1);
            }

            for (const comp of candidates) {
                const count = nameCount.get(comp.name) || 0;
                if (count > 1) {
                    // Append short hash to deduplicate
                    comp.name = `${comp.name}_${comp.hash.substring(0, 4)}`;
                }
            }

            // 3. Write Report
            const reportPath = path.join(targetDir, 'extraction-report.json');
            const report = candidates.map((c: any) => ({
                name: c.name,
                hash: c.hash,
                props: c.props,
                instanceCount: c.instances.length,
                preview: `<${c.template.tagName} class="${c.template.props['class'] || ''}">`,
                exampleInstanceId: c.exampleInstanceId,
                instanceIds: c.instances.map((inst: any) => inst.type === 'element' ? inst.props['data-layer-id'] : null).filter(Boolean)
            }));
            await fs.writeJson(reportPath, report, { spaces: 2 });
            console.log(`Extraction analysis written to: ${reportPath}`);

            // 4. Generate Component Files
            const componentsDir = path.join(targetDir, 'components');
            // 清空旧组件，确保每次生成是全量覆盖而非增量
            await fs.emptyDir(componentsDir);

            for (const comp of candidates) {
                const templateAst = extractor.getComponentTemplate(comp);
                const compCode = generator.generate(templateAst, {
                    componentName: comp.name,
                    useProps: true,
                    componentImportPath: './${name}' // Sibling import for components
                });

                const compPath = path.join(componentsDir, `${comp.name}.tsx`);
                await fs.writeFile(compPath, compCode, 'utf8');
            }
            console.log(`Generated ${candidates.length} component files in ${componentsDir}`);

            // 5. Now replace AST with deduplicated component names
            const compositeAst = extractor.replaceAndGetCompositeAST(candidates);
            const compositeCode = generator.generate(compositeAst, { componentName: 'Page' });

            const pagePath = path.join(targetDir, 'Page.tsx');
            await fs.writeFile(pagePath, compositeCode, 'utf8');
            console.log(`Composite Page generated at: ${pagePath}`);

        } catch (e) {
            console.warn('Component extraction/generation failed:', e);
            console.error(e);
        }
    }
}
