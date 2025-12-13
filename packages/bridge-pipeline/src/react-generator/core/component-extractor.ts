import { ReactAstNode } from '../types';
import crypto from 'crypto';
import styleToObject from 'style-to-object';

// Updated Prop Interface
export interface ExtractedProp {
    name: string;
    type: 'string' | 'boolean' | 'number';
    isOptional: boolean;
    defaultValue?: string;
    sourceAttribute?: string; // If mapped directly from an attribute on root
    sourceIndex?: number;     // DEPRECATED
    sourcePath?: number[];    // Path to node
    nodeAttribute?: string;   // If set, target this attribute on the node at sourcePath
}

export interface ExtractedComponent {
    name: string;
    hash: string;
    template: ReactAstNode;
    props: ExtractedProp[];
    instances: ReactAstNode[];
    exampleInstanceId?: string; // data-layer-id of the first instance found
}

interface NodeHash {
    structureHash: string; // Tag + ChildrenStructure
    contentHash: string;   // structureHash + Text + Props
    complexity: number;    // Number of descendant nodes
    node: ReactAstNode;
}

function isVisualClass(cls: string): boolean {
    // Matches tailwind arbitrary values for visual properties
    if (cls.startsWith('bg-[') && !cls.includes('url')) return true;
    if (cls.startsWith('text-[')) return true;
    if (cls.startsWith('border-[')) return true;
    if (cls.startsWith('shadow-[')) return true;
    if (cls.startsWith('opacity-[')) return true;
    return false;
}

export class ComponentExtractor {
    private parentMap = new Map<ReactAstNode, ReactAstNode>();
    private hashMap = new Map<ReactAstNode, NodeHash>();
    private structureCounts = new Map<string, ReactAstNode[]>();

    constructor(private root: ReactAstNode) { }

    public getCompositeAST(components: ExtractedComponent[]): ReactAstNode {
        // Clone the root? Ideally yes for immutability, but for now we transform in place 
        // (or we rely on previous hash map state which refers to objects)
        // Since `components` contains references to nodes in `this.root`, we can modify `this.root`.
        // BUT `this.root` might have been modified by previous extractions?
        // Actually, we do this in one pass. `components` are sorted by complexity.

        const newRoot = this.root; // We are modifying in place for simplicity

        // Populate parent map if not already done? 
        // Actually computeHashes populated it? No, we need to do it.
        // We can do it on the fly or pre-process.
        // Let's rely on a helper or just ensure it's populated.
        // Re-traversing to populate parentMap since computeHashes didn't do it explicitly for everyone?
        // computeHashes was recursive, we can add it there.
        // But for now let's just do a quick traverse.
        this.populateParents(newRoot);

        for (const comp of components) {
            for (const instance of comp.instances) {
                this.replaceInstanceWithComponent(instance, comp);
            }
        }

        return newRoot;
    }

    private populateParents(node: ReactAstNode) {
        if (node.children) {
            node.children.forEach(child => {
                this.parentMap.set(child, node);
                this.populateParents(child);
            });
        }
    }

