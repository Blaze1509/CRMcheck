import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'
import { immutableAssetHeaders } from './scripts/immutableAssetHeaders.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), immutableAssetHeaders({ publicHeadersExists: existsSync(new URL('./public/_headers', import.meta.url)) })],
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  build: {
    sourcemap: false,
    // Vite's defaults, stated explicitly: the immutable cache headers depend on [hash] in every name.
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  },
  define: {
    global: 'globalThis'
  },
  resolve: {
    alias: {
      buffer: 'buffer',
      process: 'process/browser'
    }
  },
  optimizeDeps: {
    include: ['buffer', 'process', 'exceljs']
  }
})
