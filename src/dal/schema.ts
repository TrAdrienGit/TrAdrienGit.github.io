import { z } from 'zod';
import { DOMAINS } from '@/bo/project';

const localized = z.object({ fr: z.string().min(1), en: z.string().min(1) }).strict();
const localizedList = z.object({ fr: z.array(z.string()), en: z.array(z.string()) }).strict();
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM');
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'expected #rrggbb');

const media = z.object({ file: z.string(), alt: localized, still: z.string().optional() }).strict();

export const projectSchema = z
  .object({
    name: z.string().min(1),
    origin: z.enum(['github', 'internship']).default('github'),
    repository: z.string().optional(),
    visibility: z.enum(['public', 'private']),
    linked: z.boolean(),
    rank: z.enum(['featured', 'standard']),
    order: z.number().int().positive(),
    from: yearMonth,
    to: yearMonth,
    languages: z.array(z.string()).min(1),
    frameworks: z.array(z.string()).default([]),
    domains: z.array(z.enum(DOMAINS)).min(1),
    demo: z.object({ kind: z.enum(['original', 'rebuilt']), path: z.string().startsWith('/originals/').optional() }).strict(),
    field: z.object({ ground: color, ink: color }).strict(),
    fanProject: z.boolean().default(false),
    cover: media.optional(),
    /** Large picture without interface, for a full-width scene of the home page. */
    scene: media.optional(),
    media: z.array(media).default([]),
    /** Last commit of the repository this page was written from, read by tools/sync-github.mjs. */
    syncedCommit: z.string().optional(),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.origin === 'github' && !p.repository) ctx.addIssue({ code: 'custom', message: 'a GitHub project needs "repository"' });
    if (p.linked && p.visibility === 'private') ctx.addIssue({ code: 'custom', message: 'a private repository cannot be linked' });
    if (p.demo.kind === 'original' && !p.demo.path) ctx.addIssue({ code: 'custom', message: 'an original demo needs "demo.path"' });
    if (p.from > p.to) ctx.addIssue({ code: 'custom', message: '"from" is after "to"' });
  });

export const textSchema = z.object({ tagline: z.string().min(1).max(110), short: z.string().min(40).max(420) }).strict();

export const profileSchema = z
  .object({
    name: z.string(),
    role: localized,
    pitch: localized,
    availability: localized,
    places: localized,
    email: z.email(),
    phone: z.object({ display: z.string(), href: z.string().regex(/^\+\d{8,15}$/) }).strict(),
    linkedin: z.url().optional(),
    github: z.url(),
  })
  .strict();

const cvEntry = z
  .object({ title: localized, place: z.union([z.string(), localized]), city: z.string().optional(), period: localized, details: localizedList })
  .strict();

export const cvSchema = z
  .object({
    title: localized,
    summary: localized,
    experience: z.array(cvEntry).min(1),
    projects: z.array(z.object({ name: z.string(), slug: z.string(), line: localized }).strict()).default([]),
    education: z.array(cvEntry).min(1),
    skills: z.array(z.object({ name: localized, items: z.array(z.union([z.string(), localized])).min(1) }).strict()).min(1),
    languages: z.array(localized),
    interests: z.array(localized),
  })
  .strict();
