// Five of the mod's ambiances, with the colours, particle kinds and attack moments of their data files.

export type Scenery = 'sakura' | 'storm' | 'inferno' | 'spectral' | 'blizzard';

export interface Drift {
  color: string;
  count: number;
  size: number;
  /** Blocks per second. */
  fall: readonly [number, number, number];
  /** Height of the box the particles loop in. */
  height: number;
  /** Stretch along the fall, for rain. */
  stretch?: number;
  glow?: boolean;
}

export interface Ambiance {
  id: Scenery;
  top: string;
  horizon: string;
  fog: readonly [number, number];
  ground: string;
  floor: string;
  line: string;
  sun: { color: string; strength: number };
  fill: { sky: string; ground: string; strength: number };
  rim: string;
  drifts: readonly Drift[];
  /** Colour of the burst the ambiance adds when a move lands. */
  moment: string;
}

export const AMBIANCES: readonly Ambiance[] = [
  {
    id: 'sakura', top: '#3f5576', horizon: '#ff9a7a', fog: [22, 70], ground: '#5d6b4a', floor: '#cfa9a0', line: '#fff0ea',
    sun: { color: '#ffd0a8', strength: 2.4 }, fill: { sky: '#b9c4e8', ground: '#7a5a50', strength: 1.1 }, rim: '#ffb8a0',
    drifts: [{ color: '#ffb7cf', count: 260, size: 0.11, fall: [0.5, -0.55, 0.15], height: 9 }], moment: '#ffc0d8',
  },
  {
    id: 'storm', top: '#14131b', horizon: '#3a3745', fog: [14, 55], ground: '#2b3033', floor: '#5b6066', line: '#aeb6c0',
    sun: { color: '#b9c8e8', strength: 1.5 }, fill: { sky: '#8a90ab', ground: '#26252b', strength: 1.2 }, rim: '#cfe0ff',
    drifts: [
      { color: '#a9bcd6', count: 700, size: 0.025, fall: [2.4, -15, 0.8], height: 12, stretch: 18 },
      { color: '#e8e6d0', count: 90, size: 0.05, fall: [1.4, -0.4, 0.4], height: 6, glow: true },
    ], moment: '#fff6a0',
  },
  {
    id: 'inferno', top: '#200704', horizon: '#6a2009', fog: [15, 60], ground: '#1c1010', floor: '#4a2a25', line: '#ff7a20',
    sun: { color: '#ff9a50', strength: 2.1 }, fill: { sky: '#a0503a', ground: '#ff4a08', strength: 0.9 }, rim: '#ff7a30',
    drifts: [
      { color: '#ffb030', count: 180, size: 0.08, fall: [0.2, 1.1, 0.05], height: 9, glow: true },
      { color: '#6a5a58', count: 220, size: 0.06, fall: [0.35, -0.3, 0.1], height: 9 },
    ], moment: '#ff7a20',
  },
  {
    id: 'spectral', top: '#0c1a1c', horizon: '#284044', fog: [9, 40], ground: '#132220', floor: '#3b5250', line: '#7fe6c4',
    sun: { color: '#d6ffe2', strength: 1.5 }, fill: { sky: '#6fb8b0', ground: '#14231f', strength: 1.1 }, rim: '#5cffd0',
    drifts: [{ color: '#7af0d8', count: 70, size: 0.07, fall: [0.1, 0.35, 0.05], height: 5, glow: true }], moment: '#2bff9a',
  },
  {
    id: 'blizzard', top: '#a9c4dd', horizon: '#e4eef8', fog: [10, 42], ground: '#dbe6f0', floor: '#b4cadc', line: '#ffffff',
    sun: { color: '#ffffff', strength: 1.7 }, fill: { sky: '#e8f4ff', ground: '#8aa4bc', strength: 1.2 }, rim: '#ffffff',
    drifts: [{ color: '#ffffff', count: 900, size: 0.07, fall: [4.2, -1.3, 1.4], height: 9 }], moment: '#e0f4ff',
  },
];
