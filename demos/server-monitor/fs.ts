// Invented disk for the file browser. Sizes are bytes; folders hold the sum of their content.
import { random } from '../_kit/random';

export interface Node {
  name: string;
  size: number;
  files: number;
  modified: number;
  children: Node[] | null;
}

const MB = 2 ** 20;
/** Folder path, file name pattern, number of files, size range in megabytes. */
const RECIPE: [string, string, number, number, number][] = [
  ['data/models', 'language-#.gguf', 4, 2600, 7800],
  ['data/models', 'diffusion-#.safetensors', 3, 1900, 6400],
  ['data/cloud/photos', 'IMG_#.jpg', 90, 3, 14],
  ['data/cloud/videos', 'clip-#.mp4', 16, 180, 1400],
  ['data/cloud/documents', 'scan-#.pdf', 30, 1, 18],
  ['data/public', 'archive-#.zip', 7, 120, 900],
  ['data/transcribe/in', 'meeting-#.mp4', 5, 300, 1100],
  ['data/transcribe/out', 'meeting-#.srt', 14, 1, 2],
  ['srv/game/world', 'region-#.mca', 48, 6, 60],
  ['srv/game/libraries', 'lib-#.jar', 24, 4, 70],
  ['var/backups', 'notes-#.sql.gz', 14, 160, 420],
  ['var/log', 'journal-#.log', 18, 20, 130],
  ['var/lib/docker', 'layer-#.tar', 26, 40, 620],
  ['usr/lib', 'module-#.so', 60, 2, 46],
];

export function disk(seed = 11, now = 0): Node {
  const r = random(seed);
  const root: Node = { name: '/', size: 0, files: 0, modified: now, children: [] };
  for (const [path, pattern, count, min, max] of RECIPE) {
    let folder = root;
    for (const part of path.split('/')) {
      let next = folder.children!.find((c) => c.name === part);
      if (!next) folder.children!.push((next = { name: part, size: 0, files: 0, modified: now, children: [] }));
      folder = next;
    }
    for (let i = 1; i <= count; i++) {
      const name = pattern.replace('#', String(i).padStart(2, '0'));
      folder.children!.push({ name, size: Math.round(r.between(min, max) * MB), files: 1, modified: now - r.int(1, 400) * 86_400_000, children: null });
    }
  }
  const total = (node: Node) => {
    if (!node.children) return;
    node.children.forEach(total);
    node.size = node.children.reduce((s, c) => s + c.size, 0);
    node.files = node.children.reduce((s, c) => s + c.files, 0);
    node.modified = Math.max(...node.children.map((c) => c.modified));
    node.children.sort((a, b) => b.size - a.size);
  };
  total(root);
  return root;
}

export const extension = (name: string) => {
  const dot = name.lastIndexOf('.');
  return dot > 0 && name.length - dot <= 12 ? name.slice(dot + 1).toLowerCase() : '';
};

export function find(root: Node, path: string): Node | null {
  let node = root;
  for (const part of path.split('/').filter(Boolean)) {
    const next = node.children?.find((c) => c.name === part);
    if (!next) return null;
    node = next;
  }
  return node;
}

export const join = (path: string, name: string) => `${path.replace(/\/$/, '')}/${name}`;

/** Total size and number of files by extension, the largest first. */
export function extensions(node: Node) {
  const totals = new Map<string, { size: number; files: number }>();
  const walk = (n: Node) => {
    if (n.children) return n.children.forEach(walk);
    const key = extension(n.name);
    const t = totals.get(key) ?? { size: 0, files: 0 };
    t.size += n.size;
    t.files++;
    totals.set(key, t);
  };
  walk(node);
  return [...totals].map(([ext, t]) => ({ ext, ...t })).sort((a, b) => b.size - a.size);
}
