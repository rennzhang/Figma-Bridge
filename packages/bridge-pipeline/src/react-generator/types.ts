export type ReactAstNodeType = 'element' | 'text' | 'comment' | 'root' | 'component' | 'expression';

export interface ReactAstNode {
    type: ReactAstNodeType;
    tagName?: string;
    componentName?: string; // For type='component'
    value?: string;
    props: Record<string, any>;
    children: ReactAstNode[];
    parentId?: string;
}

export interface GeneratorOptions {
    inputPath: string;
    outputPath: string;
    mode: 'component' | 'project';
}
