// The server of the project, played in the page: the routes of app.js and what the two Mongoose schemas accept.

export type Kind = 'member' | 'project';
export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
export type Action = 'collections' | 'list' | 'get' | 'create' | 'update' | 'remove';

export interface Route { id: string; method: Method; path: string; action: Action; kind?: Kind }

const routes = (kind: Kind): Route[] => {
  const base = `/${kind}s`;
  return [
    { id: `${kind}-list`, method: 'GET', path: base, action: 'list', kind },
    { id: `${kind}-get`, method: 'GET', path: `${base}/:id`, action: 'get', kind },
    { id: `${kind}-create`, method: 'POST', path: base, action: 'create', kind },
    { id: `${kind}-update`, method: 'PUT', path: `${base}/:id`, action: 'update', kind },
    { id: `${kind}-remove`, method: 'DELETE', path: `${base}/:id`, action: 'remove', kind },
  ];
};

export const ROUTES: Route[] = [...routes('member'), ...routes('project'), { id: 'test', method: 'GET', path: '/test', action: 'collections' }];

export const takesBody = (route: Route) => route.action === 'create' || route.action === 'update';
export const takesId = (route: Route) => route.path.endsWith(':id');

export const BLOCK_TYPES = ['title', 'text', 'image', 'gif', 'video'];

interface Field {
  required?: boolean;
  trim?: boolean;
  unique?: boolean;
  /** A string by default. */
  type?: 'strings' | 'object' | 'objects';
  of?: Record<string, Field>;
  values?: string[];
}
type Schema = Record<string, Field>;

const link = (trim: boolean): Schema => ({ text: { required: true, trim }, link: { required: true, trim } });

export const SCHEMAS: Record<Kind, Schema> = {
  member: {
    id: { required: true, unique: true },
    firstName: { required: true, trim: true },
    lastName: { required: true, trim: true },
    slug: { required: true, unique: true, trim: true },
    job: { required: true },
    avatar: {},
    presentation: {},
    location: {},
    contact: { type: 'object', required: true, of: { phone_number: {}, mail: { required: true, trim: true }, github: {}, linkedin: {} } },
    skills: { type: 'strings', trim: true },
    projects: { type: 'strings' },
    supplementary_link: { type: 'objects', of: link(false) },
  },
  project: {
    id: { required: true, unique: true },
    title: { required: true, trim: true },
    description: { required: true },
    cover: { required: true },
    stack: { type: 'strings', trim: true },
    ownerId: { required: true },
    supplementary_link: { type: 'objects', of: link(true) },
    blocks: { type: 'objects', of: { type: { required: true, values: BLOCK_TYPES }, toc_title: {}, content: { required: true } } },
  },
};

export type Body = Record<string, unknown>;
export interface Doc extends Body { _id: string; id: string; createdAt: string; updatedAt: string; __v: number }
export interface Db { member: Doc[]; project: Doc[] }

export const COLLECTION: Record<Kind, string> = { member: 'Membres', project: 'Projects' };

interface Failure { path: string; message: string; group: 'top' | 'object' | 'objects'; index: number }

/** Applies defaults and trimming, and lists what is missing or refused, as the schema does. */
function cast(schema: Schema, input: Body, partial: boolean, prefix = '', failures: Failure[] = [], group: Failure['group'] = 'top', index = 0) {
  const out: Body = {};
  const text = (field: Field, value: unknown) => (field.trim ? String(value).trim() : String(value));
  for (const [name, field] of Object.entries(schema)) {
    const value = input[name];
    // An update only looks at what the body holds.
    if (partial && value === undefined) continue;
    const path = prefix + name;
    const fail = (message: string) => failures.push({ path, message, group, index });
    const required = () => fail(`Path \`${name}\` is required.`);
    if (field.type === 'strings') out[name] = ((value as unknown[] | undefined) ?? []).map((v) => text(field, v));
    else if (field.type === 'objects') {
      out[name] = ((value as Body[] | undefined) ?? []).map((item, i) => cast(field.of!, item, false, `${path}.${i}.`, failures, 'objects', i).value);
    } else if (field.type === 'object') {
      if (value === undefined) required();
      else out[name] = cast(field.of!, value as Body, false, `${path}.`, failures, 'object').value;
    } else {
      const string = value === undefined ? '' : text(field, value);
      out[name] = string;
      if (field.required && !string) required();
      else if (field.values && !field.values.includes(string)) fail(`\`${string}\` is not a valid enum value for path \`${name}\`.`);
    }
  }
  return { value: out, failures };
}

/** The order in which Mongoose 9 lists the failures differs between a new document and an update. */
function order(failures: Failure[], update: boolean) {
  const top = failures.filter((f) => f.group === 'top');
  const object = failures.filter((f) => f.group === 'object');
  const objects = failures.filter((f) => f.group === 'objects');
  if (update) return [...top.reverse(), ...objects.sort((a, b) => b.index - a.index), ...object];
  // Inside one new element of a list, the last field comes first.
  const lists = [...new Set(objects.map((f) => f.path.replace(/\.[^.]+$/, '')))];
  return [...object, ...lists.flatMap((l) => objects.filter((f) => f.path.replace(/\.[^.]+$/, '') === l).reverse()), ...top];
}

