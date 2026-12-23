export default async function capture({ page, open, save }) {
  await open();
  await page.locator('.head form button').click();
  await page.locator('.states button').nth(1).click();
  await page.locator('.head form button').click();
  await page.waitForTimeout(600);
  await save('cover');
}
