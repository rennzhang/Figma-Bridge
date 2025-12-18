import { useState, useMemo } from "react";
import { DEVICE_PRESETS } from "./device-presets";

interface DeviceSwitcherProps {
  /** 当设备尺寸改变时的回调 */
  onSizeChange?: (size: { width: number; height: number }) => void;
}

/**
 * 设备尺寸切换器组件
 *
 * 提供常用设备尺寸预设选择和自定义尺寸输入功能
 */
export function DeviceSwitcher({ onSizeChange }: DeviceSwitcherProps) {
  const [selectedDevice, setSelectedDevice] = useState("custom");
  const [customWidth, setCustomWidth] = useState(1000);
  const [customHeight, setCustomHeight] = useState(600);

  // 计算当前视口尺寸
  const currentSize = useMemo(() => {
    if (selectedDevice === "custom") {
      return { width: customWidth, height: customHeight };
    }
    const preset = DEVICE_PRESETS.find((d) => d.name === selectedDevice);
    return preset ? { width: preset.width, height: preset.height } : { width: 1000, height: 600 };
  }, [selectedDevice, customWidth, customHeight]);

  // 设备切换处理
  const handleDeviceChange = (deviceName: string) => {
    setSelectedDevice(deviceName);
    const preset = DEVICE_PRESETS.find((d) => d.name === deviceName);
    if (preset && onSizeChange) {
      onSizeChange({ width: preset.width, height: preset.height });
    }
  };

  // 自定义尺寸变更处理
  const handleCustomSizeChange = (width: number, height: number) => {
    setCustomWidth(width);
    setCustomHeight(height);
    if (selectedDevice === "custom" && onSizeChange) {
      onSizeChange({ width, height });
    }
  };

  return (
    <div className="device-switcher-container fixed top-4 left-4 z-50 bg-white/90 backdrop-blur rounded-lg shadow-lg p-4 border border-gray-200">
      <div className="device-switcher-content flex flex-col gap-3">
        {/* 设备选择器 */}
        <div className="device-selector flex items-center gap-2">
          <label htmlFor="device-select" className="text-sm font-medium text-gray-700 whitespace-nowrap">
            设备尺寸:
          </label>
          <select
            id="device-select"
            value={selectedDevice}
            onChange={(e) => handleDeviceChange(e.target.value)}
            className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            {DEVICE_PRESETS.map((preset) => (
              <option key={preset.name} value={preset.name}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        {/* 自定义尺寸输入 */}
        {selectedDevice === "custom" && (
          <div className="custom-size-inputs flex items-center gap-2">
            <input
              type="number"
              value={customWidth}
              onChange={(e) => handleCustomSizeChange(Number(e.target.value), customHeight)}
              className="w-20 px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="宽度"
              min="100"
              max="3840"
            />
            <span className="text-gray-500 text-sm">×</span>
            <input
              type="number"
              value={customHeight}
              onChange={(e) => handleCustomSizeChange(customWidth, Number(e.target.value))}
              className="w-20 px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="高度"
              min="100"
              max="2160"
            />
            <span className="text-xs text-gray-500">px</span>
          </div>
        )}

        {/* 当前尺寸显示 */}
        <div className="current-size-display text-xs text-gray-600 text-center">
          {currentSize.width} × {currentSize.height} px
        </div>
      </div>
    </div>
  );
}
