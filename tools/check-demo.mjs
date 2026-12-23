// Checks one running demo: npm run check:demo -- <slug>. Errors, outside requests, overflow and accessibility, at three widths, in both themes and languages.
import AxeBuilder from '@axe-core/playwright';
import { launch } from './browser.mjs';

const slug = process.argv[2];
if (!slug) throw new Error('usage: npm run check:demo -- <slug>');
const base = process.env.BASE ?? 'http://localhost:4321';
const browser = await launch();
const problems = new Set();

for (const [width, height, theme, lang] of [[1440, 900, 'light', ''], [1440, 900, 'dark', '/en'], [390, 844, 'light', '/en'], [340, 700, 'dark', '']]) {
  const where = `${width}px ${theme}${lang}`;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.add(`${where}: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && problems.add(`${where}: console: ${message.text()}`));
  page.on('request', (r) => !r.url().startsWith(base) && !/^(data|blob|ws):/.test(r.url()) && problems.add(`outside request: ${r.url()}`));
  await page.goto(`${base}${lang}/demo/${slug}/?theme=${theme}`);
  await page.waitForSelector('#app[data-ready]');
  await page.waitForTimeout(700);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (over > 0) problems.add(`${where}: the page overflows by ${over}px`);
  const { violations } = await new AxeBuilder({ page }).analyze();
  for (const v of violations) problems.add(`${where}: ${v.id}: ${v.nodes.slice(0, 5).map((n) => n.target).join(' | ')} (${v.help})`);
  await context.close();
}
await browser.close();
console.log(problems.size ? [...problems].join('\n') : `${slug}: nothing to report`);
process.exitCode = problems.size ? 1 : 0;
