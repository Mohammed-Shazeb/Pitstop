import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-preview',
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:4174',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4174 --strictPort --bypass-lock',
    url: 'http://localhost:4174',
    reuseExistingServer: true,
  },
});
