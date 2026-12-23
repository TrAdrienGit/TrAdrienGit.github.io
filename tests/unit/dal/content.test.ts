import { describe, expect, it } from 'vitest';
import { listProjects, readCv, readProfile } from '@/dal/content';
import { projectSchema } from '@/dal/schema';

const base = {
  name: 'X', repository: 'X', visibility: 'public', linked: true, rank: 'standard', order: 1, from: '2020-01', to: '2020-02',
  languages: ['C'], domains: ['3d'], demo: { kind: 'rebuilt' }, field: { ground: '#000000', ink: '#ffffff' },
};

describe('project format', () => {
  it('accepts a complete sheet', () => expect(projectSchema.safeParse(base).success).toBe(true));

  it.each([
    ['a link to a private repository', { visibility: 'private' }],
    ['a period written backwards', { from: '2021-01' }],
    ['an unknown field', { typo: true }],
    ['an unknown domain', { domains: ['cloud'] }],
    ['an original demo without its address', { demo: { kind: 'original' } }],
    ['a GitHub project without repository', { repository: undefined }],
  ])('refuses %s', (_, change) => expect(projectSchema.safeParse({ ...base, ...change }).success).toBe(false));
});

describe('real content', () => {
  it('is complete for the profile and the CV', () => {
    expect(readProfile().email).toContain('@');
    expect(readCv().experience.length).toBeGreaterThan(0);
  });

  it('is complete for every project', async () => {
    const projects = await listProjects();
    expect(new Set(projects.map((p) => p.name)).size).toBe(projects.length);
  });
});