    private replaceInstanceWithComponent(instance: ReactAstNode, component: ExtractedComponent) {
        const parent = this.parentMap.get(instance);
        if (!parent) return; // Already detached or root?

        // Find index in parent
        const idx = parent.children.indexOf(instance);
        if (idx === -1) return; // Already replaced?

        // Create Component Node
        const componentNode: ReactAstNode = {
            type: 'component',
            componentName: component.name,
            tagName: component.name, // Fallback
            props: {},
            children: [] // Components are leaves in this V1 extraction (unless we support slots later)
        };

        // Transfer Props
        component.props.forEach(prop => {
            if (prop.sourceAttribute) {
                // Direct attribute mapping on root
                const val = instance.props[prop.sourceAttribute];
                if (val !== undefined) {
                    componentNode.props[prop.name] = val;
                }
            } else if (prop.sourcePath) {
                // Navigate to the node using sourcePath
                let current: ReactAstNode | undefined = instance;
                for (const idx of prop.sourcePath) {
                    if (current && current.type === 'element' && current.children) {
                        current = current.children[idx];
                    } else {
                        current = undefined;
                        break;
                    }
                }

                if (current) {
                    if (prop.nodeAttribute && current.type === 'element') {
                        // Extract attribute value
                        const val = current.props[prop.nodeAttribute];
                        if (val !== undefined) {
                            // Special handling for style attributes: convert string to object expression
                            if (prop.nodeAttribute === 'style' && typeof val === 'string') {
                                try {
                                    let styleObjStr = '{';
                                    styleToObject(val, (name: string, value: string) => {
                                        if (name && value) {
                                            const camelName = name.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                                            // Handle quotes in value
                                            const safeValue = value.replace(/"/g, '\\"');
                                            styleObjStr += `${camelName}: "${safeValue}",`;
                                        }
                                    });
                                    styleObjStr += '}';
                                    componentNode.props[prop.name] = {
                                        type: 'expression',
                                        value: styleObjStr
                                    };
                                } catch (e) {
                                    console.warn(`Failed to convert style to object for prop ${prop.name}`, e);
                                    componentNode.props[prop.name] = val;
                                }
                            } else {
                                componentNode.props[prop.name] = val;
                            }
                        }
                    } else if (current.type === 'text') {
                        componentNode.props[prop.name] = current.value?.trim();
                    }
                }
            } else if (prop.sourceIndex !== undefined) {
                // DEPRECATED: Shallow
                if (instance.type === 'element' && instance.children) {
                    const child = instance.children[prop.sourceIndex];
                    if (child && child.type === 'text') {
                        componentNode.props[prop.name] = child.value?.trim();
                    }
                }
            }
        });

        // HACK: For this iteration, let's just handle attributes and 'className'.
        // Text props will follow if I have time to update the interface.

        parent.children[idx] = componentNode;
        // Update parentMap for completeness?
        this.parentMap.set(componentNode, parent);
    }




    public getComponentTemplate(component: ExtractedComponent): ReactAstNode {
        // Deep clone the template instance
        const templateClone = JSON.parse(JSON.stringify(component.template));

        // Helper to check if identifier is valid
        const getPropAccess = (name: string) => {
            const isValidId = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
            return isValidId ? `props.${name}` : `props['${name}']`;
        };

        // 1. Inject Spread Props at the beginning of the root element
        // (We use a special key starting with '...' which our JsxGenerator now handles)
        // We create a new props object to ensure order: spread first, then specific overrides
        const originalProps = templateClone.props || {};
        const newProps: Record<string, any> = {
            '...props': { type: 'expression', value: 'props' },
            'data-component-id': component.name
        };

        // Check which props are actually extracted (variable)
        const isClassNameExtracted = component.props.some(p => p.name === 'className');
        // 'style' might be extracted as 'style' name or sourceAttribute 'style'
        const isStyleExtracted = component.props.some(p => p.name === 'style' || p.sourceAttribute === 'style');


        // 2. Handle ClassName Merging
        const originalClass = originalProps['class'];
        if (isClassNameExtracted) {
            // If extracted, the usage (<Component className="...">) will provide the FULL class string.
            // We should NOT prepend the original template class, otherwise we get duplication/conflicts.
            newProps['class'] = {
                type: 'expression',
                value: 'props.className'
            };
        } else {
            // If NOT extracted (constant class), we keep the original.
            // We still append props.className to allow manual overrides if desired, 
            // though generated code won't use it by default.
            if (originalClass) {
                newProps['class'] = {
                    type: 'expression',
                    value: `\`${originalClass} \${props.className || ""}\``
                };
            } else {
                newProps['class'] = {
                    type: 'expression',
                    value: 'props.className'
                };
            }
        }

        // 3. Handle Style Merging
        const originalStyle = originalProps['style'];

        if (isStyleExtracted) {
            // If extracted, usage provides full style. Do not merge with template's style.
            newProps['style'] = {
                type: 'expression',
                value: 'props.style'
            };
        } else {
            // Not extracted: constant style. Merge with potential props.style.
            if (originalStyle && typeof originalStyle === 'string') {
                try {
                    let styleObjStr = '{';
                    styleToObject(originalStyle, (name: string, value: string) => {
                        if (name && value) {
                            const camelName = name.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                            const safeValue = value.replace(/'/g, "\\'");
                            styleObjStr += `${camelName}: '${safeValue}',`;
                        }
                    });
                    styleObjStr += '}';

                    newProps['style'] = {
                        type: 'expression',
                        value: `{ ...${styleObjStr}, ...props.style }`
                    };
                } catch (e) {
                    newProps['style'] = {
                        type: 'expression',
                        value: 'props.style'
                    };
                }
            } else {
                newProps['style'] = {
                    type: 'expression',
                    value: 'props.style'
                };
            }
        }

        // 4. Restore other original props (that are not class/style)
        Object.keys(originalProps).forEach(k => {
            if (k !== 'class' && k !== 'style') {
                newProps[k] = originalProps[k];
            }
        });

        templateClone.props = newProps;


        // 5. Inject Extracted Props (Variable Content)
        component.props.forEach(prop => {
            if (prop.sourceAttribute) {
                // Skip if handled by general merge logic above
                if (prop.name === 'className') return;
                if (prop.name === 'style') return;

                if (newProps[prop.sourceAttribute] !== undefined || prop.sourceAttribute) {
                    newProps[prop.sourceAttribute] = {
                        type: 'expression',
                        value: getPropAccess(prop.name)
                    };
                }

            } else if (prop.sourcePath) {
                // Deep nodes
                let current = templateClone;
                const path = [...prop.sourcePath];

                if (prop.nodeAttribute) {
                    // Attribute update on element
                    let targetNode = templateClone;
                    for (const idx of path) {
                        if (targetNode.type === 'element' && targetNode.children) {
                            targetNode = targetNode.children[idx];
                        } else {
                            targetNode = null;
                            break;
                        }
                    }

                    if (targetNode && targetNode.type === 'element') {
                        // Direct replacement for attributes
                        targetNode.props[prop.nodeAttribute] = {
                            type: 'expression',
                            value: getPropAccess(prop.name)
                        };
                    }
                } else {
                    // Node replacement (Text or whole child)
                    const parentPath = [...path];
                    const targetIndex = parentPath.pop();

                    if (targetIndex !== undefined) {
                        let parentNode = templateClone;
                        for (const idx of parentPath) {
                            if (parentNode.type === 'element' && parentNode.children) {
                                parentNode = parentNode.children[idx];
                            } else {
                                parentNode = null;
                                break;
                            }
                        }

                        if (parentNode && parentNode.type === 'element' && parentNode.children) {
                            parentNode.children[targetIndex] = {
                                type: 'expression',
                                value: getPropAccess(prop.name),
                                props: {},
                                children: []
                            };
                        }
                    }
                }
            } else if (prop.sourceIndex !== undefined) {
                // Component-level text children (Deprecated path but kept for safety)
                if (templateClone.children && templateClone.children[prop.sourceIndex]) {
                    templateClone.children[prop.sourceIndex] = {
                        type: 'expression',
                        value: getPropAccess(prop.name),
                        props: {},
                        children: []
                    };
                }
            }
        });

        return templateClone;
    }


    public extract(): ExtractedComponent[] {
        console.log('Starting extraction (ReactAST)...');
        this.computeHashes(this.root);
        console.log(`Total unique structure hashes: ${this.structureCounts.size}`);

        const candidates = this.findCandidates(); // returns { hash, instances, complexity }[]
        console.log(`Found ${candidates.length} candidates. Analyzing props...`);

        const extractedComponents = candidates.map((c, index) => this.analyzeCandidate(c, index));

        return extractedComponents;
    }

    private analyzeCandidate(candidate: { hash: string, instances: ReactAstNode[], complexity: number }, index: number): ExtractedComponent {
        const instances = candidate.instances;
        const template = instances[0];
        const props: ExtractedProp[] = [];

        // Recursive helper to find all variance (text and attributes)
        const findAndAnalyzeDeepVariance = (
            templateNode: ReactAstNode,
            path: number[]
        ) => {
            if (templateNode.type === 'element') {
                // 1. Check Attributes of the current node (if path is not empty, i.e., deep node)
                // Root node (path []) attributes are handled differently? 
                // Actually, let's handle everything uniformly here, but we need to check duplicates for root.
                // Existing logic handled root separately. Let's keep root logic separate for cleaner extracted prop names (no index suffix).

                if (path.length > 0) {
                    const allDeepAttrs = new Set<string>();
                    // Find all collected attributes at this path
                    const validInstances: ReactAstNode[] = [];

                    instances.forEach(inst => {
                        let current = inst;
                        let valid = true;
                        for (const idx of path) {
                            if (current.type === 'element' && current.children && current.children[idx]) {
                                current = current.children[idx];
                            } else {
                                valid = false; // Structure mismatch despite hash match?
                                break;
                            }
                        }
                        if (valid && current.type === 'element') {
                            validInstances.push(current);
                            Object.keys(current.props || {}).forEach(k => allDeepAttrs.add(k));
                        }
                    });

                    allDeepAttrs.forEach(attr => {
                        if (attr === 'data-layer-id') return; // Ignore internal ID
                        // We allow 'style' and 'class' variance for deep nodes if they differ

                        const values = new Set<string>();
                        let missingInSome = false;

                        validInstances.forEach(node => {
                            const val = node.props[attr];
                            if (val !== undefined) values.add(val);
                            else missingInSome = true;
                        });

                        // If we have fewer valid instances than total instances, it also counts as "missing in some"
                        if (validInstances.length < instances.length) missingInSome = true;

                        if (values.size > 1 || (values.size === 1 && missingInSome)) {
                            // Found variance!
                            const propIndex = props.length + 1;
                            const safeAttrName = attr.replace(/[^a-zA-Z0-9]/g, '');
                            const name = `${safeAttrName}${propIndex}`; // e.g. src1, style2

                            props.push({
                                name,
                                type: 'string',
                                isOptional: missingInSome,
                                sourcePath: path,
                                nodeAttribute: attr
                            });
                        }
                    });
                }

                // 2. Recurse children
                templateNode.children.forEach((child, idx) => {
                    const currentPath = [...path, idx];
                    if (child.type === 'text') {
                        // Check text variance
                        const values = new Set<string>();
                        instances.forEach(inst => {
                            let current = inst;
                            let valid = true;
                            for (const p of path) {
                                if (current.type === 'element' && current.children[p]) {
                                    current = current.children[p];
                                } else {
                                    valid = false; break;
                                }
                            }
                            if (valid && current.type === 'element') {
                                const target = current.children[idx];
                                if (target && target.type === 'text') {
                                    values.add(target.value?.trim() || '');
                                }
                            }
                        });

                        if (values.size > 1) {
                            const propIndex = props.length + 1;
                            props.push({
                                name: `text${propIndex}`,
                                type: 'string',
                                isOptional: false,
                                sourcePath: currentPath
                            });
                        }
                    } else if (child.type === 'element') {
                        findAndAnalyzeDeepVariance(child, currentPath);
                    }
                });
            }
        };

        // 1. Root Attributes Analysis (Keep existing logic for better naming)
        const allAttrNames = new Set<string>();
        instances.forEach(inst => {
            if (inst.type === 'element') Object.keys(inst.props).forEach(k => allAttrNames.add(k));
        });

        allAttrNames.forEach(attrName => {
            if (attrName === 'class' || attrName === 'data-layer-id') return;

            const values = new Set<string>();
            let missingInSome = false;

            instances.forEach(inst => {
                if (inst.type === 'element') {
                    if (inst.props[attrName] !== undefined) values.add(inst.props[attrName]);
                    else missingInSome = true;
                }
            });

            if (values.size > 1 || missingInSome) {
                props.push({
                    name: attrName, // Root props keep their name
                    type: 'string',
                    isOptional: missingInSome,
                    sourceAttribute: attrName
                });
            }
        });

        // 2. Root ClassName Analysis
        const classValues = new Set<string>();
        instances.forEach(inst => {
            if (inst.type === 'element') classValues.add(inst.props['class'] || '');
        });

        if (classValues.size > 1) {
            props.push({
                name: 'className',
                type: 'string',
                isOptional: true,
                sourceAttribute: 'class'
            });
        }

        // 3. Deep Analysis (Text + Deep Attributes)
        findAndAnalyzeDeepVariance(template, []);

        // 4. Find Example Instance ID
        let exampleInstanceId: string | undefined;
        for (const inst of instances) {
            if (inst.type === 'element' && inst.props['data-layer-id']) {
                exampleInstanceId = inst.props['data-layer-id'];
                break;
            }
        }

        return {
            name: `Component_${candidate.hash}`,
            hash: candidate.hash,
            template,
            props,
            instances,
            exampleInstanceId
        };
    }

    private computeHashes(node: ReactAstNode): NodeHash | null {
        // Text nodes
        if (node.type === 'text') {
            return null; // No structure hash for text, handled by parent
        }

        // Comments
        if (node.type === 'comment') return null;

        // Container / Root
        if (node.type === 'root') {
            node.children.forEach(child => this.computeHashes(child));
            return null;
        }

        // Elements
        if (node.type === 'element') {
            const tagName = node.tagName || 'div';
            const classes = node.props['class'] || '';

            // 提取视觉样式特征（用于区分样式差异明显的元素）
            const visualFeatures = this.extractVisualFeatures(classes);

            // 提取资源路径特征（用于区分使用不同图片/SVG的元素）
            const assetFeatures = this.extractAssetFeatures(node);

            // Process children
            let childStructureStr = '';
            let childContentStr = '';
            let complexity = 1;

            node.children.forEach(child => {
                if (child.type === 'element') {
                    const h = this.computeHashes(child);
                    if (h) {
                        childStructureStr += h.structureHash;
                        childContentStr += h.contentHash;
                        complexity += h.complexity;
                    }
                } else if (child.type === 'text') {
                    childContentStr += `|text:${child.value?.trim()}|`;
                }
            });

            // Structure Hash: Tag + VisualFeatures + AssetFeatures + ChildrenTopology
            // 加入视觉特征和资源特征避免样式/资源差异大的元素被错误合并
            const structureInput = `${tagName}|${visualFeatures}|${assetFeatures}|(${childStructureStr})`;
            const structureHash = crypto.createHash('md5').update(structureInput).digest('hex').substring(0, 8);

            // Content Hash: StructureHASH + Props + ChildrenContent
            const propsStr = Object.entries(node.props)
                .filter(([k, _]) => k !== 'class')
                .map(([k, v]) => `${k}=${v}`)
                .sort()
                .join(';');

            const contentInput = `${structureHash}|${classes}|${propsStr}|[${childContentStr}]`;
            const contentHash = crypto.createHash('md5').update(contentInput).digest('hex').substring(0, 8);

            const result: NodeHash = {
                structureHash,
                contentHash,
                complexity,
                node
            };

            this.hashMap.set(node, result);

            if (!this.structureCounts.has(structureHash)) {
                this.structureCounts.set(structureHash, []);
            }
            this.structureCounts.get(structureHash)!.push(node);

            return result;
        }

        return null;
    }

    /**
     * 提取视觉样式特征
     * 用于区分结构相似但样式差异明显的元素
     */
    private extractVisualFeatures(classes: string): string {
        const features: string[] = [];

        // 提取文字大小 (text-[Xpx])
        const textSizeMatch = classes.match(/text-\[(\d+)px\]/);
        if (textSizeMatch) {
            features.push(`ts:${textSizeMatch[1]}`);
        }

        // 提取文字颜色 (text-[rgba(...)])
        const textColorMatch = classes.match(/text-\[(rgba?\([^)]+\))\]/);
        if (textColorMatch) {
            // 简化颜色表示：只取 RGB 主要值
            const colorStr = textColorMatch[1];
            const rgbMatch = colorStr.match(/rgba?\((\d+),(\d+),(\d+)/);
            if (rgbMatch) {
                features.push(`tc:${rgbMatch[1]}-${rgbMatch[2]}-${rgbMatch[3]}`);
            }
        }

        // 提取背景色 (bg-[rgba(...)] 或 bg-[#...])
        const bgColorMatch = classes.match(/bg-\[(rgba?\([^)]+\)|#[a-fA-F0-9]+)\]/);
        if (bgColorMatch) {
            const colorStr = bgColorMatch[1];
            if (colorStr.startsWith('#')) {
                features.push(`bg:${colorStr}`);
            } else {
                const rgbMatch = colorStr.match(/rgba?\((\d+),(\d+),(\d+)/);
                if (rgbMatch) {
                    features.push(`bg:${rgbMatch[1]}-${rgbMatch[2]}-${rgbMatch[3]}`);
                }
            }
        }

        // 提取字重 (font-bold, font-medium, font-normal)
        if (classes.includes('font-bold')) {
            features.push('fw:bold');
        } else if (classes.includes('font-medium')) {
            features.push('fw:medium');
        } else if (classes.includes('font-normal')) {
            features.push('fw:normal');
        }

        return features.join('|');
    }

    /**
     * 提取资源路径特征
     * 用于区分结构相似但使用不同图片/SVG的元素
     */
    private extractAssetFeatures(node: ReactAstNode): string {
        const features: string[] = [];

        // 收集当前节点及其直接子节点的资源路径
        const collectAssets = (n: ReactAstNode, depth: number) => {
            if (depth > 2) return; // 只检查前两层

            if (n.type === 'element') {
                // 检查 src 属性（img 标签）
                const src = n.props['src'];
                if (src && typeof src === 'string') {
                    // 提取文件名作为特征（不包含路径和扩展名）
                    const filename = src.split('/').pop()?.replace(/\.[^.]+$/, '') || '';
                    if (filename) {
                        features.push(`src:${filename}`);
                    }
                }

                // 检查 style 中的 backgroundImage
                const style = n.props['style'];
                if (style && typeof style === 'string') {
                    const bgMatch = style.match(/url\(['"]?([^'")\s]+)['"]?\)/);
                    if (bgMatch) {
                        const bgFilename = bgMatch[1].split('/').pop()?.replace(/\.[^.]+$/, '') || '';
                        if (bgFilename) {
                            features.push(`bg:${bgFilename}`);
                        }
                    }
                }

                // 递归检查子节点
                if (n.children) {
                    n.children.forEach(child => collectAssets(child, depth + 1));
                }
            }
        };

        collectAssets(node, 0);
        return features.sort().join('|');
    }

    private findCandidates() {
        const candidates: { hash: string, instances: ReactAstNode[], complexity: number }[] = [];

        for (const [hash, instances] of this.structureCounts.entries()) {
            if (instances.length < 2) continue;

            const complexity = this.hashMap.get(instances[0])!.complexity;
            // Filter trivial nodes
            if (complexity < 3) continue;

            candidates.push({ hash, instances, complexity });
        }

        return candidates.sort((a, b) => b.complexity - a.complexity);
    }
}
