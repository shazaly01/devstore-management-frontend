import { fileURLToPath, URL } from 'node:url'
import process from 'node:process'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// ملف تثبيت التطبيق على الجوال (PWA) يُولَّد أثناء البناء ليحمل اسم كل عميل من VITE_APP_NAME
// الألوان منقولة من متغيرات الوضع الداكن الافتراضي في src/main.css (surface-ground / surface-section)
function appManifestPlugin(appName) {
  const manifest = {
    name: appName,
    short_name: appName,
    description: 'نظام إدارة المبيعات والحسابات وتطبيق المندوب',
    lang: 'ar',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#1c273e',
    theme_color: '#263452',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
  const body = JSON.stringify(manifest, null, 2)

  return {
    name: 'app-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
        res.end(body)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: body })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const appName = env.VITE_APP_NAME || 'باندا للحسابات'

  return {
    base: '/',
    plugins: [vue(), vueDevTools(), appManifestPlugin(appName)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
