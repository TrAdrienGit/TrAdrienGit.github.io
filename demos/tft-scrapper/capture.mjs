// The program half way through the second profile, so that the page and the results both show.
export default async function capture({ page, open, save }) {
  await open();
  await page.waitForFunction(() => /Nacre|Houle/.test(document.querySelector('.address')?.textContent ?? '') && document.querySelector('.page .now'), null, { timeout: 30000 });
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /^(Pause)$/ }).click();
  await save('cover');
}
