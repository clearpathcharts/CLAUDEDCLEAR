import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(),
      tailwindcss()
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 1500,
      rolldownOptions: {
        input: {
          main: path.resolve(process.cwd(), 'index.html'),
        },
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
          codeSplitting: {
            groups: [
              {
                name: 'three-globe-vendor',
                priority: 30,
                test: (id) =>
                  id.includes('node_modules') &&
                  (id.includes('three') || id.includes('globe.gl') || id.includes('three-globe')),
              },
              {
                name: 'pdf-canvas-vendor',
                priority: 30,
                test: (id) =>
                  id.includes('node_modules') &&
                  (id.includes('jspdf') || id.includes('html2canvas')),
              },
              {
                name: 'motion-vendor',
                priority: 30,
                test: (id) =>
                  id.includes('node_modules') &&
                  (id.includes('framer-motion') || id.includes('/motion/')),
              },
              {
                name: 'firebase-vendor',
                priority: 30,
                test: (id) => id.includes('node_modules') && id.includes('firebase'),
              },
              {
                name: 'charts-vendor',
                priority: 30,
                test: (id) =>
                  id.includes('node_modules') &&
                  (id.includes('lightweight-charts') ||
                    id.includes('chart.js') ||
                    id.includes('react-chartjs-2') ||
                    id.includes('recharts')),
              },
              {
                name: 'icons-vendor',
                priority: 30,
                test: (id) => id.includes('node_modules') && id.includes('lucide-react'),
              },
              {
                name: 'common-vendor',
                priority: 20,
                test: (id) => id.includes('node_modules'),
              },
              {
                name: 'encyclopedia-vendor',
                priority: 10,
                test: (id) =>
                  id.includes('/src/components/encyclopedia/') ||
                  id.includes('/src/components/EncyclopediaOfIndicators'),
              },
              {
                name: 'literacy-vendor',
                priority: 10,
                test: (id) => id.includes('/src/literacy/'),
              },
              {
                name: 'education-vendor',
                priority: 10,
                test: (id) => id.includes('/src/education/'),
              },
            ],
          },
        }
      }
    },
    server: {
      headers: {
        'X-Service-Worker-Version': '5.0.0-kill-switch',
        'Cache-Control': 'private, no-cache, no-store, must-revalidate, max-age=0',
        'CDN-Cache-Control': 'no-store'
      },
      strictPort: false,
      hmr: {
        port: 24688,
        clientPort: 443,
        overlay: false
      },
      watch: {
        usePolling: false
      }
    },
    preview: {
      headers: {
        'X-Service-Worker-Version': '5.0.0-kill-switch',
        'Cache-Control': 'private, no-cache, no-store, must-revalidate, max-age=0',
        'CDN-Cache-Control': 'no-store'
      }
    },
  };
});
