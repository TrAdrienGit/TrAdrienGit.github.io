// Routing, services and view models of the application, without any display.
import type { Data, Member, Project } from './models';

export const slugify = (title: string) => title.toLowerCase().trim().replace(/\s+/g, '-');

export type Route =
  | { page: 'home' }
  | { page: 'contact' }
  | { page: 'profile'; member: string }
  | { page: 'project'; member: string; project: string }
  | { page: 'notfound' };

/** Same order as app.routes.ts: '', contact, :member_slug, :member_slug/:project_slug, **. */
export function parse(path: string): Route {
  const parts = path.split(/[?#]/)[0].split('/').filter(Boolean);
  if (!parts.length) return { page: 'home' };
  if (parts.length === 1) return parts[0] === 'contact' ? { page: 'contact' } : { page: 'profile', member: parts[0] };
  if (parts.length === 2) return { page: 'project', member: parts[0], project: parts[1] };
  return { page: 'notfound' };
}

export const memberPath = (member: Member) => `/${member.slug}`;
export const projectPath = (member: Member, project: Project) => `/${member.slug}/${slugify(project.title)}`;

export const getMemberBySlug = (data: Data, slug: string) => data.members.find((m) => m.slug === slug);
/** As in the original service, the project is found by its title alone: the member part of the address is not checked. */
export const getProjectBySlug = (data: Data, slug: string) => data.projects.find((p) => p.title.toLowerCase().replace(/\s+/g, '-') === slug);
/** Kept in the order of the project list, not of the ids. */
export const getProjectsByIds = (data: Data, ids: string[]) => data.projects.filter((p) => ids.includes(p.id));

export interface View {
  component: string;
  /** Service calls the page makes. */
  calls: string[];
  /** What the calls returned, i.e. what the template is bound to. */
  model: unknown;
}

export function view(data: Data, route: Route): View {
  switch (route.page) {
    case 'home':
      return { component: 'HomePage', calls: ['getMembers()'], model: data.members };
    case 'contact':
      return { component: 'ContactPage', calls: [], model: undefined };
    case 'profile': {
      const member = getMemberBySlug(data, route.member);
      return {
        component: 'ProfileMaster',
        calls: [`getMemberBySlug('${route.member}')`, ...(member ? [`getProjectsByIds([${member.projects.map((id) => `'${id}'`).join(', ')}])`] : [])],
        model: member && { member, projects: getProjectsByIds(data, member.projects) },
      };
    }
    case 'project':
      return { component: 'ProjectPage', calls: [`getProjectBySlug('${route.project}')`], model: getProjectBySlug(data, route.project) };
    default:
      return { component: 'NotFoundPage', calls: [], model: undefined };
  }
}

/** History kept inside the demo: the browser's one is never touched. */
export function history(start = '/') {
  const stack = [start];
  return {
    get path() { return stack[stack.length - 1]; },
    get canBack() { return stack.length > 1; },
    push(path: string) {
      const clean = `/${path.split('/').filter(Boolean).join('/')}`;
      if (clean === this.path) return false;
      stack.push(clean);
      return true;
    },
    back() {
      if (stack.length < 2) return false;
      stack.pop();
      return true;
    },
  };
}

/** Table of contents: the title blocks, with their position in the list of blocks. */
export const toc = (project: Project) => project.blocks.flatMap((block, index) => (block.type === 'title' ? [{ index, title: block.toc_title }] : []));

/** What a browser accepts in an input of type "email", the only check the contact form declares. */
export const emailOk = (value: string) => /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i.test(value);

export interface JsonLine { depth: number; path: string; text: string }

/** The model printed as JSON, each line knowing which part of the data it comes from. */
export function jsonLines(value: unknown, path = '', depth = 0, key = '', comma = ''): JsonLine[] {
  const label = key ? `"${key}": ` : '';
  const flat = typeof value !== 'object' || value === null || (Array.isArray(value) && value.every((v) => typeof v !== 'object'));
  if (flat) return [{ depth, path, text: label + (Array.isArray(value) ? `[${value.map((v) => JSON.stringify(v)).join(', ')}]` : JSON.stringify(value)) + comma }];
  const list = Array.isArray(value);
  const entries = Object.entries(value as object);
  return [
    { depth, path, text: label + (list ? '[' : '{') },
    ...entries.flatMap(([k, v], i) => jsonLines(v, path ? `${path}.${k}` : k, depth + 1, list ? '' : k, i < entries.length - 1 ? ',' : '')),
    { depth, path, text: (list ? ']' : '}') + comma },
  ];
}

export const within = (path: string, parent: string) => path === parent || path.startsWith(`${parent}.`);
