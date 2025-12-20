import React from 'react';
import { usePreview } from '../../context/PreviewContext';

export const GlobalTaskBlocker: React.FC = () => {
  const { isOptimizing } = usePreview();

  if (!isOptimizing) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="max-w-md p-8 bg-card border shadow-2xl rounded-2xl flex flex-col items-center gap-6 text-center">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-primary animate-pulse">⚡</span>
          </div>
        </div>
        
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">AI 引擎正在重构代码</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            正在进行深度布局分析与语义化组件还原。<br />
            请不要关闭插件或切换图层，预计耗时 <span className="font-mono font-bold text-foreground">5-10</span> 分钟。
          </p>
        </div>

        <div className="w-full h-1 bg-secondary rounded-full overflow-hidden">
          <div className="h-full bg-primary animate-progress-indeterminate"></div>
        </div>
        
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground/60 font-medium">
          Protocol: km-figma2code-v1.3
        </p>
      </div>
      
      <style>{`
        @keyframes progress-indeterminate {
          0% { transform: translateX(-100%) scaleX(0.2); }
          50% { transform: translateX(0%) scaleX(0.5); }
          100% { transform: translateX(100%) scaleX(0.2); }
        }
        .animate-progress-indeterminate {
          animation: progress-indeterminate 2s infinite ease-in-out;
        }
      `}</style>
    </div>
  );
};
