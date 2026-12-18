import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { changelogSchema } from './src/features/changelog/changelog-schema.ts'

const changelog = changelogSchema.parse(
  JSON.parse(readFileSync(new URL('./public/changelog.json', import.meta.url), 'utf8')),
)

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      workbox: {
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globIgnores: ['**/changelog.json'],
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin &&
            url.pathname.endsWith('/changelog.json'),
          handler: 'NetworkOnly',
        }],
      },
      manifest: {
        name: 'Finances Evolution',
        short_name: 'Finances',
        description: 'Seu espaço para evoluir sua vida financeira.',
        theme_color: '#f2f7fa',
        background_color: '#f2f7fa',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
  define: {
    __APP_CHANGELOG__: JSON.stringify(changelog),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: true,
  },
})
