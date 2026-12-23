export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  await page.locator('.door:enabled').first().hover();
  await page.waitForTimeout(700);
  await save('cover');
}
