import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
const target = 'http://127.0.0.1:' + (process.env.BITEFLOW_PORT || '8080');
const proxy = { '/api': target };
export default defineConfig({
  plugins: [tailwindcss()],
  // Production serves font files from this origin under a strict font-src policy.
  build: { assetsInlineLimit: filePath => /\.woff2?$/i.test(filePath) ? false : undefined },
  server: { proxy, strictPort: true },
  preview: { proxy, strictPort: true }
});
