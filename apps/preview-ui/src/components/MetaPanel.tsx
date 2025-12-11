type Props = {
  title: string;
  data: unknown;
  description?: string;
};

export function MetaPanel({ title, data, description }: Props) {
  return (
    <div className="panel">
      <div className="panel__header">
        <div className="panel__title">{title}</div>
        <div className="panel__meta">{description}</div>
      </div>
      <div className="panel__body">
        {data ? (
          <pre className="code-block">{JSON.stringify(data, null, 2)}</pre>
        ) : (
          <div className="empty">暂无数据</div>
        )}
      </div>
    </div>
  );
}
