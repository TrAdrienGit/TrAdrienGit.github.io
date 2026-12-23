// The finished search: the rods reach the target and the map shows where it was found.
export default async function capture({ page, open, save }) {
  await open();
  await page.locator('select').selectOption('fast');
  await page.waitForFunction(() => document.querySelector('.verdict')?.textContent, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  await save('cover');
}
