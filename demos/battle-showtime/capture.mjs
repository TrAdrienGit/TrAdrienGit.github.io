export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  await page.waitForSelector('.screen:not(.cinema)', { timeout: 20000 });
  await page.getByRole('button', { name: /^(Orage|Storm)$/ }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Final en 3 actes|Three-act finale/ }).click();
  // Just after the hit: the beam and the shockwaves, once the flash is gone.
  await page.waitForTimeout(3650);
  await save('cover');

  // The same moment without any interface, for the home page.
  await page.locator('.ambiances button').first().click();
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '.dock,.bar-top,.bar-bottom,.plate{display:none!important}' });
  await page.getByRole('button', { name: /Final en 3 actes|Three-act finale/, includeHidden: true }).dispatchEvent('click');
  await page.waitForTimeout(3650);
  await save('scene', page.locator('.bs canvas'));
}
