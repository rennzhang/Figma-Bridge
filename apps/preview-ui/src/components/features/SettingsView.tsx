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

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "preferences";

  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<any>({});
  const [exportConfig, setExportConfig] = useState<any>({});
  const [cacheStats, setCacheStats] = useState<any>({
    images: { count: 0, totalSize: 0 },
    svgs: { count: 0, totalSize: 0 },
    total: { count: 0, totalSize: 0 },
  });

  useEffect(() => {
    loadSettings();
    loadExportConfig();
    fetchCacheStats();
  }, []);

  const loadSettings = () => {
    try {
      const stored = localStorage.getItem("km-figma2code-settings");
      const defaults = {
        useOnlineFonts: true,
      };
      setSettings(stored ? { ...defaults, ...JSON.parse(stored) } : defaults);
    } catch (err) {
      console.error("Failed to load settings", err);
    }
  };

  const loadExportConfig = () => {
    try {
      const stored = localStorage.getItem("km-figma2code-export-config");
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

    try {
      const stored = localStorage.getItem("km-figma2code-settings");
      const current = stored ? JSON.parse(stored) : {};
      const merged = { ...current, [key]: value };
      localStorage.setItem("km-figma2code-settings", JSON.stringify(merged));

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
      "km-figma2code-export-config",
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
                  外观设置
                </h3>
                <p className="text-sm text-muted-foreground">
                  自定义应用的外观和感觉
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="theme">
                      主题
                    </Label>
                  </div>
                  <Select
                    value={theme}
                    onValueChange={(val: any) => setTheme(val)}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="选择主题" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">
                        浅色
                      </SelectItem>
                      <SelectItem value="dark">
                        深色
                      </SelectItem>
                      <SelectItem value="system">
                        跟随系统
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium">
                  编辑器设置
                </h3>
                <p className="text-sm text-muted-foreground">
                  配置编辑器的行为
                </p>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="online-fonts">
                    使用在线字体
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    启用在线字体加载以获得更好的视觉体验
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
                  单位设置
                </h3>
                <p className="text-sm text-muted-foreground">
                  配置导出时的单位转换
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="rem-conversion">
                      转换为 rem 单位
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
                      rem 基准值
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
                  框架设置
                </h3>
                <p className="text-sm text-muted-foreground">
                  选择目标框架版本
                </p>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="tailwind-version">
                    Tailwind CSS 版本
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
                      placeholder="选择版本"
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
                  缓存统计
                </h3>
                <p className="text-sm text-muted-foreground">
                  管理图片和 SVG 的本地缓存
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      PNG 图片
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {cacheStats.images?.count || 0} 个文件 (
                      {formatBytes(cacheStats.images?.totalSize || 0)})
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      SVG 文件
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {cacheStats.svgs?.count || 0} 个文件 (
                      {formatBytes(cacheStats.svgs?.totalSize || 0)})
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4 border-destructive/20 bg-destructive/5">
                  <div className="space-y-1">
                    <Label className="text-destructive">
                      清除缓存
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      清除所有缓存文件以释放空间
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
                    清除缓存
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
                  关于
                </h3>
                <p className="text-sm text-muted-foreground">
                  应用程序信息
                </p>
              </div>
              <Separator />
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    版本
                  </span>
                  <span className="text-muted-foreground">1.0.0</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    许可证
                  </span>
                  <span className="text-muted-foreground">
                    MIT 许可证
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">
                    联系方式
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
