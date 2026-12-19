import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Points DATABASE_URL at the TEST database before any app code is imported.
    setupFiles: ['test/setup-env.ts'],
    // Applies migrations to the test database once per run.
    globalSetup: ['test/global-setup.ts'],
    // All test files share one database, so run files one after another.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
