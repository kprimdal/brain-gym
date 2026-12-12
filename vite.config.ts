/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative base + hash routing: dist/ works from any subpath, no rewrites needed.
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      // .json, not .webmanifest: the artifact store serves .webmanifest as octet-stream.
      manifestFilename: 'manifest.json',
      manifest: {
        name: 'Holding Pattern',
        short_name: 'Holding',
        description: 'Offline puzzles and short drills for the mind.',
        // ?raw=1: the artifact store sends a bare page navigation to its viewer frame.
        // Harmless on any other host.
        start_url: './index.html?raw=1',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4f2ed',
        theme_color: '#f4f2ed',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Everything a game ships must be precached, or it is missing offline.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,ico,json,txt,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
