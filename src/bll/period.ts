import type { Lang } from '@/bo/project';

const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB' };

export function month(value: string, lang: Lang): string {
  const [year, m] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, m - 1, 1)),
  );
}

/** "juillet 2020 à juillet 2023", or a single month when both ends are the same. */
export function period(from: string, to: string, lang: Lang): string {
  if (from === to) return month(from, lang);
  return `${month(from, lang)} ${lang === 'fr' ? 'à' : 'to'} ${month(to, lang)}`;
}

/** "2020–2023" or "2026". */
export function years(from: string, to: string): string {
  const [a, b] = [from.slice(0, 4), to.slice(0, 4)];
  return a === b ? a : `${a}\u2013${b}`;
}
