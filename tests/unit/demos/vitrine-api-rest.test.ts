import { describe, expect, it } from 'vitest';
import { handle, ROUTES, validate, type Body } from '../../../demos/vitrine-api-rest/api';
import { ids, preset, PRESETS, seed } from '../../../demos/vitrine-api-rest/data';

const route = (id: string) => ROUTES.find((r) => r.id === id)!;
const NOW = '2026-06-18T14:00:00.000Z';

function server() {
  const db = seed('fr');
  const newId = ids(99);
  const call = (name: string, id = '', body?: Body) => handle(db, { route: route(name), id, body }, NOW, newId);
  return { db, call };
}

describe('Vitrine API demo', () => {
  it('declares the eleven routes of app.js', () => {
    expect(ROUTES).toHaveLength(11);
  });

  // The expected messages were produced by the two schemas of the repository with Mongoose 9.7.1.
  it('words the refusals of a new document as Mongoose does', () => {
    expect(validate('member', {}).error).toBe('Member validation failed: id: Path `id` is required., firstName: Path `firstName` is required., lastName: Path `lastName` is required., slug: Path `slug` is required., job: Path `job` is required., contact: Path `contact` is required.');
    expect(validate('member', { id: '9', firstName: '', lastName: 'B', slug: 's', job: 'j', contact: { phone_number: '1' }, supplementary_link: [{ text: 'x' }] }).error)
      .toBe('Member validation failed: contact.mail: Path `mail` is required., supplementary_link.0.link: Path `link` is required., firstName: Path `firstName` is required.');
    expect(validate('project', { id: '9', title: 'T', description: 'd', cover: 'c', ownerId: '1', blocks: [{ type: 'audio', content: 'x' }, { type: 'text', content: '' }] }).error)
      .toBe('Project validation failed: blocks.0.type: `audio` is not a valid enum value for path `type`., blocks.1.content: Path `content` is required.');
  });

  it('words the refusals of an update as Mongoose does', () => {
    expect(validate('member', { firstName: 'A', lastName: 'B', slug: 's', job: '', contact: {} }, true).error)
      .toBe('Validation failed: job: Path `job` is required., contact.mail: Path `mail` is required.');
    expect(validate('member', { firstName: '', lastName: '', slug: ' ', job: '', contact: { mail: ' ' } }, true).error)
      .toBe('Validation failed: job: Path `job` is required., slug: Path `slug` is required., lastName: Path `lastName` is required., firstName: Path `firstName` is required., contact.mail: Path `mail` is required.');
  });

  it('applies defaults and trimming on creation', () => {
    const { value } = validate('member', { id: '9', firstName: ' A ', lastName: 'B', slug: 's', job: 'j', contact: { mail: 'a@example.org' } });
    expect(value).toMatchObject({ firstName: 'A', avatar: '', skills: [], supplementary_link: [], contact: { phone_number: '', github: '' } });
  });

  it('creates, then refuses the same id with the error of the unique index', () => {
    const { db, call } = server();
    const body = preset('fr', 'create', 'member', 'full')!;
    const created = call('member-create', '', body);
    expect(created.status).toBe(201);
    expect(created.change?.type).toBe('insert');
    expect(db.member).toHaveLength(3);
    const again = call('member-create', '', body);
    expect(again.status).toBe(500);
    expect((again.body as { error: string }).error).toBe('E11000 duplicate key error collection: VitrineBDD.Membres index: id_1 dup key: { id: "3" }');
  });

  it('only touches the fields an update holds, and never the id', () => {
    const { db, call } = server();
    const before = structuredClone(db.member[0]);
    const done = call('member-update', '1', { job: 'x', id: '42' });
    expect(done.status).toBe(200);
    expect(done.change?.fields).toEqual(['job']);
    expect(db.member[0]).toEqual({ ...before, job: 'x', updatedAt: NOW });
  });

  it('checks an update before looking for the document', () => {
    const { call } = server();
    expect(call('member-update', '99', { job: '' }).status).toBe(500);
    expect(call('member-update', '99', { job: 'x' })).toMatchObject({ status: 404, body: { message: 'Membre introuvable: 99' } });
  });

  it('fails like Express when the body is missing', () => {
    const { call } = server();
    expect(call('project-create').body).toEqual({ message: 'Erreur lors de la création du project', error: "Cannot read properties of undefined (reading 'id')" });
    expect((call('member-update', '1').body as { error: string }).error).toContain("reading 'firstName'");
  });

  it('deletes a member and leaves their projects behind', () => {
    const { db, call } = server();
    const done = call('member-remove', '1');
    expect(done.body).toMatchObject({ message: 'Membre supprimé avec succès', member: { id: '1' } });
    expect(db.project.filter((p) => p.ownerId === '1')).toHaveLength(2);
    expect(call('member-get', '1').status).toBe(404);
  });

  it('offers bodies that lead to the announced answer', () => {
    for (const lang of ['fr', 'en'] as const) {
      for (const action of ['create', 'update'] as const) {
        for (const kind of ['member', 'project'] as const) {
          for (const name of PRESETS[action][kind]) {
            const db = seed(lang);
            const answer = handle(db, { route: route(`${kind}-${action}`), id: kind === 'member' ? '1' : 'p1', body: preset(lang, action, kind, name) }, NOW, ids(1));
            expect(answer.status, `${lang} ${action} ${kind} ${name}`).toBe(name === 'full' ? 201 : name === 'one' ? 200 : 500);
          }
        }
      }
    }
  });
});
