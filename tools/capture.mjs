// Takes the cover of a project from its running demo: npm run capture -- <slug> [--wait=ms] [--lang=en]
// The site must be running (npm run dev). demos/<slug>/capture.mjs, when it exists, prepares the scene and can take more pictures.
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { launch } from './browser.mjs';

const slug = process.argv[2];
if (!slug || slug.startsWith('-')) throw new Error('usage: npm run capture -- <slug>');
const option = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const out = resolve('public/media', slug);
mkdirSync(out, { recursive: true });

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.error(`page error: ${error.message}`));
// Set before every load, so that a reload by the development server does not bring the bar back.
await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = '.demo-bar{display:none!important}';
  document.head.append(style);
}));

/** Saves what is on screen, or one element of it, as public/media/<slug>/<name>.webp. */
const save = async (name, target = page) => {
  const png = await target.screenshot({ type: 'png' });
  const file = join(out, `${name}.webp`);
  const { size } = await sharp(png).webp({ quality: 84, effort: 6 }).toFile(file);
  console.log(`${file} (${Math.round(size / 1024)} KB)`);
};

/** Animated picture from successive screenshots, with its still version: <name>.webp and <name>-still.webp. */
const animate = async (name, { frames = 40, every = 80, width = 960, target = page, step } = {}) => {
  const shots = [];
  for (let i = 0; i < frames; i++) {
    await step?.(i);
    shots.push(await sharp(await target.screenshot({ type: 'png' })).resize({ width }).png().toBuffer());
    await page.waitForTimeout(every);
  }
  const { size } = await sharp(shots, { join: { animated: true } }).webp({ quality: 70, effort: 5, delay: shots.map(() => every + 40), loop: 0 }).toFile(join(out, `${name}.webp`));
  await sharp(shots[0]).webp({ quality: 84 }).toFile(join(out, `${name}-still.webp`));
  console.log(`${name}.webp (${Math.round(size / 1024)} KB, ${frames} frames)`);
};

const base = process.env.BASE ?? 'http://localhost:4321';
const open = async (query = '') => {
  await page.goto(`${base}${option('lang', 'fr') === 'en' ? '/en' : ''}/demo/${slug}/${query}`, { waitUntil: 'load' });
  await page.waitForSelector('#app[data-ready]');
  await page.waitForTimeout(Number(option('wait', 1500)));
};

const script = resolve('demos', slug, 'capture.mjs');
if (existsSync(script)) await (await import(pathToFileURL(script).href)).default({ page, open, save, animate });
else {
  await open();
  await save('cover');
}
await browser.close();
