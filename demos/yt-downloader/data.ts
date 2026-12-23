// Invented videos and channels, with the streams each one offers.
import { random } from '../_kit/random';
import type { Stream } from './logic';

export interface Video {
  id: string;
  title: string;
  channel: string;
  seconds: number;
  scene: 'hills' | 'sea' | 'orbit' | 'city';
  streams: Stream[];
  /** The first download fails. */
  flaky?: boolean;
}

function streams(seed: number, seconds: number, ladder: [number, number][]) {
  const r = random(seed);
  let id = 130;
  return ladder.flatMap(([height, fps]) =>
    (height > 1080 ? (['vp09', 'av01'] as const) : (['avc1', 'vp09', 'av01'] as const)).map((codec) => ({
      id: String((id += r.int(1, 4))), height, fps, codec,
      size: Math.round(seconds * height * height * (fps > 30 ? 0.5 : 0.32) * (codec === 'avc1' ? 1.25 : 1)),
    })));
}

const video = (id: string, title: string, channel: string, seconds: number, scene: Video['scene'], ladder: [number, number][], flaky = false): Video =>
  ({ id, title, channel, seconds, scene, flaky, streams: streams(id.charCodeAt(0) + seconds, seconds, ladder) });

export const VIDEOS: Video[] = [
  video('mK4tz9QwLpA', 'Lever de brume sur la vallée', 'Atelier Nox', 214, 'hills', [[2160, 30], [1440, 30], [1080, 60], [1080, 30], [720, 60], [480, 30], [360, 30]]),
  video('R7vbe2XnJ0s', 'Marée montante, une heure de vagues', 'Phare Ouest', 847, 'sea', [[1080, 30], [720, 30], [480, 30], [360, 30]]),
  video('c9_HdY3uGfE', 'Construire un planétaire en carton', 'Les mains libres', 532, 'orbit', [[1080, 60], [720, 60], [720, 30], [480, 30]]),
  video('Zp1-aW6oTkq', 'La ville vue du toit, en accéléré', 'Pixel Orage', 96, 'city', [[720, 30], [480, 30], [360, 30]], true),
];

/** What a visitor may paste, with the extra parameters that real addresses carry. */
export const EXAMPLES = VIDEOS.map((v, i) => `lucarne.example/watch?v=${v.id}${i === 1 ? '&list=PL42&t=95s' : ''}`);
