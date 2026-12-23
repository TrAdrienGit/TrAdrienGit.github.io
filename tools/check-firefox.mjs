// Opens every demo from the page of its project, in the Firefox of this machine: npm run check:firefox -- [slug…]
// Uses the site already running (npm run dev), or the address in BASE.
import { readdirSync } from 'node:fs';
import { launchFirefox, wait } from './firefox.mjs';

const base = process.env.BASE ?? 'http://localhost:4321';
const asked = process.argv.slice(2);
const slugs = readdirSync('content/projects').filter((slug) => !asked.length || asked.includes(slug));
const firefox = await launchFirefox();
let problems = [];
firefox.on(({ method, params }) => {
  if (method === 'log.entryAdded' && params.level === 'error') problems.push(params.text ?? 'unknown error');
  if (method === 'network.responseCompleted' && params.response.status >= 400 && !params.request.url.endsWith('/favicon.ico')) problems.push(`${params.response.status} ${params.request.url}`);
});

let failures = 0;
try {
  for (const slug of slugs) {
    problems = [];
    const page = await firefox.newPage();
    await page.goto(`${base}/projets/${slug}/`);
    const [x, y, seen] = await page.evaluate(`(() => { const r = document.querySelector('.start .button').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.bottom <= innerHeight]; })()`);
    if (!seen) problems.push('the start button is below the screen');
    else {
      await page.click(x, y);
      let state;
      for (let i = 0; i < 40 && state !== 'running' && state !== 'failed'; i++) {
        await wait(250);
        state = await page.evaluate(`document.querySelector('.frame').dataset.state ?? ''`);
      }
      await wait(1500);
      if (state !== 'running') problems.push(`the demo is "${state}"`);
      const [top, bottom] = await page.evaluate(`(() => { const r = document.querySelector('.frame').getBoundingClientRect(); return [r.top, r.bottom - innerHeight]; })()`);
      if (top < 0 || bottom > 1) problems.push(`the frame is not entirely on screen (${Math.round(top)}, ${Math.round(bottom)})`);
      const [inside] = await page.frames();
      const filled = inside && (await page.evaluate(`[document.querySelector('#app')?.childElementCount ?? document.body.childElementCount, [...document.querySelectorAll('.demo-bar')].some((bar) => bar.offsetHeight)]`, inside.context));
      if (!filled?.[0]) problems.push('the frame is empty');
      if (filled?.[1]) problems.push('the way back is shown inside the frame');
    }
    if (problems.length) failures++;
    console.log(`${problems.length ? 'PROBLEM' : 'ok     '} ${slug}${problems.map((problem) => `\n          ${problem.slice(0, 220)}`).join('')}`);
    await page.close();
  }
} finally {
  await firefox.close();
}
console.log(failures ? `${failures} project(s) to look at.` : `${slugs.length} demos start in Firefox.`);
process.exitCode = failures ? 1 : 0;
