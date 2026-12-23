export default async function capture({ page, open, save }) {
  await open('');
  await page.getByRole('dialog').getByRole('button', { name: 'Télécharger', exact: true }).click();
  await page.waitForTimeout(3000);
  await page.mouse.move(0, 0);
  await save('cover');
}
