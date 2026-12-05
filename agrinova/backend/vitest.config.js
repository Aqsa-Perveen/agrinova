import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
    // Test files ek ke baad ek (ek hi test database share karte hain).
    fileParallelism: false,
  },
});
