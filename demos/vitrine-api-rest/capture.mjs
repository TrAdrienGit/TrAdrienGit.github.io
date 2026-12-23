export default async function capture({ page, open, save }) {
  await open('?theme=light');
  await page.locator('[data-route="member-create"]').click();
  await page.getByRole('button', { name: /^(Envoyer|Send)$/ }).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(900);
  await save('cover');
}
