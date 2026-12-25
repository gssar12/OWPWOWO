import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        injectRegister: false,
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'sw-api-offline.js',
        ],
        manifest: {
          id: '/',
          name: 'غرزة — المنصة السحابية لإدارة المشاغل والخياطة',
          short_name: 'غرزة',
          description:
            'منصة غرزة السحابية لإدارة مشاغل الخياطة الرجالية، إدارة الطلبات والمقاسات، ومخزون الأقمشة.',
          lang: 'ar',
          dir: 'rtl',
          theme_color: '#0F1B23',
          background_color: '#E6DBC7',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: false,
          skipWaiting: false,
          importScripts: ['/sw-api-offline.js'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/assets\//,
            /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|otf|json|webmanifest)$/i,
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Precache only the core App Shell so updates never re-download all lazy chunks/images.
          // (includeAssets and manifest.webmanifest are appended automatically by vite-plugin-pwa.)
          globPatterns: [
            'index.html',
            'hmr-guard.js',
          ],
          globIgnores: ['**/assets/aistudio/**', '**/*.map', 'assets/**'],
          runtimeCaching: [
            {
              urlPattern: ({ sameOrigin, url }) =>
                sameOrigin &&
                url.pathname.startsWith('/assets/') &&
                /\.(?:js|mjs|css)$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'ghorzah-assets-cache',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|webp|svg|ico)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ghorzah-images-cache-v2',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    build: {
      chunkSizeWarningLimit: 500,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-firebase', test: /node_modules[\\/](?:@?firebase)/, priority: 100 },
              { name: 'vendor-icons', test: /node_modules[\\/]lucide-react/, priority: 95 },
              { name: 'vendor-motion', test: /node_modules[\\/](?:motion|framer-motion)/, priority: 90 },
              { name: 'vendor-react', test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/, priority: 85 },
              { name: 'vendor-misc', test: /node_modules[\\/]/, priority: 80 },
              {
                name: 'ui-design-system',
                test: /src[\\/]components[\\/](?:AppLogo|ui[\\/](?:DesignSystem|ConfirmDialogModal))\.tsx$/,
                priority: 50,
              },
              {
                name: 'core-utils',
                test: /src[\\/](?:components[\\/]ui[\\/](?:ToastNotification|OrderDatesFieldGroup)|utils[\\/](?:atelierAudio|lazyWithRetry|transitionLogic|themeStorage|cryptoSecurity|sessionTokens|syncEvents|currency|orderPredicates|smartUiContext|navigationUtils|phoneUtils|imageCacheHelpers|tabViewStateStore|workshopRouting|necktieHelpers|clipboard|orderFinancials|featureFlags|workshopExpensesStorage|thobeInventoryStorage|familyGroupStorage|branchStorage|customerDisplaySync|whatsAppStorage))\.tsx?$/,
                priority: 40,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    optimizeDeps: {
      entries: ['index.html', 'src/**/*.{ts,tsx}'],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'qrcode',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
