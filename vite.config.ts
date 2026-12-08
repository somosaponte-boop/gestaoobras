import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// No GitHub Pages o site fica em /gestaoobras/
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  // versão (commit) gravada junto com os erros do app
  define: { __VERSAO__: JSON.stringify((process.env.GITHUB_SHA ?? 'local').slice(0, 7)) },
  // Bibliotecas em arquivos próprios: quase nunca mudam, então a cada versão nova
  // o celular baixa de novo só o código do sistema.
  build: {
    chunkSizeWarningLimit: 300,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/, priority: 3 },
            { name: 'supabase', test: /node_modules[\\/](@supabase|iceberg-js|tslib)[\\/]/, priority: 2 },
            { name: 'libs', test: /node_modules[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['ponte-icon.svg'],
      manifest: {
        name: 'Obras · A Ponte',
        short_name: 'Obras Ponte',
        description: 'Gestão de obras e manutenção dos espaços da A Ponte',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#f4f7f6',
        theme_color: '#0c2a28',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: base + 'index.html',
        // a página de apresentação é estática e não deve abrir o app
        navigateFallbackDenylist: [/\/conheca\//],
        globIgnores: ['conheca/**'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        importScripts: ['push-sw.js'],
      },
    }),
  ],
})
