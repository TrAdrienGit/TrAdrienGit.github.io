export default async function capture({ page, open, save }) {
  await open('?theme=light');
  const scrub = page.locator('.vp-line input');
  await scrub.fill('3.4');
  await scrub.blur();
  await page.waitForTimeout(400);
  await save('cover');
}
