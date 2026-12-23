import { h } from '../_kit/dom';
import { creatureArt } from './creatures';
import { parseTeam, type Draft } from './showdown';
import { button, modal, type App } from './ui';

export const SAMPLE = `Wispet @ Ward Vest
Ability: Cold Spot
Level: 100
Tera Type: Ghost
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Wisp Burst
- White Gale
- Night Rake
- Still Thought

Sporling @ Tart Berry
Ability: Spore Coat
Level: 100
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
- Spore Cloud
- Acid Drip
- Sun Bloom
- Guard Up`;

/** The mod's import window: paste, live check, model preview. Nothing is created until it is confirmed. */
export function importWindow(app: App, apply: (drafts: Draft[]) => void) {
  const { t } = app;
  const area = h('textarea', { rows: 12, spellcheck: 'false', 'aria-label': t.importTitle });
  area.value = SAMPLE;
  const preview = h('div', { class: 'preview' });
  const report = h('ul', { class: 'report', 'aria-live': 'polite' });
  let drafts: Draft[] = [];
  const confirm = button(t.import, () => { dialog.close(); apply(drafts); }, { class: 'accent' });
  const check = () => {
    const parsed = parseTeam(area.value);
    drafts = parsed.drafts;
    preview.replaceChildren(...drafts.map((d) => creatureArt(d.species, d.shiny)));
    const problems = parsed.errors.map((e) => t.errors.block(e.block, e.reason === 'legality' ? t.refusal[e.refusal.code](e.refusal.args ?? {}) : t.errors[e.reason](e.value)));
    report.replaceChildren(...(problems.length ? problems : [drafts.length ? t.importOk(drafts.length) : t.importEmpty]).map((line) => h('li', { class: problems.length ? 'bad' : 'good' }, line)));
    confirm.disabled = !drafts.length || problems.length > 0;
  };
  area.addEventListener('input', check);
  const dialog = modal(app, t.importTitle, [h('p', null, t.importText), area, preview, report], [button(t.cancel, () => dialog.close()), confirm]);
  check();
  area.setSelectionRange(0, 0);
  area.scrollTop = 0;
}
