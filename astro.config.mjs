import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  devToolbar: { enabled: false },
  vite: { build: { target: 'es2022', chunkSizeWarningLimit: 1200 } },
});
