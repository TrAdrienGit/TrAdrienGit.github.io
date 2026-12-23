// The exchange between server.py and its clients, rewritten rule for rule: what travels, what each program prints,
// and when recv() returns. No socket here: each send is a message the page carries across and hands back.

export const PORT = 12800;
export const BUFFER = 1024;
export const SIZE = 5;

export type Cell = 'Grass' | 'Void' | 'Ungenerated';
export type Grid = Map<string, Cell>;

/** map_save.json of the repository, one character per cell: G for Grass, V for Void. */
const SAVE = ['GGGVV', 'GVGVG', 'GGGGV', 'GVGGV', 'GVGVV'];
export const savedMap = (): Grid => new Map(SAVE.flatMap((row, i) => [...row].map((c, j): [string, Cell] => [`${i}/${j}`, c === 'G' ? 'Grass' : 'Void'])));

export const bytes = (text: string) => new TextEncoder().encode(text).length;

/** str.center(width) of Python. */
export const center = (text: string, width: number) => {
  const pad = Math.max(0, width - text.length);
  const left = Math.floor(pad / 2) + (pad & width & 1);
  return ' '.repeat(left) + text + ' '.repeat(pad - left);
};

export function display(map: Grid): string {
  let out = '';
  let j = 0;
  for (const value of map.values()) {
    out += center(value, 20);
    if (++j === SIZE) [out, j] = [`${out}\n\n`, 0];
  }
  return out;
}

export const toJson = (map: Grid) => JSON.stringify(Object.fromEntries(map), null, 4);
export const toLine = (map: Grid) => `${SIZE} ${SIZE} ${[...map.values()].map((v) => `${v} `).join('')}`;

/** What client_listner.py draws from a reply, or null when it cannot read it and keeps the previous picture. */
export function parseLine(text: string): Cell[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2 || !/^\d+$/.test(words[0]) || !/^\d+$/.test(words[1])) return null;
  const cells = words.slice(2, 2 + SIZE * SIZE);
  return cells.length === SIZE * SIZE ? (cells as Cell[]) : null;
}

export const HELP = 'Liste des commandes : help / stop / ping / show / dig (x_arg) (y_arg) / fill (x_arg) (y_arg) / broadcast (arg) / display / dig_all / fill_all / t_start / t_stop / disconnect';

export type End = number | 'server';
export interface Message {
  from: End;
  to: End;
  /** Null: the other side closed the connection. */
  data: string | null;
}

export type ClientState = 'ready' | 'waiting' | 'left' | 'crashed' | 'cut';
export interface Line {
  kind: 'in' | 'out' | 'error';
  text: string;
}
export interface Client {
  id: number;
  /** Number shown on the window of a client; the listener has none. */
  number: number;
  listener: boolean;
  state: ClientState;
  /** Bytes received and not read yet. */
  buffer: string;
  closed: boolean;
  sent: string;
  /** Last value of the variable `data` of client.py. */
  data: string | null;
  lines: Line[];
  /** Why the last recv() returned what it did, when that is worth a word. */
  note: '' | 'stale' | 'silent' | 'closed';
  map: Cell[];
}

export class Sim {
  map = savedMap();
  saved = savedMap();
  running = true;
  filling = false;
  console: string[] = [];
  clients: Client[] = [];
  private connected: number[] = [];
  private next = 1;
  private windows = 0;

  constructor() {
    this.boot();
  }

  private boot() {
    this.map = new Map(this.saved);
    this.running = true;
    this.filling = false;
    this.console.push('Initialisation de la carte ...', 'Map found', 'Loading map ...', 'Carte 100%', `Le serveur écoute à présent sur le port ${PORT}`);
  }

  client(id: number) {
    return this.clients.find((c) => c.id === id);
  }

  open(listener = false): Client | null {
    if (!this.running) return null;
    const client: Client = { id: this.next++, number: listener ? 0 : ++this.windows, listener, state: 'ready', buffer: '', closed: false, sent: '', data: null, note: '', map: [...this.saved.values()], lines: [] };
    if (!listener) client.lines.push({ kind: 'in', text: `Connexion établie avec le serveur sur le port ${PORT}` });
    this.clients.push(client);
    this.connected.push(client.id);
    return client;
  }

  /** The visitor closes a window. */
  remove(id: number) {
    this.clients = this.clients.filter((c) => c.id !== id);
    this.connected = this.connected.filter((c) => c !== id);
  }

  /** input() then send() then recv(), as in client.py. */
  type(id: number, text: string): Message[] {
    const client = this.client(id);
    if (!client || client.state !== 'ready') return [];
    client.sent = text;
    client.note = '';
    if (!client.listener) client.lines.push({ kind: 'out', text: `> ${text}` });
    client.state = 'waiting';
    // Whatever already sits in the buffer is returned at once, before the answer can even leave.
    if (client.buffer || client.closed) {
      client.note = client.buffer ? 'stale' : 'closed';
      this.receive(client);
    }
    return text && !client.closed ? [{ from: id, to: 'server', data: text }] : [];
  }

