import { useState } from "react";
import { Page } from "./generated/Page";
import { DeviceSwitcher } from "./components/DeviceSwitcher";
import { IframeRenderer } from "./components/IframeRenderer";

/**
 * App 容器组件
 *
 * 提供了一个灵活的容器来显示 Page 组件
 * - 支持多种设备尺寸（Desktop, Tablet, Mobile 等）
 * - 使用 iframe 渲染，确保 vh/vw 等单位基于模拟视口
 * - 居中显示，确保在任何视口下都有良好的展示效果
 * - 背景使用中性色，便于查看设计细节
 */
function App() {
  // 默认视口尺寸 1000x600
  const [viewportSize, setViewportSize] = useState({ width: 1000, height: 600 });

  return (
    <div className="app-container min-h-screen w-full flex items-start justify-center bg-[#f0f0f0] overflow-auto p-4">
      {/* 设备尺寸切换器 */}
      <DeviceSwitcher onSizeChange={setViewportSize} />

      {/* Page 组件容器 - 使用 iframe 确保视口单位正确 */}
      <div className="app-content-wrapper bg-white shadow-lg overflow-hidden shrink-0 relative">
        <IframeRenderer width={viewportSize.width} height={viewportSize.height}>
          <Page />
        </IframeRenderer>
      </div>
    </div>
  );
}

export default App;
