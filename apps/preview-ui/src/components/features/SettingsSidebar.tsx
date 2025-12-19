import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Settings, Download, Database, Info } from "lucide-react";

export function SettingsSidebar() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "preferences";

  const tabs = [
    {
      id: "preferences",
      label: "偏好设置",
      icon: Settings,
    },
    {
      id: "export",
      label: "导出设置",
      icon: Download,
    },
    {
      id: "cache",
      label: "缓存管理",
      icon: Database,
    },
    {
      id: "about",
      label: "关于",
      icon: Info,
    },
  ];

  return (
    <div className="flex flex-col gap-1 p-2">
      {tabs.map((tab) => (
        <Button
          key={tab.id}
          variant="ghost"
          className={cn(
            "justify-start gap-2 px-3",
            currentTab === tab.id && "bg-accent text-accent-foreground"
          )}
          onClick={() => setSearchParams({ tab: tab.id })}
        >
          <tab.icon className="h-4 w-4" />
          {tab.label}
        </Button>
      ))}
    </div>
  );
}
