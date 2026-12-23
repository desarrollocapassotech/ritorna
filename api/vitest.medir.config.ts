import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['test/**/*.medir.ts'], testTimeout: 120_000 } });
