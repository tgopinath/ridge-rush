import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// Firestore rules tests; run through `npm run test:rules` at the repo root, which starts the emulator.
export default mergeConfig(viteConfig, defineConfig({ test: { include: ['rules-tests/**/*.test.ts'], testTimeout: 30000, hookTimeout: 90000, fileParallelism: false } }));
