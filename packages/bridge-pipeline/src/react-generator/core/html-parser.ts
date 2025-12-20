import * as parse5 from 'parse5';
import { ReactAstNode } from '../types';

export class HtmlParser {
    /**
     * Parse HTML string into a simplified React-ready AST
     * @param html Raw HTML content
     */
    public async parse(html: string): Promise<ReactAstNode> {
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

    private findViewport(node: parse5.Node): parse5.Element | null {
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

    private findBody(node: parse5.Node): parse5.Element | null {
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

    private toReactAst(node: parse5.Node): ReactAstNode {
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
                value: (node as any).data, // v6 comment data
                props: {},
                children: []
            }
        }

        if (this.isElement(node)) {
            const props: Record<string, string> = {};
            node.attrs.forEach(attr => {
                props[attr.name] = attr.value;
            });

            const children = (node as parse5.ParentNode).childNodes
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
        if (this.isParent(node)) {
          const children = node.childNodes
              .map(child => this.toReactAst(child))
              .filter(child => child.type !== 'root' || child.children.length > 0);
          
          if (children.length === 1 && children[0].type === 'element') {
            return children[0];
          }

          return {
              type: 'root',
              props: {},
              children
          };
        }

        return {
            type: 'root',
            props: {},
            children: []
        };
    }

    // Type Guards
    private isElement(node: any): node is parse5.Element {
        return node && node.attrs !== undefined && node.tagName !== undefined;
    }

    private isText(node: any): node is parse5.TextNode {
        return node && node.nodeName === '#text' && node.value !== undefined;
    }

    private isComment(node: any): node is parse5.CommentNode {
        return node && node.nodeName === '#comment';
    }

    private isParent(node: any): node is parse5.ParentNode {
        return node && Array.isArray(node.childNodes);
    }
}
