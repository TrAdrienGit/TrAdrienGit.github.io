export default async function capture({ page, open, save, animate }) {
  // A live reload of the development server would restart the world in the middle of the shots.
  await page.routeWebSocket(/.*/, () => {});
  await open();
  const map = page.locator('.rb-map canvas');
  // Walk a little first, so that the map shows explored ground and several biomes.
  for (const [key, times] of [['ArrowRight', 6], ['ArrowDown', 4], ['ArrowLeft', 2]]) {
    for (let i = 0; i < times; i++) await map.press(key);
    await page.waitForTimeout(3200);
  }
  await page.waitForTimeout(1500);
  await save('cover');

  await animate('walk', {
    frames: 24,
    every: 90,
    width: 800,
    target: page.locator('.rb-map'),
    step: async (i) => {
      if (i < 16 && i % 2 === 0) await map.press('ArrowUp');
    },
  });

  await page.getByRole('button', { name: /^(Retour au départ|Back to start)$/ }).click();
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: /^(Propagation mise de côté|Spread set aside)$/ }).click();
  await page.getByRole('button', { name: /^(Lancer la boucle|Run the loop)$/ }).click();
  await page.locator('.rb-status.bad').waitFor({ timeout: 90000 });
  await save('spread');
}
