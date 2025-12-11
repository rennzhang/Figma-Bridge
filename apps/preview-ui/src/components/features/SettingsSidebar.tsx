import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Settings, Download, Database, Info } from "lucide-react";

export function SettingsSidebar() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "preferences";

  const tabs = [
    {
      id: "preferences",
      label: t("translations.settings.preferences"),
      icon: Settings,
    },
    {
      id: "export",
      label: t("translations.settings.tabs.export"),
      icon: Download,
    },
    {
      id: "cache",
      label: t("translations.settings.cache"),
      icon: Database,
    },
    {
      id: "about",
      label: t("translations.settings.about"),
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
