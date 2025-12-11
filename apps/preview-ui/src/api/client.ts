import type { ApiError, FileEntry } from './types';

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`无法解析服务器响应: ${String(e)}`);
  }
}

async function request<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  if (!res.ok) {
    let errMsg = `${res.status}`;
    try {
      const data = await parseJson<ApiError>(res);
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(errMsg);
  }
  return parseJson<T>(res);
}

export async function listFiles(): Promise<FileEntry[]> {
  return request<FileEntry[]>('/api/files');
}

export async function rebuildExport(exportConfig?: unknown): Promise<void> {
  await request('/api/export/rebuild', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exportConfig })
  });
}

export async function updateSettings(settings: { useOnlineFonts?: boolean }): Promise<void> {
  await request('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
}
