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
