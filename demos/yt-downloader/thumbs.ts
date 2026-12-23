// Drawn thumbnails of the invented videos.
import { s } from '../_kit/dom';
import type { Video } from './data';

export function thumb(scene: Video['scene']) {
  const picture = s('svg', { viewBox: '0 0 160 90', preserveAspectRatio: 'xMidYMid slice', class: `thumb ${scene}`, 'aria-hidden': 'true' });
  const rect = (x: number, y: number, width: number, height: number, fill: string) => s('rect', { x, y, width, height, fill });
  const path = (d: string, fill: string) => s('path', { d, fill });
  const circle = (cx: number, cy: number, r: number, fill: string) => s('circle', { cx, cy, r, fill });
  if (scene === 'hills') {
    picture.append(rect(0, 0, 160, 90, '#f2c7a0'), circle(112, 34, 13, '#fff2d6'), path('M0 58 34 30 66 55 96 38 160 66V90H0z', '#8a6f8f'),
      path('M0 70 40 52 82 72 120 58 160 76V90H0z', '#4f4a6b'), rect(0, 62, 160, 5, '#f6e2d2'), path('M0 80q50-14 90 0t70-4v14H0z', '#26263d'));
  } else if (scene === 'sea') {
    picture.append(rect(0, 0, 160, 90, '#cfe6e4'), circle(36, 26, 10, '#fff'), ...[44, 54, 65, 77].map((y, i) =>
      path(`M0 ${y}q20-8 40 0t40 0 40 0 40 0V90H0z`, ['#6fb3b4', '#3b8c95', '#1f6675', '#10414f'][i])), path('M118 18h8l3 30h-14z', '#b8322c'), rect(116, 14, 12, 5, '#10414f'));
  } else if (scene === 'orbit') {
    picture.append(rect(0, 0, 160, 90, '#1d2233'), ...[18, 30, 43].map((r) => s('circle', { cx: 80, cy: 45, r, fill: 'none', stroke: '#c9a26b', 'stroke-width': 1.5 })),
      circle(80, 45, 9, '#f2b441'), circle(98, 45, 4, '#e7e2d6'), circle(59, 23, 5, '#d9724c'), circle(116, 68, 7, '#6fa8b8'));
  } else {
    picture.append(rect(0, 0, 160, 90, '#33305a'), circle(128, 20, 9, '#f4e9c1'), ...[[4, 40], [26, 24], [50, 52], [70, 32], [96, 46], [118, 36], [140, 56]].flatMap(([x, y], i) => [
      rect(x, y, 19, 90 - y, i % 2 ? '#171531' : '#232046'), rect(x + 4, y + 6, 4, 4, '#f6c65b'), rect(x + 11, y + 16, 4, 4, '#f6c65b')]));
  }
  return picture;
}
