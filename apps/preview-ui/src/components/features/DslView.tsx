import { useEffect, useState } from "react";
import { usePreview } from "@/context/PreviewContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Loader2, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";

interface DslSidebarProps {
  files: string[];
  selectedFile: string | null;
  onSelect: (file: string) => void;
  loading?: boolean;
}

export function DslSidebar({
  files,
  selectedFile,
  onSelect,
  loading,
}: DslSidebarProps) {
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="animate-spin mx-auto" />
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        {t("translations.dsl.noFiles")}
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-2 space-y-1">
        {files.map((file) => (
          <Button
            key={file}
            variant={selectedFile === file ? "secondary" : "ghost"}
            className="w-full justify-start text-sm font-normal"
            onClick={() => onSelect(file)}
          >
            <FileText className="mr-2 h-4 w-4" />
            {file}
          </Button>
        ))}
      </div>
    </ScrollArea>
  );
}

interface DslContentProps {
  selectedFile: string | null;
}

import { DiffEditor } from "@monaco-editor/react";
import { Slider } from "@/components/ui/slider";
import { Columns, Layers, Code2, Maximize2, Minimize2 } from "lucide-react";

// ... (imports)

export function DslContent({ selectedFile }: DslContentProps) {
  const { state, updateState } = usePreview();
  const [directHtml, setDirectHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();

  const [viewMode, setViewMode] = useState<"side-by-side" | "overlay" | "code">(
    "side-by-side"
  );
  const [opacity, setOpacity] = useState(50);

  // ... (useEffect for loading file)

  if (!selectedFile) {
    // ... (return empty state)
  }

  const pipelineHtml = state.compareHtml || state.html;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b px-4 py-2 bg-muted/20">
        <div className="flex items-center gap-2">
          <span className="font-medium">{selectedFile}</span>
          {loading && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
        </div>

        <div className="flex items-center gap-2">
          {viewMode === "overlay" && (
            <div className="flex items-center gap-2 mr-4 w-32">
              <span className="text-xs text-muted-foreground">Opacity</span>
              <Slider
                value={[opacity]}
                onValueChange={(val) => setOpacity(val[0])}
                max={100}
                step={1}
              />
            </div>
          )}

          <div className="flex items-center bg-background rounded-md border p-1">
            <Button
              variant={viewMode === "side-by-side" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode("side-by-side")}
              title="Side by Side"
            >
              <Columns className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "overlay" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode("overlay")}
              title="Overlay"
            >
              <Layers className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "code" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode("code")}
              title="Code Diff"
            >
              <Code2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-background overflow-hidden relative">
        {viewMode === "side-by-side" && (
          <div className="grid grid-cols-2 h-full gap-px bg-border">
            <div className="bg-background flex flex-col h-full overflow-hidden">
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground border-b text-center">
                {t("translations.dsl.directRender")}
              </div>
              <iframe
                className="flex-1 w-full border-none"
                srcDoc={directHtml || ""}
                title="Direct Render"
              />
            </div>
            <div className="bg-background flex flex-col h-full overflow-hidden">
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground border-b text-center">
                {t("translations.dsl.pipelineRender")}
              </div>
              <iframe
                className="flex-1 w-full border-none"
                srcDoc={pipelineHtml || ""}
                title="Pipeline Render"
              />
            </div>
          </div>
        )}

        {viewMode === "overlay" && (
          <div className="relative w-full h-full">
            <div className="absolute inset-0 bg-background">
              <iframe
                className="w-full h-full border-none"
                srcDoc={directHtml || ""}
                title="Direct Render"
              />
            </div>
            <div
              className="absolute inset-0 bg-background pointer-events-none"
              style={{ opacity: opacity / 100 }}
            >
              <iframe
                className="w-full h-full border-none"
                srcDoc={pipelineHtml || ""}
                title="Pipeline Render"
              />
            </div>
          </div>
        )}

        {viewMode === "code" && (
          <div className="h-full w-full">
            <DiffEditor
              height="100%"
              language="html"
              original={directHtml || ""}
              modified={pipelineHtml || ""}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                renderSideBySide: true,
              }}
              theme="vs-dark"
            />
          </div>
        )}
      </div>
    </div>
  );
}
