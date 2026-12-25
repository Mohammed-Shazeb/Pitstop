import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      PITSTOP_BLOCK_PAID_TRAFFIC: '1',
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.ts', 'convex/**/*.test.ts'],
          exclude: ['convex/**/*.runtime.test.ts'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
      {
        test: {
          name: 'convex-runtime',
          environment: 'edge-runtime',
          include: ['convex/**/*.runtime.test.ts'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
});
