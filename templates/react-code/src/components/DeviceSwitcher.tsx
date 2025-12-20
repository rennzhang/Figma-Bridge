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
 * 支持折叠收起，避免遮挡页面内容
 */
export function DeviceSwitcher({ onSizeChange }: DeviceSwitcherProps) {
  const [selectedDevice, setSelectedDevice] = useState("custom");
  const [customWidth, setCustomWidth] = useState(1000);
  const [customHeight, setCustomHeight] = useState(600);
  const [isCollapsed, setIsCollapsed] = useState(true);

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
    <div className="device-switcher-container fixed top-4 left-4 z-50">
      {/* 折叠状态：只显示小按钮 */}
      {isCollapsed ? (
        <button
          onClick={() => setIsCollapsed(false)}
          className="device-switcher-toggle bg-white/90 backdrop-blur rounded-lg shadow-lg p-2 border border-gray-200 hover:bg-white transition-colors flex items-center gap-2"
          title="展开设备尺寸面板"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span className="text-xs text-gray-600 font-medium">{currentSize.width}×{currentSize.height}</span>
        </button>
      ) : (
        <div className="device-switcher-panel bg-white/95 backdrop-blur rounded-lg shadow-lg p-4 border border-gray-200">
          {/* 标题栏和收起按钮 */}
          <div className="device-switcher-header flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-700">设备尺寸</span>
            <button
              onClick={() => setIsCollapsed(true)}
              className="device-switcher-collapse text-gray-400 hover:text-gray-600 transition-colors p-1"
              title="收起面板"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="device-switcher-content flex flex-col gap-3">
            {/* 设备选择器 */}
            <div className="device-selector">
              <select
                id="device-select"
                value={selectedDevice}
                onChange={(e) => handleDeviceChange(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
      )}
    </div>
  );
}
