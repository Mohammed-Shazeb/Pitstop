import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-preview',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: 'https://pitstop-two-gilt.vercel.app',
    trace: 'off',
  },
});