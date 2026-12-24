import { describe, expect, it } from 'vitest';
import { createSwitch, explain, inProgress, readState } from '../../../tools/online.mjs';

const CLOSED = '<meta name="site" content="closed">';
const site = { url: 'https://site.example/', repository: 'someone/site', pause: 1, patience: 200 };

/** GitHub and the web, reduced to what the switch asks of them. Each look at the runs moves the current one forward. */
function world({ closed = false, conclusion = 'success', runs = [] as { databaseId: number; status: string; conclusion: string; displayTitle: string; url: string }[] } = {}) {
  const asked: string[] = [];
  return {
    asked,
    get: async () => ({ status: 200, html: closed ? CLOSED : '<h1>Site</h1>' }),
    gh: async (args: string[]) => {
      if (args[0] === 'workflow') {
        const target = args.at(-1)!.replace('site=', '');
        asked.push(target);
        runs.unshift({ databaseId: 100 + runs.length, status: 'queued', conclusion: '', displayTitle: target, url: 'https://run.example/' });
        return '';
      }
      const answer = JSON.stringify(runs);
      const [current] = runs;
      if (current?.status === 'in_progress') {
        Object.assign(current, { status: 'completed', conclusion });
        if (conclusion === 'success') closed = current.displayTitle === 'closed';
      } else if (current?.status === 'queued') current.status = 'in_progress';
      return answer;
    },
  };
}

describe('what visitors see', () => {
  it('tells an open site, a closed one and no site at all', () => {
    expect(readState(200, '<h1>Site</h1>')).toBe('open');
    expect(readState(200, CLOSED)).toBe('closed');
    // Every address but the first one answers 404 when the site is closed.
    expect(readState(404, CLOSED)).toBe('closed');
    expect(readState(404, 'There is no site here')).toBe('absent');
  });
  it('recognises the real waiting page, and never the site itself', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readState(200, readFileSync('closed/index.html', 'utf8'))).toBe('closed');
    expect(readFileSync('src/presentation/layouts/Page.astro', 'utf8')).not.toContain('name="site"');
  });
});

describe('the switch', () => {
  it('closes, then opens, and answers once visitors see it', async () => {
    const w = world();
    const online = createSwitch({ ...site, ...w });
    expect(await online.set('closed')).toMatchObject({ state: 'closed', going: null });
    expect(await online.status()).toMatchObject({ state: 'closed', going: null });
    expect(await online.set('open')).toMatchObject({ state: 'open' });
    expect(w.asked).toEqual(['closed', 'open']);
  });
  it('follows a change already being made instead of asking twice', async () => {
    const w = world({ runs: [{ databaseId: 1, status: 'in_progress', conclusion: '', displayTitle: 'closed', url: '' }] });
    await createSwitch({ ...site, ...w }).set('closed');
    expect(w.asked).toEqual([]);
  });
  it('says which change is being made', async () => {
    const w = world({ runs: [{ databaseId: 1, status: 'queued', conclusion: '', displayTitle: 'open', url: '' }] });
    expect(await createSwitch({ ...site, ...w }).status()).toMatchObject({ going: 'open' });
    expect(inProgress([])).toBeUndefined();
  });
  it('reports a run that failed, with its address', async () => {
    const online = createSwitch({ ...site, ...world({ conclusion: 'failure' }) });
    await expect(online.set('closed')).rejects.toMatchObject({ message: 'failed', link: 'https://run.example/' });
  });
  it('gives up when visitors never see the change', async () => {
    const w = world();
    const online = createSwitch({ ...site, ...w, get: async () => ({ status: 200, html: '' }) });
    await expect(online.set('closed')).rejects.toMatchObject({ message: 'too-long' });
  });
});

it("explains why GitHub's tool failed", () => {
  expect(explain({ code: 'ENOENT' })).toBe('gh-missing');
  expect(explain({ code: 4, stderr: 'To get started with GitHub CLI, please run:  gh auth login' })).toBe('gh-signed-out');
  expect(explain({ code: 1, stderr: 'error connecting to api.github.com' })).toBe('no-network');
  expect(explain({ code: 1, stderr: 'could not find any workflows named switch.yml' })).toBe('refused');
});
