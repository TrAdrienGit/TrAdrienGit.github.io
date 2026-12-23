export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  await page.waitForSelector('.screen:not(.cinema)', { timeout: 20000 });
  await page.getByRole('button', { name: /^(Orage|Storm)$/ }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Final en 3 actes|Three-act finale/ }).click();
  // Just after the hit: the beam and the shockwaves, once the flash is gone.
  await page.waitForTimeout(3650);
  await save('cover');
}
