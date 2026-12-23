export default async function capture({ page, open, save, animate }) {
  // A live reload of the development server would drop the styles added below in the middle of the shots.
  await page.routeWebSocket(/.*/, () => {});
  await open();
  // Leave the fall time to settle, with the hint and the controls hidden.
  await page.addStyleTag({ content: '.dp-hint,.dp-readout{display:none}' });
  await page.waitForTimeout(3500);
  await save('cover');

  // The fall. The picture starts on the draped cloth, which is also its still version, then drops it again: paused,
  // then stepped one image at a time so that every shot is evenly spaced.
  await page.addStyleTag({ content: '.dp-bar,.dp-top{visibility:hidden}' });
  const press = (title) => page.evaluate((name) => document.querySelector(`.dp button[title="${name}"]`).click(), title);
  await page.evaluate(() => {
    const input = document.querySelector('.dp-terminal input');
    input.value = 'pauseCamera';
    input.form.requestSubmit();
  });
  await press('Pause');
  await animate('drape', {
    frames: 34,
    every: 30,
    width: 900,
    step: async (i) => {
      if (i === 5) await press('Recommencer');
      if (i > 5) for (let n = 0; n < 4; n++) await press('Image suivante');
      await page.waitForTimeout(60);
    },
  });
}
