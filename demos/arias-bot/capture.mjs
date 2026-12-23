export default async function capture({ page, open, save }) {
  await open('');
  await page.getByRole('button', { name: '!update', exact: true }).click();
  await page.waitForTimeout(3200);
  await page.mouse.move(0, 0);
  await save('cover');
}
