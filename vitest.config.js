import { defineConfig } from 'vitest/config';

// Separate from vite.config.js, which only runs the preview server.
export default defineConfig({
  test: { include: ['tests/**/*.test.js'] }
});
