import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// The build merges imported sheets: one demo would then change the look of all the others.
test('no demo imports a style sheet itself', () => {
  const files = readdirSync('demos', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'));
  expect(files.length).toBeGreaterThan(20);
  expect(files.filter((file) => /import\s[^;]*\.css/.test(readFileSync(`demos/${file}`, 'utf8')))).toEqual([]);
});