  private receive(client: Client) {
    const text = client.buffer.slice(0, BUFFER);
    client.buffer = client.buffer.slice(BUFFER);
    client.state = 'ready';
    if (client.listener) {
      client.map = parseLine(text) ?? client.map;
      return;
    }
    const sent = client.sent;
    if (sent === 'show') {
      try {
        JSON.parse(text);
      } catch {
        client.state = 'crashed';
        client.lines.push({ kind: 'error', text: 'json.decoder.JSONDecodeError: Expecting value' });
        return;
      }
    }
    if (sent !== '/stop' && sent !== '/disconnect') client.data = text;
    if (client.data !== null) client.lines.push({ kind: 'in', text: client.data });
    if (sent === '/stop' || sent === '/disconnect' || sent === '/restart') {
      client.state = 'left';
      client.lines.push({ kind: 'in', text: 'Fermeture de la connexion' });
    } else if (client.closed && !client.buffer) client.state = 'cut';
  }

  arrive(message: Message): Message[] {
    if (message.to === 'server') return this.running && message.data !== null && this.connected.includes(message.from as number) ? this.handle(message.from as number, message.data) : [];
    const client = this.client(message.to);
    if (!client) return [];
    if (message.data === null) client.closed = true;
    else client.buffer += message.data;
    if (client.state === 'waiting') {
      if (client.closed && !client.buffer) client.note = 'closed';
      this.receive(client);
    }
    return [];
  }

  /** One turn of the server loop for one message. */
  private handle(from: number, text: string): Message[] {
    const out: Message[] = [];
    const reply = (data: string) => out.push({ from: 'server', to: from, data });
    const log = (line: string) => this.console.push(line);

    if (!text.includes('/')) {
      if (text === 'Ping_Return') log('Ping_Returned');
      else if (text === 'get_map_update') reply(toLine(this.map));
      return out;
    }
    if (text === '/ping') (log('Called command ping'), reply('pong'));
    else if (text === '/help') (log('Called command help'), reply(HELP));
    else if (text === '/stop' || text === '/restart') {
      const again = text === '/restart';
      log(`Called command ${text.slice(1)}`);
      reply(again ? 'Restarting server ...' : 'Closing server ...');
      this.saved = new Map(this.map);
      log(again ? 'Restarting server ...' : 'Closing server ...');
      out.push(...this.close());
      if (again) this.boot();
    } else if (text === '/disconnect') {
      log('Disconnect client : ...');
      reply('Disconnection ...');
      this.connected = this.connected.filter((c) => c !== from);
      out.push({ from: 'server', to: from, data: null });
    } else if (text.includes('/broadcast')) {
      log('Called command broadcast');
      for (const to of this.connected) {
        log(repr(text));
        out.push({ from: 'server', to, data: text });
      }
    } else if (text === '/t_start') ((this.filling = true), log('Called command tstart'), reply('Thread Started'));
    else if (text === '/t_stop') ((this.filling = false), log('Called command tstop'), reply('Thread Stoped'));
    else if (text === '/show') (log('Called command show'), reply(toJson(this.map)));
    else if (text === '/display') (log('Called command display'), reply(display(this.map)));
    else if (text.includes('/dig') || text.includes('/fill')) {
      const dig = text.includes('/dig');
      const [verb, value] = dig ? (['dig', 'Void'] as const) : (['fill', 'Grass'] as const);
      const args = text.split(/\s+/).filter(Boolean);
      if (args[1] === 'all') {
        log(`Called command ${verb}_all`);
        for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) this.map.set(`${i}/${j}`, value);
        reply(`${dig ? 'Dig' : 'Fill'} All complete`);
      } else {
        // The server does not check its arguments: what Python cannot read stops the whole program.
        if (args.length < 2) return this.crash('IndexError: list index out of range');
        log(`Called command ${verb} i j`);
        if (args.length < 3) return this.crash('IndexError: list index out of range');
        const bad = [args[1], args[2]].find((a) => !/^[+-]?\d+$/.test(a));
        if (bad !== undefined) return this.crash(`ValueError: invalid literal for int() with base 10: '${bad}'`);
        const [x, y] = [Number(args[1]), Number(args[2])];
        if (x >= SIZE || y >= SIZE) log('Out of bound Map');
        else this.map.set(`${x}/${y}`, value);
        reply(`${dig ? 'Dig' : 'Fill'} complete`);
      }
    } else (log('Unknowned command'), reply('Unknowned command'));
    return out;
  }

  private close(): Message[] {
    this.console.push('Closing connection');
    this.running = false;
    this.filling = false;
    const out = this.connected.map((to): Message => ({ from: 'server', to, data: null }));
    this.connected = [];
    return out;
  }

  private crash(error: string): Message[] {
    this.console.push('Traceback (most recent call last):', error);
    this.running = false;
    this.filling = false;
    const out = this.connected.map((to): Message => ({ from: 'server', to, data: null }));
    this.connected = [];
    return out;
  }

  /** `python server.py` again: the map comes back as it was last saved. */
  start() {
    if (!this.running) this.boot();
  }

  /** One pass of the Filler thread. */
  fillOne(random: () => number) {
    if (!this.running || !this.filling) return;
    this.console.push('Filled |');
    this.map.set(`${Math.floor(random() * SIZE)}/${Math.floor(random() * SIZE)}`, 'Grass');
  }
}

/** A bytes value as Python prints it, shortened for the log. */
export function repr(text: string, max = 40): string {
  const flat = text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
  return `b'${flat.length > max ? `${flat.slice(0, max)}…` : flat}'`;
}
