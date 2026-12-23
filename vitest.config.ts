import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': at('./src'), '@demos': at('./demos') } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
