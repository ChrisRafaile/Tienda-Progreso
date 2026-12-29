import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { csp } from './csp'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    csp(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icono.svg'],
      // Solo se precachea la interfaz. Los datos de la API no se guardan:
      // el modo sin conexión es la fase 2 (Tauri + SQLite).
      manifest: {
        name: 'Progreso · Administración',
        short_name: 'Progreso',
        lang: 'es-PE',
        start_url: '/',
        display: 'standalone',
        theme_color: '#1d4fb8',
        background_color: '#10141a',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
})
