import { useEffect, useRef, useState } from 'react';
import type { PreviewSnapshot } from '../api/types';

type StreamState = {
  snapshot: PreviewSnapshot | null;
  connected: boolean;
  error: string | null;
};

const DEFAULT_STATE: StreamState = {
  snapshot: null,
  connected: false,
  error: null
};

function normalizePayload(raw: any): PreviewSnapshot {
  if (!raw || typeof raw !== 'object') return {};
  return {
    composition: raw.composition ?? raw.latestComposition,
    ir: raw.ir ?? raw.latestIr,
    html: raw.html ?? raw.latestHtml,
    debugHtml: raw.debugHtml ?? raw.latestDebugHtml,
    debugCss: raw.debugCss ?? raw.latestDebugCss,
    baseWidth: raw.baseWidth ?? raw.latestBaseWidth,
    baseHeight: raw.baseHeight ?? raw.latestBaseHeight,
    compareHtml: raw.compareHtml ?? raw.latestCompareHtml
  };
}

export function usePreviewStream(): StreamState {
  const [state, setState] = useState<StreamState>(DEFAULT_STATE);
  const retryRef = useRef<number | null>(null);

  useEffect(() => {
    let es: EventSource | null = null;

    const connect = () => {
      if (es) es.close();
      es = new EventSource('/events');
      es.onopen = () => {
        setState(prev => ({ ...prev, connected: true, error: null }));
      };
      es.onerror = () => {
        setState(prev => ({ ...prev, connected: false, error: '连接中断，正在重试…' }));
        es?.close();
        if (retryRef.current) window.clearTimeout(retryRef.current);
        retryRef.current = window.setTimeout(connect, 2000);
      };
      const applyPayload = (data: any) => {
        const next = normalizePayload(data);
        setState(prev => ({
          ...prev,
          snapshot: { ...prev.snapshot, ...next }
        }));
      };
      es.addEventListener('ready', evt => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data || '{}');
          applyPayload(parsed);
        } catch {
          // ignore malformed payload
        }
      });
      es.addEventListener('composition', evt => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data || '{}');
          applyPayload(parsed);
        } catch (e) {
          console.error('Failed to parse composition event', e);
        }
      });
    };

    connect();
    return () => {
      if (retryRef.current) window.clearTimeout(retryRef.current);
      es?.close();
    };
  }, []);

  return state;
}
