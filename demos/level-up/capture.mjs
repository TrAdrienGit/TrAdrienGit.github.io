export default async function capture({ page, open, save }) {
  await open('?theme=dark');
  const box = await page.locator('.plot').boundingBox();
  await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.4);
  await page.waitForTimeout(400);
  await save('cover');
}
