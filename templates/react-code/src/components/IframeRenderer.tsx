import { useRef, useEffect, useState, ReactNode } from "react";
import { createPortal } from "react-dom";

interface IframeRendererProps {
  width: number;
  height: number;
  children: ReactNode;
}

/**
 * 使用 iframe 渲染子组件
 *
 * 这样 vh/vw/h-screen/w-screen 等样式会基于 iframe 的尺寸
 * 而不是真实浏览器视口
 */
export function IframeRenderer({ width, height, children }: IframeRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeBody, setIframeBody] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;

      // 复制主文档的样式到 iframe
      const mainStyles = document.querySelectorAll('style, link[rel="stylesheet"]');
      mainStyles.forEach((style) => {
        const clone = style.cloneNode(true) as HTMLElement;
        doc.head.appendChild(clone);
      });

      // 设置 iframe body 样式
      doc.body.style.margin = "0";
      doc.body.style.padding = "0";
      doc.body.style.overflow = "auto";

      setIframeBody(doc.body);
    };

    // 初始化 iframe 文档
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write("<!DOCTYPE html><html><head></head><body></body></html>");
      doc.close();
      handleLoad();
    }
  }, []);

  // 监听主文档样式变化，同步到 iframe
  useEffect(() => {
    if (!iframeBody) return;

    const observer = new MutationObserver(() => {
      const iframe = iframeRef.current;
      const doc = iframe?.contentDocument;
      if (!doc) return;

      // 清除旧样式
      const oldStyles = doc.head.querySelectorAll('style, link[rel="stylesheet"]');
      oldStyles.forEach((s) => s.remove());

      // 复制新样式
      const mainStyles = document.querySelectorAll('style, link[rel="stylesheet"]');
      mainStyles.forEach((style) => {
        const clone = style.cloneNode(true) as HTMLElement;
        doc.head.appendChild(clone);
      });
    });

    observer.observe(document.head, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [iframeBody]);

  return (
    <iframe
      ref={iframeRef}
      className="iframe-renderer border-0"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        display: "block",
      }}
      title="Preview"
    >
      {iframeBody && createPortal(children, iframeBody)}
    </iframe>
  );
}
