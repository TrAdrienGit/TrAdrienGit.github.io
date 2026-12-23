import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { dark, demoUrl, overflow, projects, watch } from './helpers';

for (const project of projects) {
  test.describe(project.slug, () => {
    const rebuilt = project.demo.kind === 'rebuilt';

    test('starts inside the project page', async ({ page }) => {
      const problems = watch(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/projets/${project.slug}/`);
      await page.getByRole('link', { name: 'Lancer la démo' }).click();
      const frame = page.frameLocator('.frame iframe');
      await expect(frame.locator(rebuilt ? '#app[data-ready]' : '#app')).toBeVisible();
      await page.waitForTimeout(1200);
      expect(problems).toEqual([]);
    });

    if (!rebuilt) return;

    test('works alone, in English, on a phone, in the dark', async ({ page }) => {
      const problems = watch(page);
      await dark(page);
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto(demoUrl(project, true));
      await expect(page.locator('#app[data-ready]')).toBeVisible();
      await page.waitForTimeout(800);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
    });

    test('is accessible', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(demoUrl(project));
      await expect(page.locator('#app[data-ready]')).toBeVisible();
      await page.waitForTimeout(600);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target).join(' | ')}`)).toEqual([]);
    });
  });
}

const [first] = projects;

for (const size of [{ width: 1366, height: 650 }, { width: 1440, height: 900 }, { width: 1920, height: 950 }]) {
  test(`the start button is in sight on arrival, ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    for (const { slug } of projects) {
      await page.goto(`/projets/${slug}/`);
      const box = (await page.locator('.start .button').boundingBox())!;
      expect(box.y + box.height, slug).toBeLessThanOrEqual(size.height);
    }
  });
}

test('a demo that cannot start says so, and can be tried again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/_astro/main.*.js', (route) => route.abort());
  await page.goto(`/projets/${first.slug}/`);
  await page.getByRole('link', { name: 'Lancer la démo' }).click();
  await expect(page.locator('.wait')).toContainText("La démo n'a pas démarré.");
  // Its way back would open the page of the project inside itself.
  await expect(page.frameLocator('.frame iframe').locator('.demo-bar')).toBeHidden();
  await page.unroute('**/_astro/main.*.js');
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.locator('.frame')).toHaveAttribute('data-state', 'running');
});
