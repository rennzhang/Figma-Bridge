import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

import { codeInspectorPlugin } from 'code-inspector-plugin';

export default defineConfig({
  plugins: [
    codeInspectorPlugin({
      bundler: 'vite',
    }),
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    open: true,
    host: '127.0.0.1',
    proxy: {
      '/api': 'http://localhost:7788',
      '/events': {
        target: 'http://localhost:7788',
        ws: false
      },
      '/preview': 'http://localhost:7788',
      '/images': 'http://localhost:7788',
      '/svgs': 'http://localhost:7788',
      '/fixtures': 'http://localhost:7788',
      '/output': 'http://localhost:7788',
      '/output/react-code': 'http://localhost:7788'
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
