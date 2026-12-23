export default async function capture({ page, open, save }) {
  await open();
  await page.waitForTimeout(5500);
  await save('cover');
}
