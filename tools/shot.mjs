// Screenshots for visual reviews: node tools/shot.mjs <output folder> <path without leading slash, . for the home page> [name] [--full] [--dark] [--mobile] [--wide] [--wait=ms]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './browser.mjs';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const [out, path, name = 'page'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const has = (f) => flags.includes(`--${f}`);
const wait = Number(flags.find((f) => f.startsWith('--wait='))?.slice(7) ?? 1800);
const viewport = has('mobile') ? { width: 390, height: 844 } : has('wide') ? { width: 1920, height: 1080 } : { width: 1440, height: 900 };

mkdirSync(out, { recursive: true });
const browser = await launch();
const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
page.on('pageerror', (e) => console.log('error:', e.message));
if (has('dark')) await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
await page.goto(new URL(path, (process.env.BASE ?? 'http://localhost:4321') + '/').href, { waitUntil: 'load' });
await page.waitForTimeout(wait);
if (has('full')) {
  // Pictures further down only load once they come close to the screen.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) (scrollTo(0, y), await new Promise((r) => setTimeout(r, 120)));
    scrollTo(0, 0);
  });
  await page.waitForTimeout(600);
}
const file = join(out, `${name}${has('mobile') ? '-mobile' : ''}${has('dark') ? '-dark' : ''}.jpg`);
await page.screenshot({ path: file, type: 'jpeg', quality: 80, fullPage: has('full') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
console.log(file, overflow > 0 ? `HORIZONTAL OVERFLOW ${overflow}px` : '');
await browser.close();
