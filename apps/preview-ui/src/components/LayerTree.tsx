import { useMemo, useState } from 'react';
import type { IRNode } from '../types';
import { useEffect } from 'react';

type Props = {
  nodes: IRNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

type TreeNode = IRNode & { children: TreeNode[] };

function buildTree(nodes: IRNode[] | undefined): TreeNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.map(node => ({
    ...node,
    children: buildTree(node.content?.type === 'children' ? node.content.nodes : [])
  }));
}

function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  if (!query) return nodes;
  const q = query.toLowerCase();
  const walk = (n: TreeNode): TreeNode | null => {
    const selfMatch = (n.name || '').toLowerCase().includes(q) || (n.type || '').toLowerCase().includes(q);
    const filteredChildren = n.children.map(walk).filter(Boolean) as TreeNode[];
    if (selfMatch || filteredChildren.length) {
      return { ...n, children: filteredChildren };
    }
    return null;
  };
  return nodes.map(walk).filter(Boolean) as TreeNode[];
}

function Icon({ type, svgContent }: { type?: string; svgContent?: unknown }) {
  const t = (type || '').toUpperCase();
  let name = 'square';
  if (svgContent) name = 'path';
  else if (t === 'FRAME') name = 'frame-corners';
  else if (t === 'TEXT') name = 'text-t';
  else if (t === 'RECTANGLE') name = 'rectangle';
  else if (t === 'ELLIPSE') name = 'circle';
  else if (t === 'GROUP') name = 'folder';
  else if (t === 'VECTOR') name = 'path';
  else if (t === 'COMPONENT') name = 'cube';
  else if (t === 'INSTANCE') name = 'diamonds-four';
  else if (t === 'LINE') name = 'line-segment';
  else if (t === 'POLYGON') name = 'polygon';
  else if (t === 'STAR') name = 'star';
  return <img className="layer-icon" src={`/icons/${name}.svg`} alt={t || 'node'} />;
}

function renderTree(
  nodes: TreeNode[],
  depth: number,
  expandedSet: Set<string>,
  onToggle: (id: string) => void,
  selectedId: string | null,
  onSelect: (id: string) => void
) {
  return nodes.map(node => {
    const expanded = expandedSet.has(node.id);
    const hasChildren = node.children.length > 0;
    const row = (
      <div key={node.id}>
        <div
          className={`layer-row ${selectedId === node.id ? 'selected' : ''}`}
          style={{ paddingLeft: 12 + depth * 14 }}
          onClick={() => onSelect(node.id)}
        >
          {hasChildren ? (
            <button className="toggle" onClick={e => { e.stopPropagation(); onToggle(node.id); }}>
              {expanded ? '▾' : '▸'}
            </button>
          ) : (
            <span className="toggle placeholder" />
          )}
          <Icon type={node.type} svgContent={(node as any).svgContent} />
          <span className="layer-name">{node.name || node.id}</span>
          <span className="layer-type">{node.type}</span>
        </div>
        {hasChildren && expanded ? renderTree(node.children, depth + 1, expandedSet, onToggle, selectedId, onSelect) : null}
      </div>
    );
    return row;
  });
}

export function LayerTree({ nodes, selectedId, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const tree = useMemo(() => buildTree(nodes), [nodes]);
  const filtered = useMemo(() => filterTree(tree, query), [tree, query]);

  useEffect(() => {
    const collect = (arr: TreeNode[], acc: Set<string>) => {
      for (const n of arr) {
        acc.add(n.id);
        if (n.children.length) collect(n.children, acc);
      }
    };
    const acc = new Set<string>();
    collect(tree, acc);
    setExpanded(acc);
  }, [nodes]);

  const handleToggle = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="panel">
      <div className="panel__header">
        <div className="panel__title">图层</div>
        <div className="panel__actions">
          <input
            className="input"
            placeholder="筛选名称/类型"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="panel__body scroll">
        {filtered.length === 0 ? <div className="empty">暂无节点</div> : null}
        <div className="layer-tree">
          {renderTree(filtered, 0, expanded, handleToggle, selectedId, onSelect)}
        </div>
      </div>
    </div>
  );
}
