export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  await page.locator('.pc .slot[data-index="1"]').click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(600);
  await save('cover');
}
