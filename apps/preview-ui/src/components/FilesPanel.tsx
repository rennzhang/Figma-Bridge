import type { FileEntry } from '../api/types';

type Props = {
  files: FileEntry[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
};

export function FilesPanel({ files, loading, error, onReload }: Props) {
  return (
    <div className="panel">
      <div className="panel__header">
        <div className="panel__title">导出文件</div>
        <div className="panel__actions">
          <button className="ghost-btn" onClick={onReload} disabled={loading}>
            {loading ? '刷新中…' : '刷新'}
          </button>
        </div>
      </div>
      <div className="panel__body">
        {error ? <div className="error">{error}</div> : null}
        {!files.length && !error ? <div className="empty">暂无导出文件，先从插件发送一次预览。</div> : null}
        <div className="file-grid">
          {files.map(file => (
            <a key={file.path} className="file-card" href={`/${file.path}`} target="_blank" rel="noreferrer">
              <div className="file-card__name">{file.name}</div>
              <div className="file-card__meta">{file.type}</div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
