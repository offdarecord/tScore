import { defineConfig } from 'vitest/config';

// The store's tests write real event files. On a CI runner busy with the vision package's
// picture tests they can take several seconds, so they get longer than Vitest's 5 s default.
export default defineConfig({
  test: {
    name: '@tscore/store',
    testTimeout: 30_000,
  },
});
