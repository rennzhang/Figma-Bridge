type Props = {
  html?: string;
  title: string;
  description?: string;
  baseWidth?: number;
  baseHeight?: number;
};

export function PreviewFrame({ html, title, description, baseWidth, baseHeight }: Props) {
  return (
    <div className="panel">
      <div className="panel__header">
        <div className="panel__title">{title}</div>
        <div className="panel__meta">
          {description}
          {baseWidth && baseHeight ? ` · ${baseWidth}×${baseHeight}` : null}
        </div>
      </div>
      <div className="panel__body">
        {html ? (
          <iframe
            className="frame"
            srcDoc={html}
            title={title}
            sandbox="allow-same-origin allow-scripts allow-forms"
          />
        ) : (
          <div className="empty">等待 Figma 推送最新预览…</div>
        )}
      </div>
    </div>
  );
}
