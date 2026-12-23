export default async function capture({ open, save }) {
  await open('?theme=light');
  await save('cover');
}
