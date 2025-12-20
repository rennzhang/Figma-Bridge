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

// Semantic class names that indicate a reusable component
const SEMANTIC_COMPONENT_PATTERNS = [
    // UI Components
    'btn', 'button', 'icon', 'tag', 'badge', 'chip', 'avatar',
    // Layout Components
    'nav', 'navbar', 'sidebar', 'header', 'footer', 'menu', 'menubar',
    'toolbar', 'tab', 'tabs', 'tabbar', 'panel', 'card', 'modal', 'dialog',
    'popup', 'tooltip', 'dropdown', 'drawer', 'toast',
    // Form Components
    'input', 'select', 'checkbox', 'radio', 'switch', 'slider', 'toggle',
    'form', 'field', 'label',
    // List Components
    'item', 'list-item', 'row', 'cell', 'option',
    // Status Components
    'status', 'indicator', 'progress', 'loader', 'spinner',
];

/**
 * Extract semantic name from class attribute
 * Returns the first semantic class found, or null
 */
function extractSemanticName(classes: string): string | null {
    if (!classes) return null;
    const classList = classes.split(/\s+/);

    for (const cls of classList) {
        // Skip tailwind utility classes
        if (cls.startsWith('w-[') || cls.startsWith('h-[') ||
            cls.startsWith('left-[') || cls.startsWith('top-[') ||
            cls.startsWith('bg-[') || cls.startsWith('text-[') ||
            cls.startsWith('flex') || cls.startsWith('absolute') ||
            cls.startsWith('relative') || cls.startsWith('z-[') ||
            cls.startsWith('gap-[') || cls.startsWith('px-[') ||
            cls.startsWith('py-[') || cls.startsWith('p-[') ||
            cls.startsWith('m-[') || cls.startsWith('rounded-[') ||
            cls.startsWith('overflow-') || cls.startsWith('self-') ||
            cls.startsWith('grow') || cls.startsWith('shrink') ||
            cls.startsWith('min-') || cls.startsWith('max-') ||
            cls.startsWith('basis-') || cls.startsWith('opacity-[') ||
            cls.startsWith('justify-') || cls.startsWith('items-') ||
            cls === 'frame' || cls === 'shape' || cls === 'rect' ||
            cls === 'svg-container' || cls === 'text') {
            continue;
        }

        // Check if it's a semantic component name
        for (const pattern of SEMANTIC_COMPONENT_PATTERNS) {
            if (cls === pattern || cls.startsWith(pattern + '-') || cls.endsWith('-' + pattern)) {
                return cls;
            }
        }

        // Return any non-utility class as potential semantic name
        if (!/^[a-z]+-\[/.test(cls) && cls.length > 2) {
            return cls;
        }
    }

    return null;
}

/**
 * Convert semantic class name to PascalCase component name
 */
function semanticToPascalCase(semantic: string): string {
    return semantic
        .split(/[-_]/)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join('');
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
                    } else if (current.type === 'component' && prop.nodeAttribute) {
                        // Extract prop from child component
                        const val = current.props[prop.nodeAttribute];
                        if (val !== undefined) {
                            componentNode.props[prop.name] = val;
                        }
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

        // Build a list of internal prop names that should NOT be spread to DOM
        // These are generated variant props like className3, style2, text1, src1, etc.
        const internalPropNames = component.props
            .filter(p => p.sourcePath && p.sourcePath.length > 0) // Only deep props with numeric suffix
            .map(p => p.name);

        // Generate spread expression that filters out internal props
        let spreadValue = 'props';
        if (internalPropNames.length > 0) {
            const filterList = internalPropNames.map(n => `"${n}"`).join(',');
            spreadValue = `Object.fromEntries(Object.entries(props).filter(([k]) => ![${filterList}].includes(k)))`;
        }

        const newProps: Record<string, any> = {
            '...props': { type: 'expression', value: spreadValue },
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

                    if (targetNode) {
                        if (targetNode.type === 'element') {
                            // Direct replacement for attributes
                            targetNode.props[prop.nodeAttribute] = {
                                type: 'expression',
                                value: getPropAccess(prop.name)
                            };
                        } else if (targetNode.type === 'component') {
                            // Prop bubbling: pass prop to child component
                            targetNode.props[prop.nodeAttribute] = {
                                type: 'expression',
                                value: getPropAccess(prop.name)
                            };
                        }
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


    /**
     * Extract components WITHOUT replacing the AST.
     * This allows the caller to deduplicate names before replacement.
     */
    public extractWithoutReplacement(): ExtractedComponent[] {
        console.log('Starting extraction (ReactAST)...');
        this.computeHashes(this.root);
        console.log(`Total unique structure hashes: ${this.structureCounts.size}`);

        // Ensure parents are populated for replacement logic
        this.populateParents(this.root);

        const candidates = this.findCandidates(); // returns { hash, instances, complexity }[]
        console.log(`Found ${candidates.length} candidates. Analyzing props...`);

        const extractedComponents: ExtractedComponent[] = [];

        // Analyze all candidates without replacing
        for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i];
            const extracted = this.analyzeCandidate(candidate, i);
            extractedComponents.push(extracted);
        }

        return extractedComponents;
    }

    /**
     * Replace instances in the AST with component nodes.
     * Call this AFTER deduplicating component names.
     */
    public replaceAndGetCompositeAST(components: ExtractedComponent[]): ReactAstNode {
        // Ensure parents are populated
        this.populateParents(this.root);

        // Replace in order (smaller components first)
        for (const comp of components) {
            for (const instance of comp.instances) {
                this.replaceInstanceWithComponent(instance, comp);
            }
        }

        return this.root;
    }

    /**
     * Legacy method: Extract AND replace in one step.
     * @deprecated Use extractWithoutReplacement() + replaceAndGetCompositeAST() for proper name deduplication
     */
    public extract(): ExtractedComponent[] {
        console.log('Starting extraction (ReactAST)...');
        this.computeHashes(this.root);
        console.log(`Total unique structure hashes: ${this.structureCounts.size}`);

        // Ensure parents are populated for replacement logic
        this.populateParents(this.root);

        const candidates = this.findCandidates(); // returns { hash, instances, complexity }[]
        console.log(`Found ${candidates.length} candidates. Analyzing props...`);

        const extractedComponents: ExtractedComponent[] = [];

        // Incremental Extraction: Bottom-Up
        for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i];

            // 1. Analyze (on the potentially modified AST)
            // Because we replaced children with Components in previous iterations,
            // this analysis will see Component nodes and use the new Prop Bubbling logic.
            const extracted = this.analyzeCandidate(candidate, i);
            extractedComponents.push(extracted);

            // 2. Replace immediately so subsequent (larger) components see the change
            for (const instance of extracted.instances) {
                this.replaceInstanceWithComponent(instance, extracted);
            }
        }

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
                    } else if (child.type === 'component') {
                        // Analyze props of the child component
                        const allProps = new Set<string>();
                        // Collect all props present on the template component
                        Object.keys(child.props || {}).forEach(k => allProps.add(k));

                        allProps.forEach(propName => {
                            if (propName === 'data-component-id') return;
                            if (propName.startsWith('...')) return; // ignore spread

                            const values = new Set<string>();
                            let missingInSome = false;

                            instances.forEach(inst => {
                                let current = inst;
                                let valid = true;
                                for (const p of path) {
                                    if (current.type === 'element' && current.children && current.children[p]) {
                                        current = current.children[p];
                                    } else {
                                        valid = false;
                                        break;
                                    }
                                }

                                // Navigate one more step to the child component
                                if (valid && current.type === 'element' && current.children[idx]) {
                                    const target = current.children[idx];
                                    if (target.type === 'component') {
                                        const val = target.props[propName];
                                        let valStr = '';
                                        if (val && typeof val === 'object' && val.type === 'expression') {
                                            valStr = val.value;
                                        } else {
                                            valStr = String(val);
                                        }

                                        if (val !== undefined) values.add(valStr);
                                        else missingInSome = true;
                                    } else {
                                        // Should not happen if structural hash matches
                                        // But technically possible if collision?
                                        missingInSome = true;
                                    }
                                } else {
                                    missingInSome = true;
                                }
                            });


                            if (values.size > 1 || (values.size === 1 && missingInSome)) {
                                // Found variance in child component prop!
                                const propIndex = props.length + 1;
                                const safePropName = propName.replace(/[^a-zA-Z0-9]/g, '');
                                const name = `${safePropName}${propIndex}`;

                                props.push({
                                    name,
                                    type: 'string',
                                    isOptional: missingInSome,
                                    sourcePath: currentPath,
                                    nodeAttribute: propName
                                });
                            }
                        });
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

        // 5. Generate Component Name (Semantic or Hash-based)
        let componentName: string;
        const templateClasses = template.type === 'element' ? (template.props['class'] || '') : '';
        const semanticName = extractSemanticName(templateClasses);

        if (semanticName) {
            componentName = semanticToPascalCase(semanticName);
        } else {
            componentName = `Component_${candidate.hash}`;
        }

        return {
            name: componentName,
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
            // UPDATE: We remove specific asset filenames from structure hash to allow reusing components 
            // that only differ by image source.
            // const assetFeatures = this.extractAssetFeatures(node);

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

            // Structure Hash: Tag + ChildrenTopology
            // Removed assetFeatures AND visualFeatures so Card(red) and Card(blue) have SAME structure hash.
            const structureInput = `${tagName}|(${childStructureStr})`;
            const structureHash = crypto.createHash('md5').update(structureInput).digest('hex').substring(0, 8);

            // Content Hash: StructureHASH + Props + ChildrenContent
            const propsStr = Object.entries(node.props)
                .filter(([k, _]) => k !== 'class')
                .map(([k, v]) => `${k}=${v}`)
                .sort()
                .join(';');

            // We include visualFeatures (classes) in contentHash so they are detected as variants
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
        // ... implementation ...
        return ''; // Unused now in structure hash
    }

    /**
     * 提取资源路径特征
     * 用于区分结构相似但使用不同图片/SVG的元素
     */
    private extractAssetFeatures(node: ReactAstNode): string {
        // ... implementation ...
        return '';
    }

    private findCandidates() {
        const candidates: { hash: string, instances: ReactAstNode[], complexity: number }[] = [];

        // 组件提取策略：
        // - 多实例组件（instanceCount >= 2）：为了代码复用，即使小组件也值得提取
        // - 单实例组件：不提取，保持内联在 Page 中，避免过度碎片化

        for (const [hash, instances] of this.structureCounts.entries()) {
            // 单实例：不提取，无复用价值
            if (instances.length < 2) {
                continue;
            }

            // 多实例：提取为组件以实现复用
            const complexity = this.hashMap.get(instances[0])!.complexity;
            // 过滤过于简单的节点（如单个 div 包裹）
            if (complexity < 3) continue;

            candidates.push({ hash, instances, complexity });
        }

        // 按复杂度升序排序（Bottom-Up）
        // 确保小组件先被提取，大组件后提取时能看到已替换的子组件
        return candidates.sort((a, b) => a.complexity - b.complexity);
    }
}
