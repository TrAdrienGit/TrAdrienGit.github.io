export default async function capture({ page, open, save }) {
  await open('?theme=light');
  await page.getByRole('button', { name: /^(Je suis prêt|I’m ready)$/ }).first().click();
  await page.waitForTimeout(2200);
  await save('cover');
}
