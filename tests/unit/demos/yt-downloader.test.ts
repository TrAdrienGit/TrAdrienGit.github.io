import { describe, expect, it } from 'vitest';
import { EXAMPLES, VIDEOS } from '../../../demos/yt-downloader/data';
import { createJob, formatBytes, formatIds, listQualities, pickQuality, progressText, qualityOptions, selector, step, videoIdFromUrl, watchUrl, type Message } from '../../../demos/yt-downloader/logic';

const [first] = VIDEOS;

function run(job: ReturnType<typeof createJob>) {
  const out: Message[] = [];
  for (let msg = step(job, 0.5); msg; msg = step(job, 0.5)) out.push(msg);
  return out;
}

describe('YT-Downloader demo', () => {
  it('reads the video id and drops the other parameters', () => {
    const id = videoIdFromUrl(EXAMPLES[1]);
    expect(id).toBe(VIDEOS[1].id);
    expect(watchUrl(id!)).toBe(`https://lucarne.example/watch?v=${id}`);
    expect(videoIdFromUrl('lucarne.example/watch?v=short')).toBeNull();
    expect(videoIdFromUrl('other.example/watch?v=mK4tz9QwLpA')).toBeNull();
  });

  it('lists the qualities of the video, best first', () => {
    expect(listQualities(first.streams).slice(0, 3).map((q) => q.id)).toEqual(['2160p', '1440p', '1080p60']);
    expect(qualityOptions('flac', first.streams, 'Best')).toHaveLength(1);
    expect(qualityOptions('mp3', first.streams, 'Best').map((o) => o.id)).toEqual(['best', '320', '192', '128']);
    expect(pickQuality(qualityOptions('mp3', first.streams, 'Best'), '1080p')).toBe('best');
  });

  it('orders the codecs for the container', () => {
    const codecs = (c: 'mp4' | 'webm' | 'mkv') => formatIds(first.streams, '1080p', c).map((id) => first.streams.find((s) => s.id === id)!.codec);
    expect(codecs('mp4')).toEqual(['avc1', 'vp09', 'av01']);
    expect(codecs('webm')).toEqual(['vp09', 'av01']);
    expect(codecs('mkv')).toEqual(['av01', 'vp09', 'avc1']);
  });

  it('builds a selector with fallbacks, and ignores the bitrate of lossless audio', () => {
    expect(selector('mp4', '1080p', first.streams)[1]).toMatch(/^\(\d+\/\d+\/\d+\)\+ba\/bv\*\[height<=1080\]\+ba\/bv\*\+ba\/b$/);
    expect(selector('mp4', 'best', first.streams)[1]).toBe('bv*+ba/b');
    expect(selector('mp3', '192', first.streams)).toContain('192K');
    expect(selector('wav', '192', first.streams).at(-1)).toBe('0');
  });

  it('goes through preparation, video, audio, conversion and end', () => {
    const messages = run(createJob([100, 50], 'file.mp4', 50, true));
    const stages = messages.map((m) => (m.type === 'progress' ? (m.stage === 'download' ? `part${m.part}` : m.stage) : m.type));
    expect([...new Set(stages)]).toEqual(['prepare', 'part1', 'part2', 'convert', 'done']);
  });

  it('can fail part of the way', () => {
    expect(run(createJob([100], 'file.mp3', 25, false, 0.4)).at(-1)).toMatchObject({ type: 'error' });
  });

  it('writes sizes and progress as the extension does', () => {
    expect(formatBytes(1536)).toBe('1.5 Ko');
    expect(progressText({ type: 'progress', stage: 'download', part: 2, percent: 41.6, speed: 2_097_152, eta: 65 })).toBe('Téléchargement (audio) · 42 % · 2.0 Mo/s · reste 1:05');
  });
});
