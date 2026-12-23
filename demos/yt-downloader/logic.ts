// The rules of YT-Downloader (common.js of the extension, quality and codec choice of the Python host) and a simulated job.

export const VIDEO_FORMATS = ['mp4', 'webm', 'mkv'] as const;
export const AUDIO_FORMATS = ['mp3', 'm4a', 'opus', 'flac', 'wav'] as const;
export type Format = (typeof VIDEO_FORMATS)[number] | (typeof AUDIO_FORMATS)[number];
export type VideoFormat = (typeof VIDEO_FORMATS)[number];
const LOSSLESS: Format[] = ['flac', 'wav'];
export const HOST_NAME = 'lucarne.example';

export interface Stream {
  id: string;
  height: number;
  fps: number;
  codec: 'avc1' | 'vp09' | 'av01';
  /** Size of the video stream, in bytes. */
  size: number;
}

export interface Option {
  id: string;
  label: string;
}

export const isAudio = (format: Format) => (AUDIO_FORMATS as readonly string[]).includes(format);

/** Video id of a watch page, or null. */
export function videoIdFromUrl(href: string) {
  try {
    const url = new URL(/^https?:/i.test(href) ? href : `https://${href}`);
    if (url.hostname.replace(/^www\./, '') !== HOST_NAME || url.pathname !== '/watch') return null;
    const id = url.searchParams.get('v');
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Drops playlist, timestamp and tracking parameters. */
export const watchUrl = (id: string) => `https://${HOST_NAME}/watch?v=${id}`;

export const qualityId = (height: number, fps: number) => (fps > 30 ? `${height}p${fps}` : `${height}p`);

/** Distinct video qualities, best first. */
export function listQualities(streams: Stream[]) {
  const seen = new Map<string, Stream>();
  for (const s of [...streams].sort((a, b) => b.height - a.height || b.fps - a.fps)) seen.set(qualityId(s.height, s.fps), s);
  return [...seen].map(([id, s]) => ({ id, label: `${s.height}p${s.fps > 30 ? ` ${s.fps} fps` : ''}` }));
}

export function qualityOptions(format: Format, streams: Stream[], best: string): Option[] {
  const top = { id: 'best', label: best };
  if (!isAudio(format)) return [top, ...listQualities(streams)];
  return LOSSLESS.includes(format) ? [top] : [top, ...['320', '192', '128'].map((id) => ({ id, label: `${id} kb/s` }))];
}

export const pickQuality = (options: Option[], wanted: string) => (options.some((o) => o.id === wanted) ? wanted : options[0].id);

// Lower is better; a missing codec is not allowed in that container.
const CODEC_RANK: Record<VideoFormat, Partial<Record<Stream['codec'], number>>> = {
  mp4: { avc1: 0, vp09: 1, av01: 2 },
  webm: { vp09: 0, av01: 1 },
  mkv: { av01: 0, vp09: 1, avc1: 2 },
};

export function formatIds(streams: Stream[], quality: string, container: VideoFormat) {
  const ranks = CODEC_RANK[container];
  return streams
    .filter((s) => qualityId(s.height, s.fps) === quality && ranks[s.codec] !== undefined)
    .sort((a, b) => ranks[a.codec]! - ranks[b.codec]!)
    .map((s) => s.id);
}

/** The part of the yt-dlp command line that depends on the choice. */
export function selector(format: Format, quality: string, streams: Stream[]) {
  if (isAudio(format)) {
    const rate = !LOSSLESS.includes(format) && ['320', '192', '128'].includes(quality) ? `${quality}K` : '0';
    return ['-f', 'ba/b', '-x', '--audio-format', format, '--audio-quality', rate];
  }
  const chain: string[] = [];
  const height = /^(\d{3,4})p/.exec(quality)?.[1];
  if (height) {
    const ids = formatIds(streams, quality, format as VideoFormat);
    if (ids.length) chain.push(`(${ids.join('/')})+ba`);
    chain.push(`bv*[height<=${height}]+ba`);
  }
  chain.push('bv*+ba', 'b');
  return ['-f', chain.join('/'), '-S', `aext:${format === 'mp4' ? 'm4a' : 'webm'}`, '--merge-output-format', format, '--remux-video', format];
}

export function formatBytes(n: number) {
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function formatEta(seconds: number) {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export type Message =
  | { type: 'progress'; stage: 'prepare' }
  | { type: 'progress'; stage: 'convert' }
  | { type: 'progress'; stage: 'download'; part: number; percent: number; speed: number; eta: number }
  | { type: 'done'; path: string }
  | { type: 'error'; message: string }
  | { type: 'cancelled' };

export function progressText(msg: Extract<Message, { type: 'progress' }>) {
  if (msg.stage === 'prepare') return 'Préparation…';
  if (msg.stage === 'convert') return 'Conversion…';
  const label = msg.part > 1 ? 'Téléchargement (audio)' : 'Téléchargement';
  return `${label} · ${msg.percent.toFixed(0)} % · ${formatBytes(msg.speed)}/s · reste ${formatEta(msg.eta)}`;
}

export const fileName = (title: string, id: string, format: Format) => `${title.replace(/[\\/:*?"<>|]/g, '_')} [${id}].${format}`;

export interface Job {
  /** Sizes of the streams to fetch: video then audio, or audio only. */
  parts: number[];
  speed: number;
  path: string;
  prepare: number;
  /** Fails once when the first part reaches this share. */
  failAt: number | null;
  part: number;
  got: number;
  convert: number;
  over: boolean;
}

export function createJob(parts: number[], path: string, speed: number, prepare: boolean, failAt: number | null = null): Job {
  return { parts, path, speed, prepare: prepare ? 0.9 : 0, failAt, part: 0, got: 0, convert: 1.6, over: false };
}

/** Advances a job and returns the message the host would send now. */
export function step(job: Job, seconds: number): Message | null {
  if (job.over) return null;
  if (job.prepare > 0) {
    job.prepare -= seconds;
    return { type: 'progress', stage: 'prepare' };
  }
  if (job.part < job.parts.length) {
    const size = job.parts[job.part];
    job.got = Math.min(size, job.got + job.speed * seconds);
    if (job.failAt !== null && job.got >= size * job.failAt) {
      job.over = true;
      return { type: 'error', message: 'unable to download video data: HTTP Error 403: Forbidden' };
    }
    const message: Message = { type: 'progress', stage: 'download', part: job.part + 1, percent: (100 * job.got) / size, speed: job.speed, eta: (size - job.got) / job.speed };
    if (job.got >= size) {
      job.part++;
      job.got = 0;
    }
    return message;
  }
  if (job.convert > 0) {
    job.convert -= seconds;
    return { type: 'progress', stage: 'convert' };
  }
  job.over = true;
  return { type: 'done', path: job.path };
}
