// Compares the GitHub repositories with the project pages: npm run sync. Reads only, through the GitHub CLI (gh).
// Lists the repositories without a page and the pages older than their repository.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

const OWNER = 'TrAdrienGit';
// Empty, or replaced by another repository, or this website.
const IGNORED = new Set(['Documents-Stages', 'Boss-Run', 'Arias_bot-ancien', 'TrAdrienGit.github.io']);
const gh = (...args) => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 26 }));

const pages = new Map(
  readdirSync('content/projects')
    .map((slug) => ({ slug, ...parse(readFileSync(`content/projects/${slug}/project.yaml`, 'utf8')) }))
    .filter((p) => p.repository)
    .map((p) => [p.repository.toLowerCase(), p]),
);
const repositories = gh('repo', 'list', OWNER, '--limit', '200', '--json', 'name,visibility,isEmpty,isFork,defaultBranchRef');

let todo = 0;
const report = (line) => (todo++, console.log(line));
for (const repo of repositories) {
  if (repo.isEmpty || repo.isFork || IGNORED.has(repo.name)) continue;
  const page = pages.get(`${OWNER}/${repo.name}`.toLowerCase());
  if (!page) {
    report(`NEW        ${repo.name} (${repo.visibility.toLowerCase()}): no page yet`);
    continue;
  }
  pages.delete(`${OWNER}/${repo.name}`.toLowerCase());
  if (page.visibility !== repo.visibility.toLowerCase()) report(`VISIBILITY ${page.slug}: page says ${page.visibility}, repository is ${repo.visibility.toLowerCase()}`);
  if (!page.syncedCommit || !repo.defaultBranchRef?.name) continue;
  const { sha } = gh('api', `repos/${OWNER}/${repo.name}/commits/${encodeURIComponent(repo.defaultBranchRef.name)}`);
  if (sha !== page.syncedCommit) report(`CHANGED    ${page.slug}: https://github.com/${OWNER}/${repo.name}/compare/${page.syncedCommit.slice(0, 10)}...${sha.slice(0, 10)}`);
}
for (const page of pages.values()) report(`MISSING    ${page.slug}: repository ${page.repository} not found`);
console.log(todo ? `${todo} point(s) to look at.` : 'Every page is up to date.');
