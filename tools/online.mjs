// Opens or closes the site online: npm run online -- status | open | closed. Answers with one line of JSON.
// What visitors see is the only state: nothing is remembered here. GitHub does the work, in .github/workflows/switch.yml.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PATIENCE = 15 * 60_000;

/** An error the window knows how to explain. */
export class Trouble extends Error {
  constructor(code, link) {
    super(code);
    this.link = link;
  }
}

/** @returns {'open' | 'closed' | 'absent'} */
export function readState(status, html) {
  if (/<meta name="site" content="closed">/.test(html)) return 'closed';
  return status === 200 ? 'open' : 'absent';
}

/** The change being made, if there is one. Runs come newest first. */
export const inProgress = (runs) => (runs[0] && runs[0].status !== 'completed' ? runs[0] : undefined);

/** The run that a request has just created. */
export const created = (runs, known) => runs.find(({ databaseId }) => !known.has(databaseId));

/** Why GitHub's tool failed, from what it printed. */
export function explain(error) {
  if (error.code === 'ENOENT') return 'gh-missing';
  const text = `${error.stderr ?? ''}`;
  if (/gh auth login|authentication|HTTP 401|HTTP 403/i.test(text)) return 'gh-signed-out';
  if (/dial tcp|no such host|error connecting|timeout/i.test(text)) return 'no-network';
  return 'refused';
}

/** @param {{ url: string, repository: string, patience?: number, pause?: number, gh?: Function, get?: Function }} options */
export function createSwitch({ url, repository, patience = PATIENCE, pause = 3000, gh = callGitHub, get = visit }) {
  const live = async () => {
    const { status, html } = await get(`${url}?v=${Date.now()}`);
    return readState(status, html);
  };
  const list = async () => JSON.parse(await gh(['run', 'list', '-R', repository, '--workflow', 'switch.yml', '--limit', '10', '--json', 'databaseId,status,conclusion,displayTitle,url']));

  async function until(check) {
    const end = Date.now() + patience;
    for (;;) {
      const found = await check();
      if (found) return found;
      if (Date.now() > end) throw new Trouble('too-long', `https://github.com/${repository}/actions`);
      await wait(pause);
    }
  }

  return {
    async status() {
      const [state, runs] = await Promise.all([live(), list()]);
      return { state, going: inProgress(runs)?.displayTitle ?? null, url };
    },
    /** Asks for the change, unless it is already being made, then waits until visitors see it. */
    async set(target) {
      const before = await list();
      let current = inProgress(before);
      if (current?.displayTitle !== target) {
        const known = new Set(before.map(({ databaseId }) => databaseId));
        await gh(['workflow', 'run', 'switch.yml', '-R', repository, '-f', `site=${target}`]);
        current = await until(async () => created(await list(), known));
      }
      const done = await until(async () => (await list()).find((r) => r.databaseId === current.databaseId && r.status === 'completed'));
      if (done.conclusion !== 'success') throw new Trouble('failed', done.url);
      await until(async () => (await live()) === target);
      return { state: target, going: null, url };
    },
  };
}

async function callGitHub(args) {
  try {
    return (await run('gh', args, { windowsHide: true })).stdout;
  } catch (error) {
    throw new Trouble(explain(error));
  }
}

async function visit(address) {
  try {
    const response = await fetch(address, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
    return { status: response.status, html: await response.text() };
  } catch {
    throw new Trouble('no-network');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { homepage, repository } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const site = createSwitch({ url: homepage, repository });
  const [command = 'status'] = process.argv.slice(2);
  try {
    if (!['status', 'open', 'closed'].includes(command)) throw new Trouble('unknown-command');
    console.log(JSON.stringify(command === 'status' ? await site.status() : await site.set(command)));
  } catch (error) {
    if (!(error instanceof Trouble)) throw error;
    console.log(JSON.stringify({ error: error.message, link: error.link ?? null }));
    process.exitCode = 1;
  }
}
