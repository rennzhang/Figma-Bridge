import { useState, useRef } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ActivityBar } from "./ActivityBar";
import { cn } from "@/lib/utils";
import { ImperativePanelHandle } from "react-resizable-panels";

interface MainLayoutProps {
  renderSidebar: (onCollapse: () => void) => React.ReactNode;
  content: React.ReactNode;
  properties: React.ReactNode;
  header?: React.ReactNode;
  hideSidebar?: boolean;
}

export function MainLayout({
  renderSidebar,
  content,
  properties,
  header,
  hideSidebar,
}: MainLayoutProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isPropertiesCollapsed, setIsPropertiesCollapsed] = useState(false);
  const sidebarRef = useRef<ImperativePanelHandle>(null);
  const propertiesRef = useRef<ImperativePanelHandle>(null);

  const toggleSidebar = () => {
    const panel = sidebarRef.current;
    if (panel) {
      if (isSidebarCollapsed) {
        panel.expand();
      } else {
        panel.collapse();
      }
    }
  };

  const toggleProperties = () => {
    const panel = propertiesRef.current;
    if (panel) {
      if (isPropertiesCollapsed) {
        panel.expand();
      } else {
        panel.collapse();
      }
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground overscroll-x-none">
      <ActivityBar
        onToggleSidebar={toggleSidebar}
        isSidebarCollapsed={isSidebarCollapsed}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        {header}
        <ResizablePanelGroup direction="horizontal" className="flex-1">
          {!hideSidebar && (
            <>
              <ResizablePanel
                ref={sidebarRef}
                defaultSize={20}
                minSize={15}
                maxSize={30}
                collapsible={true}
                collapsedSize={0}
                onCollapse={() => setIsSidebarCollapsed(true)}
                onExpand={() => setIsSidebarCollapsed(false)}
                className={cn(
                  "border-r transition-all duration-300 ease-in-out",
                  isSidebarCollapsed && "min-w-[0px] border-none"
                )}
              >
                {renderSidebar(toggleSidebar)}
              </ResizablePanel>

              <ResizableHandle withHandle />
            </>
          )}

          <ResizablePanel defaultSize={properties ? 60 : 80} minSize={30}>
            {content}
          </ResizablePanel>

          {properties && (
            <>
              <ResizableHandle withHandle />

              <ResizablePanel
                ref={propertiesRef}
                defaultSize={20}
                minSize={15}
                maxSize={30}
                collapsible={true}
                collapsedSize={0}
                onCollapse={() => setIsPropertiesCollapsed(true)}
                onExpand={() => setIsPropertiesCollapsed(false)}
                className={cn(
                  "flex flex-col border-l transition-all duration-300 ease-in-out",
                  isPropertiesCollapsed && "min-w-[0px]"
                )}
              >
                {properties}
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
