export default async function capture({ page, open, save }) {
  await open('?theme=light');
  await save('cover');
  await page.locator('.vt-team button').first().click();
  await page.locator('.vt-projects button').first().click();
  await page.getByRole('button', { name: /^(Modèle|Model)$/ }).click();
  await page.locator('.vt-page').evaluate((el) => (el.scrollTop = 480));
  await page.locator('.vt-json button[data-path="blocks.3"]').click();
  await page.waitForTimeout(900);
  await save('model');
}
