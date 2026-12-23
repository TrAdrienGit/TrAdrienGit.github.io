import type { Lang } from '@/bo/project';
import type { ProjectIndexEntry } from '@/dto/project-index';
import { countFor, FACETS, matches, NO_CRITERIA, readCriteria, writeCriteria, type Facet } from '@/bll/project-filter';

const data: { entries: ProjectIndexEntry[]; one: string; many: string; zero: string } = JSON.parse(document.querySelector('#index')!.textContent!);
const form = document.querySelector<HTMLFormElement>('.filters')!;
const lang = form.dataset.lang as Lang;
const field = form.querySelector('input')!;
const output = form.querySelector('output')!;
const reset = form.querySelector<HTMLButtonElement>('[type=reset]')!;
const rows = new Map([...document.querySelectorAll<HTMLLIElement>('.list li[data-slug]')].map((row) => [row.dataset.slug!, row]));
const none = document.querySelector<HTMLElement>('.none')!;
const buttons = [...form.querySelectorAll<HTMLButtonElement>('fieldset button:not(.more)')];
const facetOf = (button: HTMLElement) => button.closest('fieldset')!.dataset.facet as Facet;

let criteria = readCriteria(location.search, lang);

function render() {
  let found = 0;
  for (const entry of data.entries) {
    const shown = matches(entry, criteria);
    rows.get(entry.slug)!.hidden = !shown;
    if (shown) found++;
  }
  none.hidden = found > 0;
  output.textContent = found === 0 ? data.zero : found === 1 ? data.one : data.many.replace('2', String(found));
  for (const button of buttons) {
    const facet = facetOf(button);
    const pressed = criteria[facet] === button.value;
    const count = countFor(data.entries, criteria, facet, button.value);
    button.setAttribute('aria-pressed', String(pressed));
    button.disabled = !count && !pressed;
    button.querySelector('span')!.textContent = String(count);
    if (pressed) button.hidden = false;
  }
  reset.hidden = !criteria.query && FACETS.every((f) => !criteria[f]);
}

/** The address follows the filters, so that a filtered list can be shared. */
function change(next: Partial<typeof criteria>) {
  criteria = { ...criteria, ...next };
  history.replaceState(null, '', location.pathname + writeCriteria(criteria, lang));
  if (document.startViewTransition && next.query === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(render);
  else render();
}

field.value = criteria.query;
field.addEventListener('input', () => change({ query: field.value }));
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('reset', () => change({ ...NO_CRITERIA }));
for (const button of buttons)
  button.addEventListener('click', () => {
    const facet = facetOf(button);
    change({ [facet]: criteria[facet] === button.value ? null : button.value });
  });
for (const more of form.querySelectorAll<HTMLButtonElement>('.more'))
  more.addEventListener('click', () => {
    const extra = [...more.parentElement!.querySelectorAll<HTMLButtonElement>('[data-extra]')];
    for (const button of extra) button.hidden = false;
    extra[0]?.focus();
    more.remove();
  });
render();

// Picture of the project under the pointer, or under the keyboard focus.
const preview = document.querySelector<HTMLElement>('.preview')!;
const image = preview.querySelector('img')!;
if (matchMedia('(min-width: 60.01rem)').matches) {
  const show = (row: HTMLElement) => {
    const source = row.querySelector('img');
    if (!source) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    image.src = (calm && row.querySelector('source')?.srcset) || source.getAttribute('src')!;
    preview.style.setProperty('--field', row.style.getPropertyValue('--field'));
  };
  for (const row of rows.values()) {
    row.addEventListener('pointerenter', () => show(row));
    row.addEventListener('focusin', () => show(row));
  }
  const first = [...rows.values()].find((row) => !row.hidden);
  if (first) show(first);
}
