export default async function capture({ page, open, save, animate }) {
  // A live reload of the development server would drop the changes below in the middle of the shots.
  await page.routeWebSocket(/.*/, () => {});
  await open();
  await page.waitForTimeout(2000);
  await save('cover');

  await page.getByRole('button', { name: /^(Carte|Map)$/ }).click();
  await page.waitForTimeout(1700);
  await save('map');

  // The slider sets the passage from map to relief, so that the frames are evenly spaced.
  const passage = page.getByRole('slider', { name: /Passage|From map/ });
  await animate('rise', {
    frames: 30,
    every: 30,
    width: 900,
    target: page.locator('.pn-stage'),
    step: async (i) => {
      await passage.fill(String(Math.round(Math.min(1, Math.max(0, (i - 3) / 20)) * 100)));
      await page.waitForTimeout(60);
    },
  });
}
