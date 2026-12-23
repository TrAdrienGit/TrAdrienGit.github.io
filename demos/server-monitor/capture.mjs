export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  // Transcription running: the curves climb and one video memory is in use.
  await page.locator('.stacks li').nth(2).locator('button').click();
  await page.waitForTimeout(14_000);
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement.blur());
  await save('cover');
  await page.locator('.head nav button').nth(2).click();
  await page.waitForTimeout(500);
  await page.addStyleTag({ content: '.split{height:22rem!important}.treemap{height:24rem!important}' });
  await page.waitForTimeout(500);
  await save('files');
}
