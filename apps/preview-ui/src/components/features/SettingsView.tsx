import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2 } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "react-i18next";

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "preferences";

  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<any>({});
  const [exportConfig, setExportConfig] = useState<any>({});
  const [languages, setLanguages] = useState<{ code: string; name: string }[]>(
    []
  );
  const [cacheStats, setCacheStats] = useState<any>({
    images: { count: 0, totalSize: 0 },
    svgs: { count: 0, totalSize: 0 },
    total: { count: 0, totalSize: 0 },
  });

  useEffect(() => {
    loadSettings();
    loadExportConfig();
    fetchCacheStats();
    fetchLanguages();
  }, []);

  const fetchLanguages = async () => {
    try {
      const res = await fetch("/api/languages");
      if (res.ok) {
        const data = await res.json();
        setLanguages(data);
      }
    } catch (err) {
      console.error("Failed to fetch languages", err);
    }
  };

  const loadSettings = () => {
    try {
      const stored = localStorage.getItem("bridge-settings");
      const defaults = {
        language: "en",
        useOnlineFonts: true,
      };
      setSettings(stored ? { ...defaults, ...JSON.parse(stored) } : defaults);
      // Sync i18n language
      const lang = stored ? JSON.parse(stored).language : "en";
      if (lang && i18n.language !== lang) {
        i18n.changeLanguage(lang);
      }
    } catch (err) {
      console.error("Failed to load settings", err);
    }
  };

  const loadExportConfig = () => {
    try {
      const stored = localStorage.getItem("figma-bridge-export-config");
      const defaults = {
        mode: "local",
        units: { default: "px", remBase: 16, convertInline: false },
        tailwind: { version: "v3" },
        layout: { enabled: false },
      };
      setExportConfig(
        stored ? { ...defaults, ...JSON.parse(stored) } : defaults
      );
    } catch (err) {
      console.error("Failed to load export config", err);
    }
  };

  const fetchCacheStats = async () => {
    try {
      const res = await fetch("/api/cache/stats");
      if (res.ok) {
        const data = await res.json();
        setCacheStats(data);
      }
    } catch (err) {
      console.error("Failed to fetch cache stats", err);
    }
  };

  const updateSetting = async (key: string, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);

    if (key === "language") {
      i18n.changeLanguage(value);
    }

    try {
      const stored = localStorage.getItem("bridge-settings");
      const current = stored ? JSON.parse(stored) : {};
      const merged = { ...current, [key]: value };
      localStorage.setItem("bridge-settings", JSON.stringify(merged));

      // Sync to server
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useOnlineFonts: newSettings.useOnlineFonts }),
      });
    } catch (err) {
      console.error("Failed to update setting", err);
    }
  };

  const updateExportConfig = async (key: string, value: any) => {
    const newConfig = { ...exportConfig, [key]: value };
    setExportConfig(newConfig);
    localStorage.setItem(
      "figma-bridge-export-config",
      JSON.stringify(newConfig)
    );

    // Sync to server
    try {
      await fetch("/api/export/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newConfig),
      });
    } catch (err) {
      console.error("Failed to sync export config", err);
    }
  };

  const clearCache = async () => {
    setLoading(true);
    try {
      await fetch("/api/cache/clear", { method: "POST" });
      await fetchCacheStats();
    } catch (err) {
      console.error("Failed to clear cache", err);
    } finally {
      setLoading(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const renderContent = () => {
    switch (currentTab) {
      case "preferences":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.settings.appearance.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("translations.settings.appearance.desc")}
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="theme">
                      {t("translations.preferences.theme")}
                    </Label>
                  </div>
                  <Select
                    value={theme}
                    onValueChange={(val: any) => setTheme(val)}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">
                        {t("translations.preferences.light")}
                      </SelectItem>
                      <SelectItem value="dark">
                        {t("translations.preferences.dark")}
                      </SelectItem>
                      <SelectItem value="system">
                        {t("translations.settings.preferences.system")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="language">
                      {t("translations.preferences.language")}
                    </Label>
                  </div>
                  <Select
                    value={settings.language || "en"}
                    onValueChange={(val) => updateSetting("language", val)}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lang) => (
                        <SelectItem key={lang.code} value={lang.code}>
                          {lang.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.settings.editor.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("translations.settings.editor.desc")}
                </p>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="online-fonts">
                    {t("translations.preferences.onlineFonts")}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t("translations.preferences.onlineFontsDesc")}
                  </p>
                </div>
                <Switch
                  id="online-fonts"
                  checked={settings.useOnlineFonts || false}
                  onCheckedChange={(checked) =>
                    updateSetting("useOnlineFonts", checked)
                  }
                />
              </div>
            </div>
          </div>
        );
      case "export":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.settings.units.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("translations.settings.units.desc")}
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="rem-conversion">
                      {t("translations.settings.units.convertRem")}
                    </Label>
                  </div>
                  <Switch
                    id="rem-conversion"
                    checked={exportConfig.units?.convertInline || false}
                    onCheckedChange={(checked) =>
                      updateExportConfig("units", {
                        ...exportConfig.units,
                        convertInline: checked,
                      })
                    }
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="rem-base">
                      {t("translations.settings.units.remBase")}
                    </Label>
                  </div>
                  <Input
                    id="rem-base"
                    type="number"
                    className="w-[180px]"
                    value={exportConfig.units?.remBase || 16}
                    onChange={(e) =>
                      updateExportConfig("units", {
                        ...exportConfig.units,
                        remBase: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.settings.framework.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("translations.settings.framework.desc")}
                </p>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="tailwind-version">
                    {t("translations.settings.framework.tailwindVersion")}
                  </Label>
                </div>
                <Select
                  value={exportConfig.tailwind?.version || "v3"}
                  onValueChange={(val) =>
                    updateExportConfig("tailwind", {
                      ...exportConfig.tailwind,
                      version: val,
                    })
                  }
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue
                      placeholder={t(
                        "translations.settings.framework.selectVersion"
                      )}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="v3">v3.x</SelectItem>
                    <SelectItem value="v2">v2.x</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        );
      case "cache":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.cache.statistics")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Manage local cache for images and SVGs.
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      {t("translations.cache.pngImages")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {cacheStats.images?.count || 0} files (
                      {formatBytes(cacheStats.images?.totalSize || 0)})
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      {t("translations.cache.svgFiles")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {cacheStats.svgs?.count || 0} files (
                      {formatBytes(cacheStats.svgs?.totalSize || 0)})
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4 border-destructive/20 bg-destructive/5">
                  <div className="space-y-1">
                    <Label className="text-destructive">
                      {t("translations.cache.clear")}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {t("translations.cache.clearDesc")}
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    onClick={clearCache}
                    disabled={loading}
                  >
                    {loading && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {t("translations.cache.clear")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      case "about":
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  {t("translations.settings.about.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Information about the application.
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    {t("translations.settings.version")}
                  </span>
                  <span className="text-muted-foreground">1.0.0</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    {t("translations.settings.about.license")}
                  </span>
                  <span className="text-muted-foreground">
                    {t("translations.settings.mitLicense")}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    {t("translations.settings.contact")}
                  </span>
                  <span className="text-muted-foreground">
                    renzhang@example.com
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="container h-full max-w-4xl py-6 overflow-y-auto">
      {renderContent()}
    </div>
  );
}
