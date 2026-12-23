/** Rules of TFT_Overlay.cpp: what happens at launch, the Insert key, the drawn shape and the screen zones. */

export const SCREEN = { width: 1920, height: 1080 };

export type ZoneGroup = 'bar' | 'gold' | 'shop' | 'name' | 'count';
export interface Zone { id: string; group: ZoneGroup; x: [number, number]; y: [number, number] }

const zone = (id: string, group: ZoneGroup, x0: number, x1: number, y0: number, y1: number): Zone => ({ id, group, x: [x0, x1], y: [y0, y1] });

/** Coordinates written in the program for a 1920 × 1080 screenshot. */
export const ZONES: readonly Zone[] = [
  zone('boundaries_test', 'bar', 259, 1491, 870, 1079),
  zone('boundaries_golds', 'gold', 831, 924, 881, 909),
  zone('boundaries_level', 'gold', 265, 366, 878, 909),
  zone('boundaries_xp', 'gold', 402, 442, 878, 909),
  ...[480, 683, 884, 1086, 1287].map((x, i) => zone(`boundaries_buy${i + 1}`, 'shop', x, x + (i === 4 ? 130 : 129), 1040, 1068)),
  ...[289, 340, 390, 440, 491, 541, 591, 642, 692].map((y, i) => zone(`boundaries_synergy${i + 1}`, 'name', 60, 198, y, y + 17)),
  ...[293, 343, 394, 444, 494, 544, 595, 645, 695].map((y, i) => zone(`boundaries_nb_synergy${i + 1}`, 'count', 52, 74, y, y + 29)),
];

export interface Files {
  /** scrap_url.json */
  wanted: string[];
  /** URL list kept in json/compositions.json, null when the file is absent. */
  compositions: string[] | null;
  /** URL list kept in scrapped/metadata.json. */
  scrapped: string[] | null;
}

const same = (a: string[], b: string[] | null) => !!b && a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

/** The two comparisons made at launch: download only if the list changed, compute only if the file is out of date. */
export function launch(files: Files) {
  return { compute: !same(files.wanted, files.compositions), scrape: !same(files.wanted, files.scrapped) };
}

/** Console of one launch, with the messages the program prints, and the files it leaves behind. */
export function run(files: Files) {
  const { compute, scrape } = launch(files);
  const log = ['Parameters loading complete', 'Synergy loading complete', 'URL loading complete'];
  log.push(compute ? "URLs doesn't match, computing a new composition file" : 'URLs matches, no need to compute a new composition file');
  log.push(scrape ? "URLs doesn't match, scrapping the URLs" : 'URLs matches, no need to scrap the URLs');
  if (scrape) log.push('Start of the scrapping ...', 'Scrapping complete');
  else log.push('Skip scrapping phase');
  log.push('Scrapped metadata loading complete');
  if (compute) {
    files.wanted.forEach((_, i) => log.push(`Starting to filter data ...${i}`, 'End of filtering data'));
    log.push('Saving composition datas to Json complete');
  } else log.push('Skipping composition data json creation/modification');
  log.push('Composition loading complete');
  const after: Files = { wanted: files.wanted, scrapped: scrape ? [...files.wanted] : files.scrapped, compositions: compute ? [...files.wanted] : files.compositions };
  return { log, files: after, compute, scrape };
}

/** glVertexPointer data of the program, in OpenGL coordinates (origin at the bottom left). */
export const VERTICES: readonly [number, number][] = [[200, 100], [100, 300], [300, 500], [600, 200], [100, 100], [300, 100]];

/** GL_POLYGON draws a fan from the first vertex, even when the shape is not convex: overlaps come out darker. */
export function fan(vertices: readonly [number, number][], height = SCREEN.height) {
  const at = ([x, y]: readonly [number, number]) => `${x},${height - y}`;
  return vertices.slice(1, -1).map((v, i) => [vertices[0], v, vertices[i + 2]].map(at).join(' '));
}

export interface Overlay { shown: boolean; collapsed: boolean; x: number; y: number; running: boolean }

/** Window position kept by ImGui in imgui.ini. */
export const initial = (): Overlay => ({ shown: true, collapsed: false, x: 1066, y: 372, running: true });

/** Insert hides the window and lets the mouse through, or brings it back. */
export function insert(o: Overlay) {
  const shown = !o.shown;
  return { overlay: { ...o, shown }, log: shown ? 'Overlay On' : 'Overlay Off' };
}

/** The window covers the whole screen: a click only reaches the game when the overlay lets the mouse through. */
export const reachesGame = (o: Overlay) => !o.running || !o.shown;

export function move(o: Overlay, x: number, y: number): Overlay {
  return { ...o, x: Math.round(Math.min(Math.max(0, x), SCREEN.width - 120)), y: Math.round(Math.min(Math.max(0, y), SCREEN.height - 40)) };
}
