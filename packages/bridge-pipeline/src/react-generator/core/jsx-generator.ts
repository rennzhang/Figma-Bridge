import generate from '@babel/generator';
import * as t from '@babel/types';
import { parseExpression } from '@babel/parser';
import styleToObject from 'style-to-object';
import { ReactAstNode } from '../types';

export interface JsxGeneratorOptions {
    componentName?: string;
    useProps?: boolean;
    componentImportPath?: string; // Template for import path, e.g. "./${name}"
}

export class JsxGenerator {
    private usedComponents = new Set<string>();

    public generate(ast: ReactAstNode, options: JsxGeneratorOptions = {}): string {
        this.usedComponents.clear();

        const jsxAst = this.toJsxAst(ast);

        if (!jsxAst || (jsxAst.type !== 'JSXElement' && jsxAst.type !== 'JSXFragment')) {
            throw new Error('Root node must Result in a JSXElement or JSXFragment');
        }

        // Wrap in a functional component
        const componentName = options.componentName || 'PageRaw';
        const componentAst = this.wrapInComponent(jsxAst as t.JSXElement | t.JSXFragment, componentName, options.useProps, options.componentImportPath);

        // Generate code
        const output = generate(componentAst, {
            jsescOption: { minimal: true }
        }, "");
        return output.code;
    }

    private wrapInComponent(jsxElement: t.JSXElement | t.JSXFragment, componentName: string, useProps = false, componentImportPath?: string): t.File {
        const params = useProps ? [t.identifier('props')] : [];

        const functionDeclaration = t.exportNamedDeclaration(
            t.functionDeclaration(
                t.identifier(componentName),
                params,
                t.blockStatement([
                    t.returnStatement(jsxElement)
                ])
            )
        );

        const imports: t.Statement[] = [];

        // React Import
        imports.push(t.importDeclaration(
            [t.importDefaultSpecifier(t.identifier('React'))],
            t.stringLiteral('react')
        ));

        // Dynamic Component Imports
        this.usedComponents.forEach(compName => {
            // If componentImportPath is provided (e.g. "./${name}"), replace ${name} with actual name
            // Otherwise default to local "./components/${name}" structure (for Page.tsx)
            let importPath = `./components/${compName}`;

            if (componentImportPath) {
                importPath = componentImportPath.replace('${name}', compName);
            }

            imports.push(t.importDeclaration(
                [t.importSpecifier(t.identifier(compName), t.identifier(compName))],
                t.stringLiteral(importPath)
            ));
        });

        return t.file(t.program([...imports, functionDeclaration], [], "module"));
    }

    private toJsxAst(node: ReactAstNode): t.JSXElement | t.JSXFragment | t.JSXText | t.JSXExpressionContainer | null {
        if (node.type === 'expression') {
            if (!node.value) return null;
            return t.jsxExpressionContainer(t.identifier(node.value));
        }

        if (node.type === 'text') {
            if (!node.value) return null;
            return t.jsxText(node.value);
        }

        if (node.type === 'comment') {
            return null;
        }

        // Custom Component Reference
        if (node.type === 'component') {
            const compName = node.componentName || 'UnknownComponent';
            this.usedComponents.add(compName);

            const matchStart = t.jsxOpeningElement(
                t.jsxIdentifier(compName),
                this.mapPropsToJsxAttributes(node.props),
                true // self closing usually
            );

            return t.jsxElement(matchStart, null, [], true);
        }

        if (node.type === 'element') {
            const tagName = node.tagName || 'div';

            // Map attributes
            const matchStart = t.jsxOpeningElement(
                t.jsxIdentifier(tagName),
                this.mapPropsToJsxAttributes(node.props)
            );

            const children = node.children
                .map(child => this.toJsxAst(child))
                .filter((c): c is t.JSXElement | t.JSXFragment | t.JSXText | t.JSXExpressionContainer => c !== null);

            if (children.length === 0) {
                matchStart.selfClosing = true;
                return t.jsxElement(matchStart, null, [], true);
            }

            const matchEnd = t.jsxClosingElement(t.jsxIdentifier(tagName));

            return t.jsxElement(matchStart, matchEnd, children, false);
        }

        return null;
    }

    private mapPropsToJsxAttributes(props: Record<string, any>): (t.JSXAttribute | t.JSXSpreadAttribute)[] {
        return Object.entries(props).map(([key, value]) => {
            // Handle Spread Attributes
            if (key.startsWith('...')) {
                // value might be an expression object or a string
                let expression: t.Expression;
                if (typeof value === 'object' && value?.type === 'expression') {
                    expression = parseExpression(value.value) as t.Expression;
                } else {
                    expression = t.identifier(String(value));
                }
                return t.jsxSpreadAttribute(expression);
            }

            let jsxKey = key;
            let jsxValue: t.StringLiteral | t.JSXExpressionContainer | null = null;

            if (typeof value === 'string') {
                jsxValue = t.stringLiteral(value);
                // Handle style and style variant props (style, style2, style3, etc.)
                // These contain CSS strings that must be converted to JS objects for React
                if (key === 'style' || /^style\d+$/.test(key)) {
                    const styleObj = this.parseStyleString(value);
                    jsxValue = t.jsxExpressionContainer(styleObj);
                }
            } else if (typeof value === 'boolean') {
                jsxValue = t.jsxExpressionContainer(t.booleanLiteral(value));
            } else if (typeof value === 'number') {
                jsxValue = t.jsxExpressionContainer(t.numericLiteral(value));
            } else if (typeof value === 'object' && value !== null) {
                // Check if it's our special expression object
                if (value.type === 'expression' && typeof value.value === 'string') {
                    try {
                        const parsed = parseExpression(value.value);
                        jsxValue = t.jsxExpressionContainer(parsed as t.Expression);
                    } catch (e) {
                        console.warn(`Failed to parse expression for prop ${key}:`, value.value);
                        jsxValue = t.jsxExpressionContainer(t.identifier('undefined'));
                    }
                } else {
                    // JSON stringify fallback
                    jsxValue = t.jsxExpressionContainer(t.stringLiteral(JSON.stringify(value)));
                }
            } else {
                // Fallback
                jsxValue = t.stringLiteral(String(value));
            }

            // Attribute Mapping
            if (key === 'class') jsxKey = 'className';
            if (key === 'for') jsxKey = 'htmlFor';

            // Safe fallback if jsxValue failed assign
            if (!jsxValue) jsxValue = t.stringLiteral("");

            return t.jsxAttribute(t.jsxIdentifier(jsxKey), jsxValue);
        });
    }

    private parseStyleString(styleStr: string): t.ObjectExpression {
        const properties: t.ObjectProperty[] = [];

        try {
            styleToObject(styleStr, (name, value) => {
                if (name && value) {
                    const camelName = name.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                    properties.push(
                        t.objectProperty(
                            t.identifier(camelName),
                            t.stringLiteral(value)
                        )
                    );
                }
            });
        } catch (e) {
            console.warn('Failed to parse style string:', styleStr);
        }

        return t.objectExpression(properties);
    }
}
