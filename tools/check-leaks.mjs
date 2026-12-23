// Stops the build when something private is about to be published: npm run leaks (dist), or with other folders as arguments.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Names that must never appear, kept as fingerprints: writing them here would publish them.
const NAMES = new Set(['9aa2cd0ee3d6ed16', 'e7ddef299291b3f9']);
const PATTERNS = [
  ['private network address', /(?<![\w.])(?:100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|192\.168|10\.\d{1,3})\.\d{1,3}\.\d{1,3}\b(?!\.\w)/],
  ['personal folder', /[a-z]:[\\/]+users[\\/]+\w+/i],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['Discord token', /\b[MNO][\w-]{23,27}\.[\w-]{6}\.[\w-]{27,}/],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['database host', /\b[\w-]+\.[\w-]+\.rds\.amazonaws\.com\b/],
];
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}(?:\.[a-z]{2,})?/gi;
// Made-up addresses, and the one of the CV.
const OWN = /^email: (.+)$/m.exec(readFileSync('content/profile.yaml', 'utf8'))[1].trim().toLowerCase();
const isAllowed = (email) => email.toLowerCase() === OWN || /@(?:ex[ae]mples?\.[a-z]+|anthropic\.com)$/i.test(email);
const BINARY = /\.(?:webp|png|jpe?g|gif|ico|woff2?|pdf|wasm|glb|bin)$/i;

const fingerprint = (word) => createHash('sha256').update(word).digest('hex').slice(0, 16);
const walk = (path) => (statSync(path).isDirectory() ? readdirSync(path).flatMap((name) => walk(join(path, name))) : [path]);

const tracked = () => execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const files = [...process.argv.slice(2).flatMap(walk), ...tracked()].filter((file) => !BINARY.test(file) && !file.endsWith('package-lock.json'));

const found = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // Deleted but still in the index.
  }
  for (const [label, pattern] of PATTERNS) if (pattern.test(text)) found.push(`${file}: ${label}`);
  for (const [email] of text.matchAll(EMAIL)) if (!isAllowed(email)) found.push(`${file}: e-mail address`);
  const words = new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  for (const word of words) if (NAMES.has(fingerprint(word))) found.push(`${file}: private name`);
}

if (found.length) {
  // The value itself is never printed: this output ends up in public build logs.
  console.error(`Not publishable:\n${[...new Set(found)].map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`No leak in ${files.length} files.`);
