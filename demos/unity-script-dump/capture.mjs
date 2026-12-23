export default async function capture({ page, open, save, animate }) {
  // A live reload of the development server would restart the generation in the middle of the shots.
  await page.routeWebSocket(/.*/, () => {});
  await open();
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Plan fini');
  await page.waitForTimeout(300);
  await save('cover');

  const slider = page.getByRole('slider', { name: 'Étape' });
  const last = Number(await slider.getAttribute('max'));
  await animate('generation', {
    frames: 40,
    every: 60,
    width: 900,
    target: page.locator('.us-sheet'),
    step: async (i) => {
      await slider.fill(String(Math.round((i / 39) * last)));
    },
  });
}
