import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { dark, overflow, projects, watch } from './helpers';

const PAGES = ['/', '/en/', '/projets/', '/en/projects/', '/parcours/', '/en/resume/', '/mentions-legales/', '/404.html', ...projects.map((p) => `/projets/${p.slug}/`)];

for (const path of PAGES) {
  test(`${path} is clean, accessible and fits every width`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(path);
    for (const width of [360, 820, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await overflow(page), `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

for (const path of ['/', '/projets/', '/parcours/', `/projets/${projects[0].slug}/`]) {
  test(`${path} is accessible in the dark theme`, async ({ page }) => {
    await dark(page);
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  });
}

test('the theme is light at first, then remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Passer en thème sombre' }).click();
  await page.goto('/parcours/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('each page leads to its translation', async ({ page }) => {
  await page.goto(`/projets/${projects[0].slug}/`);
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(`/en/projects/${projects[0].slug}/`);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('filters narrow the list, live in the address and can be cleared', async ({ page }) => {
  await page.goto('/projets/');
  const rows = page.locator('.list li[data-slug]:visible');
  await expect(rows).toHaveCount(projects.length);
  await page.getByRole('button', { name: /^Java\s?\d/ }).click();
  await expect(page).toHaveURL(/langage=java/);
  const kept = await rows.count();
  expect(kept).toBeGreaterThan(0);
  expect(kept).toBeLessThan(projects.length);
  await page.reload();
  await expect(rows).toHaveCount(kept);
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(rows).toHaveCount(projects.length);
  await page.getByRole('searchbox').fill('zzzz');
  await expect(page.getByText('Aucun projet ne correspond')).toBeVisible();
});

test('both resume files download in one click', async ({ page }) => {
  for (const [path, file] of [['/', 'CV-Adrien-Tronchon.pdf'], ['/en/', 'Resume-Adrien-Tronchon.pdf']]) {
    await page.goto(path);
    const download = page.waitForEvent('download');
    await page.locator('header.site a.cv').click();
    expect((await download).suggestedFilename()).toBe(file);
  }
});

test('the cloth reacts to the pointer', async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.stage')).toHaveAttribute('data-ready', '');
  await page.mouse.move(720, 330);
  await page.mouse.down();
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-state', 'grabbing');
  await page.mouse.move(800, 420, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.stage')).toHaveAttribute('data-touched', '');
  expect(problems).toEqual([]);
});

test('every internal link leads somewhere', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    for (const href of await page.locator('a[href]').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href)))
      if (href.startsWith('http://localhost:4330')) seen.add(href.split('#')[0]);
  }
  for (const url of seen) expect((await request.get(url)).status(), url).toBe(200);
});
