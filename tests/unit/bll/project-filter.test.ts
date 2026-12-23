import { describe, expect, it } from 'vitest';
import type { Project } from '@/bo/project';
import { countFor, facetValues, matches, NO_CRITERIA, readCriteria, slugify, toIndexEntry, writeCriteria } from '@/bll/project-filter';

function project(over: Partial<Project>): Project {
  const text = { tagline: '', short: '', body: '' };
  return {
    slug: 'x', name: 'X', origin: 'github', visibility: 'public', linked: true, rank: 'standard', order: 1,
    from: '2020-01', to: '2020-01', languages: [], frameworks: [], domains: [], demo: { kind: 'rebuilt' },
    field: { ground: '#000000', ink: '#ffffff' }, fanProject: false, media: [], text: { fr: text, en: text }, ...over,
  };
}

const projects = [
  project({ slug: 'api', name: 'API', languages: ['Java', 'SQL'], frameworks: ['Spring Boot'], domains: ['back-end'],
    text: { fr: { tagline: 'Échanges atomiques', short: '', body: '' }, en: { tagline: 'Atomic trades', short: '', body: '' } } }),
  project({ slug: 'cloth', name: 'Tissu', languages: ['C++'], frameworks: ['OpenGL'], domains: ['3d'] }),
  project({ slug: 'mod', name: 'Mod', languages: ['Java'], frameworks: ['Fabric'], domains: ['game', '3d'] }),
];
const entries = projects.map((p) => toIndexEntry(p, 'fr', { game: 'Jeu' }));
const found = (criteria: Partial<typeof NO_CRITERIA>) =>
  entries.filter((e) => matches(e, { ...NO_CRITERIA, ...criteria })).map((e) => e.slug);

describe('project filter', () => {
  it('keeps symbols that tell languages apart', () => {
    expect([slugify('C++'), slugify('C#'), slugify('C'), slugify('Spring Boot')]).toEqual(['cpp', 'csharp', 'c', 'spring-boot']);
  });

  it('filters by one facet, then by several', () => {
    expect(found({ language: 'java' })).toEqual(['api', 'mod']);
    expect(found({ language: 'java', domain: '3d' })).toEqual(['mod']);
    expect(found({ language: 'php' })).toEqual([]);
  });

  it('searches every word, whatever the accents and the case', () => {
    expect(found({ query: 'ECHANGES java' })).toEqual(['api']);
    expect(found({ query: 'jeu' })).toEqual(['mod']);
    expect(found({ query: 'java rust' })).toEqual([]);
    expect(found({ query: '   ' })).toHaveLength(3);
  });

  it('counts what a choice would give', () => {
    expect(countFor(entries, { ...NO_CRITERIA, domain: '3d' }, 'language', 'java')).toBe(1);
  });

  it('round-trips through the address in each language', () => {
    const criteria = { query: 'temps réel', language: 'cpp', framework: null, domain: '3d' };
    expect(writeCriteria(criteria, 'fr')).toContain('langage=cpp');
    expect(readCriteria(writeCriteria(criteria, 'fr'), 'fr')).toEqual(criteria);
    expect(readCriteria(writeCriteria(criteria, 'en'), 'en')).toEqual(criteria);
    expect(writeCriteria(NO_CRITERIA, 'fr')).toBe('');
  });

  it('accepts a language typed by hand in the address', () => {
    expect(readCriteria('?langage=C%2B%2B', 'fr').language).toBe('cpp');
  });

  it('lists facet values by use, then by name', () => {
    expect(facetValues(projects, 'language').map((v) => [v.label, v.count])).toEqual([['Java', 2], ['C++', 1], ['SQL', 1]]);
  });
});
