export default async function capture({ open, save }) {
  await open();
  await save('cover');
}
