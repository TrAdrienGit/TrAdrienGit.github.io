/** Invented scenes: shapes, light and type only. */
import type { Scene } from './scene';

export function scenes(lang: 'fr' | 'en'): Scene[] {
  const say = (fr: string, en: string) => (lang === 'fr' ? fr : en);
  const base = (id: string, title: string): Omit<Scene, 'shots'> => ({
    id, title, lang, width: 1080, height: 1920, fps: 30,
    voices: { narrateur: lang === 'fr' ? { speaker: 'Baldur Sanjin' } : { speaker: 'Damien Black', fx: 'deep' } },
    music: { prompt: 'slow ambient strings, distant bells', volume: 0.45 },
  });
  const line = (fr: string, en: string) => [{ who: 'narrateur', text: say(fr, en) }];

  return [
    {
      ...base('veilleur', say('Le dernier veilleur', 'The last keeper')),
      shots: [
        {
          id: 's01_cote', transition: { type: 'black', dur: 1.2 }, lines: line('Chaque nuit, la lampe faisait le tour de la mer.', 'Every night, the lamp swept across the sea.'),
          bg: { prompt: 'no humans, scenery, stormy sea, cliffs, night sky', seed: 4, parallax: true },
          elements: [
            { name: 'phare', prompt: 'white lighthouse, lit lantern room', seed: 2, x: 0.68, y: 0.77, h: 0.42, depth: 0.55, enter: 'rise', glow: '#ffd27a', glow_size: 40, glow_pulse: 0.25 },
            { name: 'barque', prompt: 'small sailing boat, silhouette', seed: 7, x: 0.27, y: 0.73, h: 0.09, depth: 0.8, enter: 'left', float: 0.008, sway: 3 },
          ],
          camera: { from: [1, 0, 0], to: [1.18, 0.03, -0.01], ease: 'inOutSine', shake: 0 },
          grade: { tint: '#3a6ad0', amount: 0.35 }, lights: [{ x: 0.68, y: 0.38, r: 0.7, color: '#ffb860', strength: 0.34, flicker: true }],
          fx: ['fog'],
        },
        {
          id: 's02_orage', transition: { type: 'fade', dur: 1 }, lines: line('Puis vint un orage que personne n’avait annoncé.', 'Then came a storm nobody had announced.'),
          bg: { prompt: 'no humans, scenery, black waves, heavy clouds', seed: 11, parallax: true },
          elements: [{ name: 'barque', prompt: 'small sailing boat, silhouette', seed: 7, x: 0.55, y: 0.72, h: 0.16, depth: 0.8, float: 0.02, sway: 9 }],
          camera: { from: [1.15, -0.03, 0], to: [1.05, 0.02, 0], ease: 'linear', shake: 0.8 },
          grade: { tint: '#6a5ad0', amount: 0.4, saturate: 0.85 },
          fx: ['rain', 'fog'], flashes: [{ t: 1.6, color: '#d0c0ff', bolt: 0.34, strength: 0.75 }, { t: 3.9, color: '#d0c0ff', bolt: 0.72, strength: 0.6 }],
        },
        {
          id: 's03_carton', transition: { type: 'black', dur: 1.5 }, min: 4.5,
          camera: { from: [1, 0, 0], to: [1, 0, 0], ease: 'inOutSine', shake: 0 },
          fx: ['dust'], card: { title: say('VEILLE', 'WATCH'), subtitle: say('Premier chapitre', 'Chapter one'), color: '#f0dcb0' },
        },
      ],
    },
    {
      ...base('lanternes', say('La nuit des lanternes', 'The night of lanterns')),
      shots: [
        {
          id: 's01_toits', transition: { type: 'black', dur: 1.2 }, lines: line('Une fois l’an, la ville rend sa lumière au ciel.', 'Once a year, the town gives its light back to the sky.'),
          bg: { prompt: 'no humans, scenery, old rooftops, dusk sky, lit windows', seed: 3, parallax: true },
          elements: [
            { name: 'lanterne', prompt: 'paper lantern, warm glow', seed: 1, x: 0.3, y: 0.56, h: 0.15, depth: 0.9, anchor: 'center', enter: 'rise', float: 0.014, sway: 5, glow: '#ff9a3c', glow_size: 50, glow_pulse: 0.3 },
            { name: 'lanterne', prompt: 'paper lantern, red', seed: 9, x: 0.72, y: 0.38, h: 0.1, depth: 0.6, anchor: 'center', enter: 'rise', enter_at: 1, float: 0.012, sway: 4, glow: '#ff6a3c', glow_size: 40 },
            { name: 'lanterne', prompt: 'paper lantern, far away', seed: 5, x: 0.56, y: 0.2, h: 0.055, depth: 0.3, anchor: 'center', enter: 'pop', enter_at: 2, float: 0.01, glow: '#ffc060', glow_size: 26 },
          ],
          camera: { from: [1.14, 0, 0.03], to: [1.02, 0, -0.02], ease: 'inOutSine', shake: 0 },
          grade: { tint: '#ff9040', amount: 0.22 }, fx: ['embers'],
        },
        {
          id: 's02_ciel', transition: { type: 'fade', dur: 1.2 }, lines: line('Plus personne ne parle. On regarde.', 'Nobody speaks. Everyone watches.'),
          bg: { prompt: 'no humans, scenery, deep blue sky, rooftops far below', seed: 8, parallax: true },
          elements: [
            { name: 'astre', prompt: 'pale full moon', seed: 3, x: 0.64, y: 0.24, h: 0.17, depth: 0.15, anchor: 'center', glow: '#cfe0ff', glow_size: 60 },
            { name: 'lanterne', prompt: 'paper lantern, warm glow', seed: 1, x: 0.38, y: 0.5, h: 0.24, depth: 1, anchor: 'center', float: 0.018, sway: 6, glow: '#ff9a3c', glow_size: 70, glow_pulse: 0.2 },
          ],
          camera: { from: [1, 0, 0], to: [1.2, -0.02, -0.04], ease: 'outCubic', shake: 0 },
          fx: ['embers', 'dust'], fx_color: '#ffb060',
        },
      ],
    },
    {
      ...base('passage', say('Le passage', 'The passage')),
      shots: [
        {
          id: 's01_dunes', transition: { type: 'black', dur: 1.2 }, lines: line('La porte n’apparaît qu’à la dernière heure du jour.', 'The gate only appears in the last hour of the day.'),
          bg: { prompt: 'no humans, scenery, red dunes, huge evening sky', seed: 6, parallax: true },
          elements: [
            { name: 'arche', prompt: 'ancient stone arch', seed: 4, x: 0.5, y: 0.76, h: 0.36, depth: 0.6, enter: 'rise', glow: '#ffe0a0', glow_size: 30 },
            { name: 'anneau', prompt: 'thin golden ring, floating', seed: 2, x: 0.5, y: 0.54, h: 0.13, depth: 0.7, anchor: 'center', enter: 'pop', enter_at: 1.4, spin: 24, pulse: 0.05, glow: '#ffd060', glow_size: 45, glow_pulse: 0.4 },
          ],
          camera: { from: [1, 0, 0], to: [1.3, 0, 0.02], ease: 'inOutSine', shake: 0 },
          grade: { tint: '#ff7040', amount: 0.2, saturate: 1.1 }, fx: ['sparks'],
        },
        {
          id: 's02_carton', transition: { type: 'flash', dur: 0.8 }, min: 4,
          bg: { prompt: 'no humans, scenery, empty night dunes, stars', seed: 14, parallax: true },
          camera: { from: [1.1, 0, 0], to: [1, 0, 0], ease: 'outCubic', shake: 0 },
          fx: ['wisps'], card: { title: say('SEUIL', 'GATE'), subtitle: say('Bientôt', 'Soon'), color: '#cfe4ff' },
        },
      ],
    },
  ];
}
