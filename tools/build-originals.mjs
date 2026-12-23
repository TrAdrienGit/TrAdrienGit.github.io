// Compiles the original applications shown as demos: npm run originals [-- <slug>]. See originals/README.md.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const manifest = JSON.parse(readFileSync('originals/originals.json', 'utf8'));
const only = process.argv.slice(2);
const windows = process.platform === 'win32';
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit', shell: windows && /^np[mx]$/.test(command) });

for (const [slug, app] of Object.entries(manifest)) {
  if (only.length && !only.includes(slug)) continue;
  if (!/^[0-9a-f]{40}$/.test(app.commit)) throw new Error(`${slug}: "commit" must be a full commit id`);
  const work = resolve('.cache/originals', slug);
  if (!existsSync(join(work, '.git'))) {
    mkdirSync(work, { recursive: true });
    run('git', ['init', '-q'], work);
  }
  run('git', ['fetch', '-q', '--depth', '1', `https://github.com/${app.repository}.git`, app.commit], work);
  run('git', ['checkout', '-q', '--force', 'FETCH_HEAD'], work);
  // Install scripts are not needed to compile, and are not trusted.
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], work);
  run(app.build[0], app.build.slice(1), work);

  const out = resolve('public/originals', slug);
  rmSync(out, { recursive: true, force: true });
  cpSync(join(work, app.output), out, { recursive: true });
  const overlay = resolve('originals', slug, 'overlay');
  if (existsSync(overlay)) cpSync(overlay, out, { recursive: true });
  for (const { file, from, to } of app.replace ?? []) {
    const path = join(out, file);
    const text = readFileSync(path, 'utf8');
    if (!text.includes(from)) throw new Error(`${slug}: "${from}" not found in ${file}`);
    writeFileSync(path, text.replace(from, to));
  }
  console.log(`${slug} -> public/originals/${slug}/`);
}
