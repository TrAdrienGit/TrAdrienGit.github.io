import type { Project, Lang } from '@/bo/project';
import type { ProjectIndexEntry } from '@/dto/project-index';

export interface Criteria {
  query: string;
  language: string | null;
  framework: string | null;
  domain: string | null;
}

export type Facet = 'language' | 'framework' | 'domain';
export const FACETS: readonly Facet[] = ['domain', 'language', 'framework'];

const FIELD = { language: 'languages', framework: 'frameworks', domain: 'domains' } as const;

/** Address parameters, per language of the site, so that a filtered list can be shared. */
export const PARAMS: Record<Lang, Record<Facet | 'query', string>> = {
  fr: { query: 'q', language: 'langage', framework: 'framework', domain: 'domaine' },
  en: { query: 'q', language: 'language', framework: 'framework', domain: 'domain' },
};

export const NO_CRITERIA: Criteria = { query: '', language: null, framework: null, domain: null };

/** "C++" -> "cpp", "Spring Boot" -> "spring-boot": readable in an address, never empty. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\+\+/g, 'pp')
    .replace(/#/g, 'sharp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function toIndexEntry(project: Project, lang: Lang, domainLabels: Record<string, string>): ProjectIndexEntry {
  const text = project.text[lang];
  const words = [
    project.name,
    text.tagline,
    text.short,
    ...project.languages,
    ...project.frameworks,
    ...project.domains.map((d) => domainLabels[d] ?? d),
  ];
  return {
    slug: project.slug,
    search: fold(words.join(' ')),
    languages: project.languages.map(slugify),
    frameworks: project.frameworks.map(slugify),
    domains: project.domains.map(slugify),
  };
}

export function matches(entry: ProjectIndexEntry, criteria: Criteria): boolean {
  for (const facet of FACETS) {
    const wanted = criteria[facet];
    if (wanted && !entry[FIELD[facet]].includes(wanted)) return false;
  }
  return fold(criteria.query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => entry.search.includes(word));
}

/** Results a choice would give, with the other criteria kept as they are. */
export function countFor(entries: ProjectIndexEntry[], criteria: Criteria, facet: Facet, value: string): number {
  return entries.filter((e) => matches(e, { ...criteria, [facet]: value })).length;
}

export function readCriteria(search: string, lang: Lang): Criteria {
  const params = new URLSearchParams(search);
  const names = PARAMS[lang];
  const facet = (f: Facet) => (params.get(names[f]) ? slugify(params.get(names[f])!) || null : null);
  return {
    query: (params.get(names.query) ?? '').slice(0, 80),
    language: facet('language'),
    framework: facet('framework'),
    domain: facet('domain'),
  };
}

export function writeCriteria(criteria: Criteria, lang: Lang): string {
  const names = PARAMS[lang];
  const params = new URLSearchParams();
  for (const facet of FACETS) if (criteria[facet]) params.set(names[facet], criteria[facet]!);
  if (criteria.query.trim()) params.set(names.query, criteria.query.trim());
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Values of a facet over all projects, most used first, then by name. */
export function facetValues(projects: Project[], facet: Facet): { label: string; value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const project of projects)
    for (const label of new Set<string>(project[FIELD[facet]])) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts]
    .map(([label, count]) => ({ label, value: slugify(label), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
