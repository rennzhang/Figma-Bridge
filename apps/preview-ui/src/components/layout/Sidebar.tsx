import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { PanelLeftClose } from "lucide-react";

interface SidebarProps {
  title: string;
  children: React.ReactNode;
  onCollapse?: () => void;
  headerContent?: React.ReactNode;
  hideHeader?: boolean;
}

export function Sidebar({
  title,
  children,
  onCollapse,
  headerContent,
  hideHeader,
}: SidebarProps) {
  return (
    <div className="flex h-full flex-col">
      {!hideHeader && (
        <div className="flex items-center justify-between border-b px-4 py-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onCollapse}
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      {headerContent && <div className="p-2">{headerContent}</div>}
      <ScrollArea className="flex-1">
        <div className="p-2">{children}</div>
      </ScrollArea>
    </div>
  );
}
