import { defineConfig } from 'vitest/config';

// The vision tests draw and read whole card pictures. On a CI runner also running the camera
// bench and the large-event tests (#289) one can take several seconds, so they get longer than
// Vitest's 5 s default, as the store's do.
export default defineConfig({
  test: {
    name: '@tscore/vision',
    testTimeout: 30_000,
  },
});
