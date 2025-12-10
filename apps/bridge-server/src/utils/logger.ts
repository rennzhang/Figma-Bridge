/**
 * 简单的日志工具
 */
export function createLogger(namespace: string) {
  return {
    info: (message: string, meta?: any) => {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] [${namespace}] ${message}`, meta || '');
    },
    error: (message: string, meta?: any) => {
      const timestamp = new Date().toISOString();
      console.error(`[${timestamp}] [${namespace}] ${message}`, meta || '');
    },
    warn: (message: string, meta?: any) => {
      const timestamp = new Date().toISOString();
      console.warn(`[${timestamp}] [${namespace}] ${message}`, meta || '');
    },
    debug: (message: string, meta?: any) => {
      const timestamp = new Date().toISOString();
      console.debug(`[${timestamp}] [${namespace}] ${message}`, meta || '');
    }
  };
}

export function listLogFiles(): string[] {
  // 占位实现,返回空数组
  return [];
}

export function readTail(file: string, lines: number): string {
  // 占位实现,返回空字符串
  return '';
}
