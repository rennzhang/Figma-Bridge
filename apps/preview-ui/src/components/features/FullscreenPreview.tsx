import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePreview } from "@/context/PreviewContext";
import { PagePreview } from "@/components/features/ReactCodePreview";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  ImageIcon,
  Code2,
  Sparkles,
  FileCode,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";

// 设备预设
const DEVICE_PRESETS = [
  { label: "桌面 (1920x1080)", width: 1920, height: 1080, icon: Monitor },
  { label: "桌面 (1440x900)", width: 1440, height: 900, icon: Monitor },
  { label: "桌面 (1280x720)", width: 1280, height: 720, icon: Monitor },
  { label: "平板 (1024x768)", width: 1024, height: 768, icon: Tablet },
  { label: "平板 (768x1024)", width: 768, height: 1024, icon: Tablet },
  { label: "学生端 (1000x600)", width: 1000, height: 600, icon: Smartphone },
] as const;

type PreviewMode = "design" | "html" | "react-generated" | "react-optimized";

export function FullscreenPreview() {
  const navigate = useNavigate();
  const { state } = usePreview();
  
  // 当前模式和设备
  const [mode, setMode] = useState<PreviewMode>("html");
  const [deviceIndex, setDeviceIndex] = useState(0);
  const currentDevice = DEVICE_PRESETS[deviceIndex];

  // 这里的状态现在由内部组件处理，不再手动 fetch
  const reactSourceModeMap = {
    "react-generated": "generated",
    "react-optimized": "optimized",
  } as const;

  // 渲染预览内容
  const renderPreview = () => {
    switch (mode) {
      case "design":
        return (
          <div className="min-w-full min-h-full flex items-center justify-center p-8">
            <div 
              className="bg-white shadow-2xl relative overflow-hidden"
              style={{ width: currentDevice.width, height: currentDevice.height }}
            >
              <img
                src={`/output/figma-render.png?t=${Date.now()}`}
                alt="Figma Design"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          </div>
        );
        
      case "html":
        return (
          <div className="min-w-full min-h-full flex items-center justify-center p-8">
            <iframe
              srcDoc={state.html || "<p>暂无 HTML 内容</p>"}
              className="bg-white shadow-2xl border-0"
              style={{
                width: currentDevice.width,
                height: currentDevice.height,
              }}
              title="HTML Preview"
            />
          </div>
        );
        
      case "react-generated":
      case "react-optimized":
        const subMode = reactSourceModeMap[mode as keyof typeof reactSourceModeMap];
        return (
          <div className="min-w-full min-h-full flex items-center justify-center p-8">
            <div
              className="bg-white shadow-2xl overflow-hidden"
              style={{
                width: currentDevice.width,
                height: currentDevice.height,
              }}
            >
              <PagePreview
                filePath="Page.tsx"
                code={""} // PagePreview 会自动加载代码，如果这里传空则根据 path 加载
                componentBasePath={`src/${subMode}`}
                viewportSize={{ width: currentDevice.width, height: currentDevice.height }}
                className="h-full w-full"
              />
            </div>
          </div>
        );
        
      default:
        return null;
    }
  };

  // 模式配置
  const modes = [
    { value: "design", label: "设计稿", icon: ImageIcon },
    { value: "html", label: "HTML", icon: Code2 },
    { value: "react-generated", label: "React (生成版)", icon: FileCode },
    { value: "react-optimized", label: "React (优化版)", icon: Sparkles },
  ] as const;

  // 如果状态尚未准备好
  if (!state.html && mode === "html") {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">正在加载预览数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fullscreen-preview-container h-full w-full flex flex-col bg-background overflow-hidden">
      {/* 工具栏 */}
      <div className="fullscreen-preview-toolbar h-12 border-b flex items-center justify-between px-4 shrink-0 bg-background/95 backdrop-blur">
        {/* 左侧: 模式标题 */}
        <div className="flex items-center gap-2 font-medium text-sm">
          <Monitor className="h-4 w-4 text-primary" />
          全屏预览
        </div>
        
        {/* 中间: 模式切换 */}
        <div className="fullscreen-preview-mode-switcher flex items-center gap-2">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <Button
                key={m.value}
                variant={mode === m.value ? "default" : "outline"}
                size="sm"
                onClick={() => setMode(m.value)}
                className="gap-1.5"
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </Button>
            );
          })}
        </div>
        
        {/* 右侧: 设备尺寸选择 */}
        <div className="fullscreen-preview-device-selector flex items-center gap-2">
          <Select
            value={String(deviceIndex)}
            onValueChange={(v) => setDeviceIndex(Number(v))}
          >
            <SelectTrigger className="w-[188px] h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEVICE_PRESETS.map((device, index) => {
                const Icon = device.icon;
                return (
                  <SelectItem key={index} value={String(index)}>
                    <div className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {device.label}
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>
      
      {/* 预览区域 */}
      <div className="fullscreen-preview-content flex-1 overflow-auto bg-[#e5e5e5]">
        {renderPreview()}
      </div>
    </div>
  );
}
