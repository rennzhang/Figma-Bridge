import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        host: '0.0.0.0',
        proxy: {
            '/images': 'http://localhost:7788',
            '/svgs': 'http://localhost:7788'
        }
    }
})
