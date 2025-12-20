import { useState } from "react";
import { Page } from "./generated/Page";
import { DeviceSwitcher } from "./components/DeviceSwitcher";

/**
 * App 容器组件
 *
 * 提供了一个灵活的容器来显示 Page 组件
 * - 支持多种设备尺寸（Desktop, Tablet, Mobile 等）
 * - 居中显示，确保在任何视口下都有良好的展示效果
 * - 背景使用中性色，便于查看设计细节
 * - 可通过设备切换器选择不同的视口尺寸
 */
function App() {
  // 默认视口尺寸 1000x600
  const [viewportSize, setViewportSize] = useState({ width: 1000, height: 600 });

  return (
    <div className="app-container min-h-screen w-full flex items-start justify-center bg-[#f0f0f0] overflow-auto p-4">
      {/* 设备尺寸切换器 */}
      <DeviceSwitcher onSizeChange={setViewportSize} />

      {/* Page 组件容器 - 固定尺寸，模拟设备显示效果 */}
      <div
        className="app-content-wrapper bg-white shadow-lg overflow-hidden shrink-0 relative"
        style={{
          width: `${viewportSize.width}px`,
          height: `${viewportSize.height}px`,
        }}
      >
        <Page />
      </div>
    </div>
  );
}

export default App;
