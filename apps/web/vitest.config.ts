import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// Unit tests only. The Firestore rules tests (rules-tests/) need the emulator: `npm run test:rules` at the repo root.
export default mergeConfig(viteConfig, defineConfig({ test: { exclude: [...configDefaults.exclude, 'rules-tests/**', 'e2e/**'] } }));
