// Picture shown when the site is shared (1200 x 630), taken from the home page: node tools/build-share.mjs. The site must be running.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { launch } from './browser.mjs';

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.env.BASE ?? 'http://localhost:4321/', { waitUntil: 'load' });
await page.addStyleTag({ content: 'header.site,.intro,.hint{display:none!important}.opening{min-height:630px!important}' });
await page.waitForSelector('.stage[data-ready]');
await page.waitForTimeout(2500);
mkdirSync('public/media/home', { recursive: true });
await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile('public/media/home/share.png');
await browser.close();
