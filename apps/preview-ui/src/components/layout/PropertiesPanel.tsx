import { useEffect, useState } from "react";
import { usePreview } from "@/context/PreviewContext";
import {
  extractProperties,
  findNodeByIdInIR,
  PropertySection,
} from "@/lib/properties";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

export function PropertiesPanel() {
  const { state, selectedLayerId } = usePreview();
  const [sections, setSections] = useState<PropertySection[]>([]);
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({});
  const { t } = useTranslation();

  useEffect(() => {
    async function loadProperties() {
      if (!selectedLayerId || !state.ir) {
        setSections([]);
        return;
      }

      const node = findNodeByIdInIR(selectedLayerId, state.ir);
      if (node) {
        const extracted = await extractProperties(node, t);
        setSections(extracted);

        // Expand all by default initially
        const expanded: Record<string, boolean> = {};
        extracted.forEach((s) => (expanded[s.title] = true));
        setExpandedSections((prev) => ({ ...expanded, ...prev }));
      } else {
        setSections([]);
      }
    }

    loadProperties();
  }, [selectedLayerId, state.ir, t]);

  const toggleSection = (title: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  if (!selectedLayerId) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
        {t("translations.properties.selectLayer")}
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-px bg-muted/20 pb-4">
        {sections.map((section, i) => (
          <div key={i} className="bg-background">
            <Button
              variant="ghost"
              className="flex w-full items-center justify-between rounded-none px-4 py-2 hover:bg-muted/50"
              onClick={() => toggleSection(section.title)}
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {section.title}
              </span>
              {expandedSections[section.title] ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>

            {expandedSections[section.title] && (
              <div className="px-4 pb-4 pt-2">
                {section.rows ? (
                  <div className="grid gap-2">
                    {section.rows.map((row, j) => (
                      <div
                        key={j}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-muted-foreground">
                          {row.label}
                        </span>
                        {row.html ? (
                          <span
                            className="font-medium"
                            dangerouslySetInnerHTML={{ __html: row.value }}
                          />
                        ) : (
                          <span className="font-medium">{row.value}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : section.data ? (
                  <div className="grid gap-2 text-sm">
                    {/* Custom rendering for specific section types if needed */}
                    {Object.entries(section.data).map(([key, value]) => {
                      if (typeof value === "object" && value !== null)
                        return null; // Skip complex objects for now
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between"
                        >
                          <span className="capitalize text-muted-foreground">
                            {key}
                          </span>
                          <span className="font-medium">{String(value)}</span>
                        </div>
                      );
                    })}

                    {/* Render Fills/Strokes/Effects lists */}
                    {Array.isArray(section.data.fills) &&
                      section.data.fills.map((fill: any, idx: number) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 rounded border p-2"
                        >
                          {fill.type === "SOLID" && (
                            <div
                              className="h-4 w-4 rounded border shadow-sm"
                              style={{ backgroundColor: fill.rgba }}
                            />
                          )}
                          <span className="flex-1 font-mono text-xs">
                            {fill.hex || fill.type}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {fill.opacity}%
                          </span>
                        </div>
                      ))}

                    {Array.isArray(section.data.strokes) &&
                      section.data.strokes.map((stroke: any, idx: number) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 rounded border p-2"
                        >
                          {stroke.type === "SOLID" && (
                            <div
                              className="h-4 w-4 rounded border shadow-sm"
                              style={{ backgroundColor: stroke.rgba }}
                            />
                          )}
                          <span className="flex-1 font-mono text-xs">
                            {stroke.hex || stroke.type}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {stroke.opacity}%
                          </span>
                        </div>
                      ))}
                  </div>
                ) : null}
              </div>
            )}
            <Separator />
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
