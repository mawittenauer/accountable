/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000';
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    // Bundle these up front, so a first visit to a page never reloads React mid-session.
    include: ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities', 'recharts', 'react-router/dom'],
  },
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      reporter: ['text-summary'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
