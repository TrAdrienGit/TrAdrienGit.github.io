import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { marked } from 'marked';
import sharp from 'sharp';
import { parse } from 'yaml';
import type { ZodType } from 'zod';
import { keepSpaces } from '@/bll/typography';
import type { Cv, Profile } from '@/bo/profile';
import { LANGS, type Media, type Project, type ProjectText } from '@/bo/project';
import { cvSchema, profileSchema, projectSchema, textSchema } from './schema';

const ROOT = resolve(process.cwd());

// The cache keeps files open, and Windows then refuses to rewrite a picture.
sharp.cache(false);

export class ContentError extends Error {}

function check<T>(schema: ZodType<T>, data: unknown, file: string): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || '(file)'}: ${i.message}`);
  throw new ContentError(`${file} is not valid:\n${lines.join('\n')}`);
}

function readYaml(file: string): unknown {
  if (!existsSync(file)) throw new ContentError(`${file} is missing`);
  return parse(readFileSync(file, 'utf8'));
}

function readText(file: string): ProjectText {
  if (!existsSync(file)) throw new ContentError(`${file} is missing: every project is written in both languages`);
  const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const parts = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!parts) throw new ContentError(`${file} must start with a front matter block (tagline, short)`);
  const front = check(textSchema, parse(parts[1]), file);
  if (parts[2].trim().length < 200) throw new ContentError(`${file}: the long description is too short`);
  return { tagline: keepSpaces(front.tagline), short: keepSpaces(front.short), body: keepSpaces(marked.parse(parts[2], { async: false })) };
}

type RawMedia = { file: string; alt: Media['alt']; still?: string };

async function readMedia(raw: RawMedia, slug: string): Promise<Media> {
  for (const name of [raw.file, raw.still]) {
    if (name && !existsSync(join(ROOT, 'public/media', slug, name)))
      throw new ContentError(`public/media/${slug}/${name} is missing (npm run capture -- ${slug})`);
  }
  const { width = 0, height = 0, pageHeight } = await sharp(join(ROOT, 'public/media', slug, raw.file)).metadata();
  const url = (name: string) => `/media/${slug}/${name}`;
  return { file: url(raw.file), alt: raw.alt, width, height: pageHeight ?? height, still: raw.still && url(raw.still) };
}

/** During development a picture may not exist yet: its own capture needs the demo to be served. */
async function readOptionalMedia(raw: RawMedia | undefined, slug: string, lenient: boolean): Promise<Media | undefined> {
  if (!raw) return undefined;
  try {
    return await readMedia(raw, slug);
  } catch (error) {
    if (!lenient) throw error;
    console.warn(`[content] ${(error as Error).message}`);
    return undefined;
  }
}

export async function readProject(slug: string, dir = join(ROOT, 'content/projects'), lenient = false): Promise<Project> {
  const file = join(dir, slug, 'project.yaml');
  const raw = check(projectSchema, readYaml(file), file);
  const [fr, en] = LANGS.map((lang) => readText(join(dir, slug, `${lang}.md`)));
  if (raw.demo.kind === 'rebuilt' && !existsSync(join(ROOT, 'demos', slug, 'main.ts')))
    throw new ContentError(`demos/${slug}/main.ts is missing: every project has a demo`);
  const { syncedCommit: _, cover, scene, media, ...rest } = raw;
  return {
    ...rest,
    slug,
    cover: await readOptionalMedia(cover, slug, lenient),
    scene: await readOptionalMedia(scene, slug, lenient),
    media: (await Promise.all(media.map((m) => readOptionalMedia(m, slug, lenient)))).filter((m) => m !== undefined),
    text: { fr, en },
  };
}

/** A half-written project stops the build, but not the development server. */
async function readOrSkip(slug: string, dir: string): Promise<Project | null> {
  try {
    return await readProject(slug, dir, import.meta.env?.DEV);
  } catch (error) {
    if (!import.meta.env?.DEV) throw error;
    console.warn(`[content] ${slug} skipped: ${(error as Error).message}`);
    return null;
  }
}

let projects: Promise<Project[]> | undefined;

/** Featured projects first, each rank in its own order. */
export function listProjects(): Promise<Project[]> {
  projects ??= (async () => {
    const dir = join(ROOT, 'content/projects');
    const slugs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    const all = (await Promise.all(slugs.map((slug) => readOrSkip(slug, dir)))).filter((p) => p !== null);
    return all.sort((a, b) => Number(b.rank === 'featured') - Number(a.rank === 'featured') || a.order - b.order);
  })();
  return import.meta.env?.DEV ? projects.finally(() => (projects = undefined)) : projects;
}

export function readProfile(file = join(ROOT, 'content/profile.yaml')): Profile {
  return check(profileSchema, readYaml(file), file);
}

export function readCv(file = join(ROOT, 'content/cv.yaml')): Cv {
  return check(cvSchema, readYaml(file), file);
}
