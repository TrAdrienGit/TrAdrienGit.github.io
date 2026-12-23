import { describe, expect, it } from 'vitest';
import { data } from '../../../demos/vitrine/data';
import { emailOk, getProjectBySlug, history, jsonLines, parse, projectPath, slugify, toc, view, within } from '../../../demos/vitrine/site';

const db = data('fr');

describe('Vitrine demo', () => {
  it('reads an address like the routes of the application', () => {
    expect(parse('/')).toEqual({ page: 'home' });
    expect(parse('/contact')).toEqual({ page: 'contact' });
    expect(parse('/maia-quillon')).toEqual({ page: 'profile', member: 'maia-quillon' });
    expect(parse('/a/b#c')).toEqual({ page: 'project', member: 'a', project: 'b' });
    expect(parse('/a/b/c')).toEqual({ page: 'notfound' });
  });

  it('builds the address of a project from its title and finds it again', () => {
    expect(slugify('  Marée   basse ')).toBe('marée-basse');
    for (const lang of ['fr', 'en'] as const) {
      const { members, projects } = data(lang);
      for (const project of projects) {
        const owner = members.find((m) => m.id === project.ownerId)!;
        expect(owner.projects).toContain(project.id);
        expect(getProjectBySlug(data(lang), projectPath(owner, project).split('/')[2])?.id).toBe(project.id);
      }
    }
  });

  it('keeps every block type, and lists the titles in the table of contents', () => {
    expect(new Set(db.projects.flatMap((p) => p.blocks.map((b) => b.type)))).toEqual(new Set(['title', 'text', 'image', 'gif', 'video']));
    const [first] = db.projects;
    expect(toc(first).map((e) => e.title)).toEqual(first.blocks.filter((b) => b.type === 'title').map((b) => b.content));
    expect(first.blocks[toc(first)[1].index].type).toBe('title');
  });

  it('gives each page the model its template is bound to', () => {
    expect(view(db, parse('/')).model).toBe(db.members);
    expect(view(db, parse('/teo-varangue'))).toMatchObject({ component: 'ProfileMaster', calls: ["getMemberBySlug('teo-varangue')", "getProjectsByIds(['maree', 'cadran'])"] });
    expect(view(db, parse('/nobody')).model).toBeUndefined();
    // The member part of a project address is not checked, as in the original service.
    expect(view(db, parse('/nobody/trame')).model).toBe(db.projects[1]);
    expect(view(db, parse('/contact')).calls).toEqual([]);
  });

  it('keeps its own history', () => {
    const nav = history();
    expect(nav.canBack).toBe(false);
    expect(nav.push('contact/')).toBe(true);
    expect(nav.path).toBe('/contact');
    expect(nav.push('/contact')).toBe(false);
    expect(nav.back()).toBe(true);
    expect(nav.path).toBe('/');
    expect(nav.back()).toBe(false);
  });

  it('prints the model as valid JSON whose lines know their origin', () => {
    const [project] = db.projects;
    const lines = jsonLines(project);
    expect(JSON.parse(lines.map((l) => l.text).join('\n'))).toEqual(project);
    expect(lines.filter((l) => within(l.path, 'blocks.1')).map((l) => l.text).join('')).toContain(project.blocks[1].content);
    expect(within('blocks.10', 'blocks.1')).toBe(false);
  });

  it('checks an address like an input of type email', () => {
    expect(emailOk('name@example.org')).toBe(true);
    for (const bad of ['name', 'name@', '@example.org', 'a b@example.org']) expect(emailOk(bad)).toBe(false);
  });
});
