/**
 * 设备尺寸预设配置
 */
export interface DevicePreset {
  name: string;
  label: string;
  width: number;
  height: number;
}

export const DEVICE_PRESETS: DevicePreset[] = [
  { name: "desktop", label: "Desktop (1920x1080)", width: 1920, height: 1080 },
  { name: "laptop", label: "Laptop (1440x900)", width: 1440, height: 900 },
  { name: "tablet-h", label: "Tablet H (1024x768)", width: 1024, height: 768 },
  { name: "tablet-v", label: "Tablet V (768x1024)", width: 768, height: 1024 },
  { name: "mobile", label: "Mobile (375x667)", width: 375, height: 667 },
  { name: "custom", label: "Custom", width: 1000, height: 600 },
];
