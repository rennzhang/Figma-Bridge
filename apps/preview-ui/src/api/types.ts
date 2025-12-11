export type PreviewSnapshot = {
  composition?: unknown;
  ir?: { nodes: any[]; fontMeta?: unknown };
  html?: string;
  debugHtml?: string;
  debugCss?: string;
  baseWidth?: number;
  baseHeight?: number;
  compareHtml?: string;
};

export type FileEntry = {
  name: string;
  path: string;
  type: string;
};

export type ApiError = {
  error: string;
};
