// A made-up database, and the bodies offered for the routes that write.
import { random } from '../_kit/random';
import type { Lang } from '../_kit/types';
import type { Body, Db, Doc, Kind } from './api';

export function ids(seed: number) {
  const r = random(seed);
  return () => `665f${Array.from({ length: 20 }, () => r.int(0, 15).toString(16)).join('')}`;
}

export function seed(lang: Lang): Db {
  const fr = lang === 'fr';
  const next = ids(7);
  const doc = (body: Body, day: number) => {
    const at = `2026-06-${day}T09:${day}:00.000Z`;
    return { _id: next(), ...body, createdAt: at, updatedAt: at, __v: 0 } as Doc;
  };
  const member = (id: string, firstName: string, lastName: string, job: string, skills: string[], projects: string[]) => {
    const handle = `${firstName}-${lastName}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    return doc({
      id, firstName, lastName, slug: handle, job, avatar: `avatars/${handle}.png`, presentation: '', location: '',
      contact: { phone_number: '', mail: `${handle}@example.org`, github: '', linkedin: '' }, skills, projects, supplementary_link: [],
    }, 14);
  };
  const project = (id: string, title: string, description: string, ownerId: string, stack: string[], heading: string) =>
    doc({ id, title, description, cover: `covers/${id}.jpg`, stack, ownerId, supplementary_link: [], blocks: [{ type: 'title', toc_title: heading, content: heading }] }, 16);
  return {
    member: [
      member('1', 'Maïa', 'Quillon', fr ? 'Développement front-end' : 'Front-end development', ['Angular', 'TypeScript'], ['p1', 'p2']),
      member('2', 'Téo', 'Varangue', fr ? 'Développement back-end' : 'Back-end development', ['Node.js', 'MongoDB'], ['p3']),
    ],
    project: [
      project('p1', fr ? 'Herbier de poche' : 'Pocket herbarium', fr ? 'Un carnet de plantes.' : 'A plant notebook.', '1', ['Angular'], fr ? 'Le point de départ' : 'Where it started'),
      project('p2', fr ? 'Trame' : 'Weft', fr ? 'Des motifs de tissage.' : 'Weaving patterns.', '1', ['SVG'], fr ? 'L’idée' : 'The idea'),
      project('p3', fr ? 'Marée basse' : 'Low tide', fr ? 'Les horaires d’une côte imaginaire.' : 'Tide times of an imaginary coast.', '2', ['Express'], fr ? 'Le calcul' : 'The calculation'),
    ],
  };
}

export type Preset = 'full' | 'one' | 'missing' | 'empty' | 'taken' | 'type' | 'nobody';

export const PRESETS: Record<'create' | 'update', Record<Kind, Preset[]>> = {
  create: { member: ['full', 'missing', 'taken', 'nobody'], project: ['full', 'type', 'missing', 'taken', 'nobody'] },
  update: { member: ['one', 'empty', 'taken', 'nobody'], project: ['one', 'type', 'empty', 'nobody'] },
};

export function preset(lang: Lang, action: 'create' | 'update', kind: Kind, name: Preset): Body | undefined {
  const fr = lang === 'fr';
  if (name === 'nobody') return undefined;
  if (kind === 'member') {
    if (action === 'update') {
      if (name === 'one') return { job: fr ? 'Architecture logicielle' : 'Software architecture' };
      if (name === 'empty') return { firstName: '', job: fr ? 'Design' : 'Design' };
      return { slug: 'teo-varangue' };
    }
    const full = {
      id: '3', firstName: 'Lior', lastName: 'Besset', slug: 'lior-besset', job: 'Design',
      contact: { mail: 'lior-besset@example.org' }, skills: ['CSS', 'Figma'], projects: [],
    };
    if (name === 'missing') return { id: '3', firstName: 'Lior', contact: { phone_number: '' } };
    return name === 'taken' ? { ...full, id: '1', slug: 'autre' } : full;
  }
  const blocks = [{ type: 'title', toc_title: fr ? 'Le sac' : 'The bag', content: fr ? 'Le sac' : 'The bag' }, { type: 'text', content: fr ? 'Chaque objet a un poids.' : 'Every item has a weight.' }];
  const wrong = [blocks[0], { type: 'audio', content: fr ? 'ambiance.mp3' : 'ambience.mp3' }];
  if (action === 'update') {
    if (name === 'one') return { title: fr ? 'Herbier de voyage' : 'Travel herbarium' };
    return name === 'type' ? { blocks: wrong } : { description: '' };
  }
  const full = { id: 'p4', title: 'Bivouac', description: fr ? 'Préparer une randonnée.' : 'Plan a hike.', cover: 'covers/p4.jpg', stack: ['Angular'], ownerId: '2', blocks };
  if (name === 'type') return { ...full, blocks: wrong };
  if (name === 'missing') return { title: 'Bivouac' };
  return name === 'taken' ? { ...full, id: 'p1' } : full;
}
