import type * as parse5 from 'parse5';
import { ReactAstNode } from '../types';

export class HtmlParser {
    /**
     * Parse HTML string into a simplified React-ready AST
     * @param html Raw HTML content
     */
    public async parse(html: string): Promise<ReactAstNode> {
        // Dynamic import for ESM compatibility
        // Bypass ts-node transpilation of dynamic import which converts it to require()
        const parse5 = await (new Function('return import("parse5")')()) as typeof import('parse5');

        // Parse the full document
        const document = parse5.parse(html);

        // Find the relevant root (e.g. body or a specific container)
        // For now, we search for the .viewport element as our root, 
        // fallback to body if not found
        const viewport = this.findViewport(document) || this.findBody(document);

        if (!viewport) {
            throw new Error('No .viewport or body found in input HTML');
        }

        return this.toReactAst(viewport);
    }

    private findViewport(node: parse5.DefaultTreeAdapterMap['node']): parse5.DefaultTreeAdapterMap['element'] | null {
        if (this.isElement(node)) {
            const classAttr = node.attrs.find(a => a.name === 'class');
            if (classAttr && classAttr.value.includes('viewport')) {
                return node;
            }
        }

        if (this.isParent(node)) {
            for (const child of node.childNodes) {
                const found = this.findViewport(child);
                if (found) return found;
            }
        }

        return null;
    }

    private findBody(node: parse5.DefaultTreeAdapterMap['node']): parse5.DefaultTreeAdapterMap['element'] | null {
        if (node.nodeName === 'body' && this.isElement(node)) {
            return node;
        }

        if (this.isParent(node)) {
            for (const child of node.childNodes) {
                const found = this.findBody(child);
                if (found) return found;
            }
        }
        return null;
    }

    private toReactAst(node: parse5.DefaultTreeAdapterMap['node']): ReactAstNode {
        if (this.isText(node)) {
            return {
                type: 'text',
                value: node.value,
                props: {},
                children: []
            };
        }

        if (this.isComment(node)) {
            return {
                type: 'comment',
                value: node.data,
                props: {},
                children: []
            }
        }

        if (this.isElement(node)) {
            const props: Record<string, string> = {};
            node.attrs.forEach(attr => {
                props[attr.name] = attr.value;
            });

            const children = node.childNodes
                .map(child => this.toReactAst(child))
                // Filter out empty text nodes that are just formatting whitespace
                .filter(child => {
                    if (child.type === 'text') {
                        return child.value?.trim().length! > 0;
                    }
                    return true;
                });

            return {
                type: 'element',
                tagName: node.tagName,
                props,
                children
            };
        }

        // Fallback for document/fragment nodes, just return a root container or process children
        // But since we targeted an element initially, this catch-all handles unexpected node types
        return {
            type: 'root',
            props: {},
            children: []
        };
    }

    // Type Guards
    private isElement(node: any): node is parse5.DefaultTreeAdapterMap['element'] {
        return node.attrs !== undefined && node.tagName !== undefined;
    }

    private isText(node: any): node is parse5.DefaultTreeAdapterMap['textNode'] {
        return node.nodeName === '#text';
    }

    private isComment(node: any): node is parse5.DefaultTreeAdapterMap['commentNode'] {
        return node.nodeName === '#comment';
    }

    private isParent(node: any): node is parse5.DefaultTreeAdapterMap['parentNode'] {
        return Array.isArray(node.childNodes);
    }
}
