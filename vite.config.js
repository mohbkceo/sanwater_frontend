import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import path from 'path'
import { fileURLToPath } from 'url'
import publicNewsHTML from './scripts/public-news-html.mjs';

const currentDirectory = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), publicNewsHTML()],
  resolve: {
    alias: {
      '@': path.resolve(currentDirectory, './src'),
    },
  },
})
