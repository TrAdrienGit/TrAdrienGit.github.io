export default async function capture({ page, open, save }) {
  await open();
  const [first, second] = [page.locator('.ts-clients input').nth(0), page.locator('.ts-clients input').nth(1)];
  await first.fill('/broadcast salut');
  await first.press('Enter');
  await page.waitForTimeout(1600);
  await second.fill('/fill 1 1');
  await second.press('Enter');
  // Caught with the answer half way along the wire.
  await page.waitForTimeout(700);
  await page.evaluate(() => document.activeElement.blur());
  await save('cover');
}
