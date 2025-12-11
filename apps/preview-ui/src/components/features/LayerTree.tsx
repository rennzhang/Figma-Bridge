import { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Layers,
  Type,
  Image as ImageIcon,
  Frame,
  Box,
  Component,
  Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface LayerNode {
  id: string;
  name: string;
  type: string;
  content?: {
    type: string;
    nodes?: LayerNode[];
  };
  children?: LayerNode[]; // Legacy support if needed
}

interface LayerTreeProps {
  nodes: LayerNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function getLayerIcon(type: string) {
  switch (type) {
    case "FRAME":
    case "SECTION":
      return <Frame className="mr-2 h-3 w-3 opacity-70" />;
    case "TEXT":
      return <Type className="mr-2 h-3 w-3 opacity-70" />;
    case "RECTANGLE":
    case "ELLIPSE":
    case "VECTOR":
    case "LINE":
      return <ImageIcon className="mr-2 h-3 w-3 opacity-70" />;
    case "INSTANCE":
      return <Copy className="mr-2 h-3 w-3 opacity-70" />;
    case "COMPONENT":
      return <Component className="mr-2 h-3 w-3 opacity-70" />;
    case "GROUP":
      return <Box className="mr-2 h-3 w-3 opacity-70" />;
    default:
      return <Layers className="mr-2 h-3 w-3 opacity-70" />;
  }
}

function LayerItem({
  node,
  level,
  selectedId,
  onSelect,
}: {
  node: LayerNode;
  level: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);

  // Determine children from either content.nodes (IR format) or children (Legacy format)
  const children =
    node.content?.type === "children" && node.content.nodes
      ? node.content.nodes
      : node.children;

  const hasChildren = children && children.length > 0;
  const isSelected = selectedId === node.id;

  return (
    <div>
      <div
        className={cn(
          "flex items-center py-1 px-2 hover:bg-accent/50 cursor-pointer text-sm select-none",
          isSelected && "bg-accent text-accent-foreground"
        )}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
        onClick={() => onSelect(node.id)}
      >
        <div
          className="mr-1 h-4 w-4 flex items-center justify-center shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
        >
          {hasChildren &&
            (expanded ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            ))}
        </div>
        {getLayerIcon(node.type)}
        <span className="truncate">{node.name}</span>
      </div>
      {hasChildren && expanded && (
        <div>
          {children!.map((child) => (
            <LayerItem
              key={child.id}
              node={child}
              level={level + 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import { useTranslation } from "react-i18next";

export function LayerTree({ nodes, selectedId, onSelect }: LayerTreeProps) {
  const { t } = useTranslation();

  if (!nodes || nodes.length === 0) {
    return (
      <div className="p-4 text-sm text-muted-foreground text-center">
        {t("translations.sidebar.noLayers")}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {nodes.map((node) => (
        <LayerItem
          key={node.id}
          node={node}
          level={0}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