export function validate(kind: Kind, body: Body, update = false) {
  const { value, failures } = cast(SCHEMAS[kind], body, update);
  if (update) delete value.id; // The id is not among the fields app.js passes to findOneAndUpdate.
  const listed = order(failures.filter((f) => !update || f.path !== 'id'), update).map((f) => `${f.path}: ${f.message}`).join(', ');
  const title = update ? 'Validation failed' : `${kind === 'member' ? 'Member' : 'Project'} validation failed`;
  return { value, error: listed ? `${title}: ${listed}` : null };
}

export interface Change { kind: Kind; type: 'insert' | 'update' | 'delete'; _id: string; fields: string[] }
export interface Response { status: 200 | 201 | 404 | 500; body: unknown; change?: Change; cause?: 'validation' | 'duplicate' | 'nobody' }

export interface Request { route: Route; id: string; body?: Body }

const WORD: Record<Kind, { one: string; the: string; missing: string; of: string }> = {
  member: { one: 'member', the: 'du membre', missing: 'Membre', of: 'des membres' },
  project: { one: 'project', the: 'du projet', missing: 'Projet', of: 'des projets' },
};

function duplicate(db: Db, kind: Kind, value: Body, self?: Doc) {
  for (const [name, field] of Object.entries(SCHEMAS[kind])) {
    if (!field.unique || value[name] === undefined) continue;
    if (db[kind].some((d) => d !== self && d[name] === value[name])) {
      return `E11000 duplicate key error collection: VitrineBDD.${COLLECTION[kind]} index: ${name}_1 dup key: { ${name}: ${JSON.stringify(value[name])} }`;
    }
  }
  return null;
}

/** Runs a request against the database, which it changes. */
export function handle(db: Db, { route, id, body }: Request, now: string, newId: () => string): Response {
  const kind = route.kind!;
  if (route.action === 'collections') {
    const collection = (name: string, uuid: string) => ({ name, type: 'collection', options: {}, info: { readOnly: false, uuid }, idIndex: { v: 2, key: { _id: 1 }, name: '_id_' } });
    return { status: 200, body: [collection(COLLECTION.member, '8b1f4c2e-5a7d-4e19-9c3a-1f6b2d80e4a1'), collection(COLLECTION.project, 'c4927d10-2b6e-4f58-8a0d-73e1a9b5c226')] };
  }
  const word = WORD[kind];
  if (route.action === 'list') return { status: 200, body: structuredClone(db[kind]) };
  const found = db[kind].find((d) => d.id === id);
  const missing: Response = { status: 404, body: { message: `${word.missing} introuvable: ${id}` } };
  if (route.action === 'get') return found ? { status: 200, body: structuredClone(found) } : missing;

  if (route.action === 'remove') {
    if (!found) return missing;
    db[kind].splice(db[kind].indexOf(found), 1);
    return {
      status: 200,
      body: { message: `${word.missing} supprimé avec succès`, [kind]: structuredClone(found) },
      change: { kind, type: 'delete', _id: found._id, fields: [] },
    };
  }

  const update = route.action === 'update';
  const failed = (error: string, cause: Response['cause']): Response => ({
    status: 500,
    body: { message: update ? `Erreur lors de la mise à jour ${word.the}: ${id}` : `Erreur lors de la création du ${word.one}`, error },
    cause,
  });
  // Without a JSON body, Express 5 leaves req.body undefined and the first field read throws.
  if (!body) return failed(`Cannot read properties of undefined (reading '${update ? Object.keys(SCHEMAS[kind])[1] : 'id'}')`, 'nobody');
  const { value, error } = validate(kind, body, update);
  if (error) return failed(error, 'validation');

  if (update) {
    if (!found) return missing;
    const clash = duplicate(db, kind, value, found);
    if (clash) return failed(`Plan executor error during findAndModify :: caused by :: ${clash}`, 'duplicate');
    const fields = Object.keys(value).filter((k) => JSON.stringify(found[k]) !== JSON.stringify(value[k]));
    Object.assign(found, value, { updatedAt: now });
    return { status: 200, body: structuredClone(found), change: { kind, type: 'update', _id: found._id, fields } };
  }

  const clash = duplicate(db, kind, value);
  if (clash) return failed(clash, 'duplicate');
  const _id = newId();
  const stamps = { createdAt: now, updatedAt: now, __v: 0 };
  db[kind].push({ _id, ...value, ...stamps } as Doc);
  return { status: 201, body: structuredClone({ ...value, _id, ...stamps }), change: { kind, type: 'insert', _id, fields: Object.keys(value) } };
}

export const STATUS: Record<Response['status'], string> = { 200: 'OK', 201: 'Created', 404: 'Not Found', 500: 'Internal Server Error' };
