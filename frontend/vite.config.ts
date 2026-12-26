import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  base: './',
  build: {
    outDir: '../public/assets/react',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        ...(process.env.REVIEW_UI === '1' ? { review: 'tests/review-main.tsx' } : {}),
          design: 'src/design-preview.tsx',
        panel: 'src/main.tsx',
        public: 'src/public-main.tsx',
        university: 'src/university-main.tsx',
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
