
import fs from 'fs-extra';
import path from 'path';
import * as cheerio from 'cheerio';
// @ts-ignore
import React from 'react';
// @ts-ignore
import ReactDOMServer from 'react-dom/server';

// Note: We need to register hooks for non-JS extensions that might be imported by the React code
require.extensions['.css'] = () => { };
require.extensions['.svg'] = () => { };
require.extensions['.png'] = () => { };
require.extensions['.jpg'] = () => { };
require.extensions['.jpeg'] = () => { };

export async function verify(options: { inputPath: string, projectPath: string }) {
    const { inputPath, projectPath } = options;
    console.log(`Verifying...`);
    console.log(`Input HTML: ${inputPath}`);
    console.log(`React Project: ${projectPath}`);

    // 1. Load HTML
    const originalHtml = await fs.readFile(inputPath, 'utf-8');
    const $original = cheerio.load(originalHtml);

    // 2. Load React Component
    // Strategy: Copy to a temp directory to bypass "type": "module" restriction in output/react-code/package.json
    // We want to run this in CJS mode via ts-node, but output/react-code is configured as ESM.
    const tempDir = path.resolve(process.cwd(), 'temp-verify');
    await fs.remove(tempDir);
    await fs.ensureDir(tempDir);

    const srcDir = path.join(projectPath, 'src/generated');
    console.log(`Copying files from ${srcDir} to ${tempDir}...`);
    await fs.copy(srcDir, tempDir);

    // Also need to handle 'svgs' or 'images' if they are referenced relative to Page.tsx
    // Page.tsx references 'svgs/...' and 'images/...'? 
    // Usually they are in public or assets.
    // In generated code, imports are usually components.
    // If Page.tsx uses <img src="svgs/..."> that is fine (it is string).

    const pagePath = path.resolve(tempDir, 'Page.tsx');

    if (!fs.existsSync(pagePath)) {
        throw new Error(`Page.tsx not found at ${pagePath}`);
    }

    let PageComponent: any;
    try {
        // Clear cache
        delete require.cache[require.resolve(pagePath)];
        const module = require(pagePath);
        PageComponent = module.Page;
    } catch (e: any) {
        throw new Error(`Failed to load React component from ${pagePath}: ${e.message} \nStack: ${e.stack}`);
    } finally {
        // Cleanup? Maybe keep for debugging if failed.
        // await fs.remove(tempDir); 
    }

    if (!PageComponent) {
        throw new Error(`Page component not found in export of ${pagePath}`);
    }

    // 3. Render
    let renderedHtml = "";
    try {
        renderedHtml = ReactDOMServer.renderToStaticMarkup(React.createElement(PageComponent));
    } catch (e: any) {
        throw new Error(`Failed to render React component: ${e.message}`);
    }

    const $rendered = cheerio.load(renderedHtml);

    // 4. Compare
    // Find .viewport in both
    const $originalRoot = $original('.viewport');
    const $renderedRoot = $rendered('.viewport');

    if ($originalRoot.length === 0) {
        throw new Error("Could not find .viewport in original HTML");
    }
    if ($renderedRoot.length === 0) {
        throw new Error("Could not find .viewport in rendered React");
    }

    console.log("Found .viewport in both. Starting structure comparison...");

    // Normalize and Compare
    const diffs: string[] = [];
    compareNodes($originalRoot[0], $renderedRoot[0], $original, $rendered, diffs);

    if (diffs.length === 0) {
        console.log("✅ Verification Passed: DOM structure matches.");
    } else {
        console.error(`❌ Verification Failed: Found ${diffs.length} differences.`);
        diffs.forEach(d => console.error(d));
        // Save artifacts for debugging?
        await fs.outputFile('./verify-debug-original.html', $originalRoot.html() || "");
        await fs.outputFile('./verify-debug-rendered.html', $renderedRoot.html() || "");
        console.log("Debug files saved to ./verify-debug-*.html");
        process.exit(1);
    }
}

function compareNodes(node1: any, node2: any, $1: any, $2: any, diffs: string[], path: string = "root") {
    if (diffs.length > 50) return; // Limit output

    // 1. Note Type
    if (node1.type !== node2.type) {
        diffs.push(`[${path}] Type mismatch: ${node1.type} vs ${node2.type}`);
        return;
    }

    // 2. Text Content (if text node)
    if (node1.type === 'text') {
        const t1 = (node1.data || "").trim();
        const t2 = (node2.data || "").trim();
        if (t1 !== t2) {
            // Ignore empty whitespace diffs if they are just formatting
            if (t1 === "" && t2 === "") return;
            diffs.push(`[${path}] Text mismatch: "${t1}" vs "${t2}"`);
        }
        return;
    }

    // 3. Tag Name
    if (node1.tagName !== node2.tagName) {
        diffs.push(`[${path}] Tag mismatch: ${node1.tagName} vs ${node2.tagName}`);
        return;
    }

    // 4. Classes
    // We only care about classes for now, assuming inline styles might vary slightly (though strict we might want to check styles too).
    // Let's check classes.
    const c1 = extractClasses(node1.attribs?.['class']);
    const c2 = extractClasses(node2.attribs?.['class']);

    // Check if c1 is subset of c2 or equal?
    // React might add extra classes? Or remove?
    // Ideally equal.
    const missingIn2 = c1.filter(c => !c2.includes(c));
    const extraIn2 = c2.filter(c => !c1.includes(c));

    if (missingIn2.length > 0) {
        diffs.push(`[${path}] Missing classes in React: ${missingIn2.join(', ')}`);
    }
    // We might allow extra classes in React if they are utilities, but generally we want strict match for now.
    if (extraIn2.length > 0) {
        diffs.push(`[${path}] Extra classes in React: ${extraIn2.join(', ')}`);
    }

    // 5. Children
    const children1 = (node1.children || []).filter((c: any) => shouldCompare(c));
    const children2 = (node2.children || []).filter((c: any) => shouldCompare(c));

    if (children1.length !== children2.length) {
        diffs.push(`[${path}] Children count mismatch: ${children1.length} vs ${children2.length}`);
        // Cannot proceed deep comparison safely if counts differ significantly
        // return; 
    }

    const count = Math.min(children1.length, children2.length);
    for (let i = 0; i < count; i++) {
        compareNodes(children1[i], children2[i], $1, $2, diffs, `${path} > ${children1[i].tagName || 'text'}[${i}]`);
    }
}

function extractClasses(classStr?: string): string[] {
    if (!classStr) return [];
    return classStr.split(/\s+/).filter(Boolean).sort();
}

function shouldCompare(node: any): boolean {
    if (node.type === 'text') {
        // Filter out empty whitespace text nodes for structure comparison
        return (node.data || "").trim().length > 0;
    }
    if (node.type === 'comment') return false;
    if (node.type === 'script') return false;
    return true;
}
