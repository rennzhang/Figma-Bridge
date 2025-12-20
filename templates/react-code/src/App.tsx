import { useState, useEffect, lazy, Suspense } from "react";
import { DeviceSwitcher } from "./components/DeviceSwitcher";
import { IframeRenderer } from "./components/IframeRenderer";

// 动态导入 Page 组件
const PageGenerated = lazy(() => import("./generated/Page").then(m => ({ default: m.Page })));
const PageOptimized = lazy(() => import("./optimized/Page").then(m => ({ default: m.Page })));

/**
 * App 容器组件
 *
 * 提供了一个灵活的容器来显示 Page 组件
 * - 支持多种设备尺寸（Desktop, Tablet, Mobile 等）
 * - 使用 iframe 渲染，确保 vh/vw 等单位基于模拟视口
 * - 居中显示，确保在任何视口下都有良好的展示效果
 * - 背景使用中性色，便于查看设计细节
 * - 支持 URL 参数 ?mode=generated|optimized 切换模式
 */
function App() {
  // 默认视口尺寸 1000x600
  const [viewportSize, setViewportSize] = useState({ width: 1000, height: 600 });
  
  // 从 URL 参数读取模式，默认为 optimized
  const [mode, setMode] = useState<"generated" | "optimized">("optimized");
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    if (modeParam === "generated" || modeParam === "optimized") {
      setMode(modeParam);
    }
  }, []);

  // 根据模式选择 Page 组件
  const PageComponent = mode === "generated" ? PageGenerated : PageOptimized;

  return (
    <div className="app-container min-h-screen w-full flex items-start justify-center bg-[#f0f0f0] overflow-auto p-4">
      {/* 设备尺寸切换器 */}
      <DeviceSwitcher onSizeChange={setViewportSize} />
      
      {/* 模式指示器 */}
      <div className="fixed top-4 left-4 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow text-xs font-medium z-50">
        {mode === "optimized" ? "✨ 优化版" : "🤖 生成版"}
      </div>

      {/* Page 组件容器 - 使用 iframe 确保视口单位正确 */}
      <div className="app-content-wrapper bg-white shadow-lg overflow-hidden shrink-0 relative">
        <Suspense fallback={
          <div className="flex items-center justify-center" style={{ width: viewportSize.width, height: viewportSize.height }}>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          </div>
        }>
          <IframeRenderer width={viewportSize.width} height={viewportSize.height}>
            <PageComponent />
          </IframeRenderer>
        </Suspense>
      </div>
    </div>
  );
}

export default App;
