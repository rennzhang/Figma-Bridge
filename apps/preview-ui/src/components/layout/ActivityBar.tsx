import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  Layers,
  Settings,
  SplitSquareHorizontal,
  Monitor,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

interface ActivityBarProps {
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
}

export function ActivityBar({
  onToggleSidebar,
  isSidebarCollapsed,
}: ActivityBarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const currentView = location.pathname.split("/")[1] || "layers";

  const handleItemClick = (itemId: string) => {
    if (currentView === itemId) {
      // If clicking the current view, toggle the sidebar
      onToggleSidebar?.();
    } else {
      // If switching views, navigate and ensure sidebar is open if it was collapsed
      navigate(`/${itemId}`);
      if (isSidebarCollapsed) {
        onToggleSidebar?.();
      }
    }
  };

  const mainItems = [
    // { id: "layers", icon: Layers, label: t("translations.sidebar.layers") }, // 已隐藏
    {
      id: "react-compare",
      icon: SplitSquareHorizontal,
      label: "Verification",
    },
    {
      id: "fullscreen",
      icon: Monitor,
      label: "Full Preview",
    },
  ];

  const settingsItem = {
    id: "settings",
    icon: Settings,
    label: "设置",
  };
  const SettingsIcon = settingsItem.icon;

  return (
    <div className="flex w-12 flex-col items-center border-r bg-muted/40 py-4 h-screen">
      <div className="mb-4">
        <img src="/assets/logo.png" alt="Logo" className="h-8 w-8" />
      </div>
      <TooltipProvider>
        <div className="flex flex-col gap-4 w-full px-2">
          {mainItems.map((item) => {
            const Icon = item.icon;
            return (
              <Tooltip key={item.id} delayDuration={0}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-9 w-9 rounded-lg",
                      currentView === item.id &&
                        "bg-primary text-primary-foreground hover:bg-primary/90"
                    )}
                    onClick={() => handleItemClick(item.id)}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="sr-only">{item.label}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" className="flex items-center gap-4">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        <div className="mt-auto flex flex-col gap-4 w-full px-2">
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground",
                  currentView === settingsItem.id && "bg-muted text-foreground"
                )}
                onClick={() => handleItemClick(settingsItem.id)}
              >
                <SettingsIcon className="h-5 w-5" />
                <span className="sr-only">{settingsItem.label}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" className="flex items-center gap-4">
              {settingsItem.label}
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </div>
  );
}
