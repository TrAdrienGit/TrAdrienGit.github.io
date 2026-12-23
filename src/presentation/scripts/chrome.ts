/** Behaviour shared by every page: theme button, e-mail address, copy button. */
const root = document.documentElement;
const button = document.querySelector<HTMLButtonElement>('button.theme');

function showTheme() {
  const dark = root.dataset.theme === 'dark';
  button?.setAttribute('aria-label', (dark ? button.dataset.light : button.dataset.dark) ?? '');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0c0f' : '#ffffff');
}

button?.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('theme', root.dataset.theme);
  } catch {
    // Storage refused: the choice lasts for this page only.
  }
  showTheme();
});
showTheme();

// The address is not written in the page source, where the simplest robots read it.
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-mail]')) {
  const address = atob(link.dataset.mail!);
  link.href = `mailto:${address}`;
  link.textContent = address;
}

for (const copy of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
  const label = copy.textContent;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(atob(copy.dataset.copy!));
      copy.textContent = copy.dataset.done!;
      setTimeout(() => (copy.textContent = label), 2200);
    } catch {
      location.href = `mailto:${atob(copy.dataset.copy!)}`;
    }
  });
}

export {};
