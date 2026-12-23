import { describe, expect, it } from 'vitest';
import { bytes, center, display, parseLine, repr, savedMap, Sim, toJson, toLine, type Message } from '../../../demos/training-server-client/sim';

/** Carries every message until the wire is empty. */
const run = (sim: Sim, messages: Message[]) => {
  const queue = [...messages];
  while (queue.length) queue.push(...sim.arrive(queue.shift()!));
};
const send = (sim: Sim, id: number, text: string) => run(sim, sim.type(id, text));
const setup = () => {
  const sim = new Sim();
  return { sim, a: sim.open()!, b: sim.open()! };
};

describe('Training-server-client demo', () => {
  it('formats the map as the Python program does', () => {
    expect(center('Void', 8)).toBe('  Void  ');
    expect(bytes(toJson(savedMap()))).toBeLessThan(1024);
    expect(display(savedMap()).split('\n\n')).toHaveLength(6);
    expect(parseLine(toLine(savedMap()))).toEqual([...savedMap().values()]);
    expect(parseLine('/broadcast salut')).toBeNull();
    expect(repr('a\nb')).toBe("b'a\\nb'");
  });

  it('answers a ping', () => {
    const { sim, a } = setup();
    send(sim, a.id, '/ping');
    expect(a.lines.at(-1)?.text).toBe('pong');
    expect(a.state).toBe('ready');
  });

  it('stays silent on a text without a slash, and the client waits', () => {
    const { sim, a } = setup();
    send(sim, a.id, 'ping');
    expect(a.state).toBe('waiting');
    expect(sim.type(a.id, '/ping')).toEqual([]);
  });

  it('leaves a client one answer behind after a broadcast', () => {
    const { sim, a, b } = setup();
    send(sim, a.id, '/broadcast salut');
    expect(a.lines.at(-1)?.text).toBe('/broadcast salut');
    expect(b.buffer).toBe('/broadcast salut');
    send(sim, b.id, '/ping');
    expect(b.lines.at(-1)?.text).toBe('/broadcast salut');
    expect(b.buffer).toBe('pong');
    expect(b.note).toBe('stale');
  });

  it('digs and fills the cell row first', () => {
    const { sim, a } = setup();
    send(sim, a.id, '/dig 0 1');
    expect(sim.map.get('0/1')).toBe('Void');
    send(sim, a.id, '/fill all');
    expect(new Set(sim.map.values())).toEqual(new Set(['Grass']));
    send(sim, a.id, '/dig 9 9');
    expect(sim.console).toContain('Out of bound Map');
    expect(a.lines.at(-1)?.text).toBe('Dig complete');
  });

  it('stops on arguments it cannot read, and loses what was not saved', () => {
    const { sim, a, b } = setup();
    send(sim, a.id, '/dig 0 0');
    send(sim, b.id, '/dig_all');
    expect(sim.running).toBe(false);
    expect(sim.console.at(-1)).toMatch(/^IndexError/);
    sim.start();
    expect(sim.map.get('0/0')).toBe('Grass');
  });

  it('saves the map on /stop and closes every connection', () => {
    const { sim, a, b } = setup();
    send(sim, a.id, '/dig 0 0');
    send(sim, a.id, '/stop');
    expect(a.state).toBe('left');
    expect(sim.saved.get('0/0')).toBe('Void');
    expect(b.closed).toBe(true);
  });

  it('prints the previous reply again on /disconnect', () => {
    const { sim, a } = setup();
    send(sim, a.id, '/ping');
    send(sim, a.id, '/disconnect');
    expect(a.lines.slice(-2).map((l) => l.text)).toEqual(['pong', 'Fermeture de la connexion']);
  });

  it('crashes the client on "show" once something arrives', () => {
    const { sim, a, b } = setup();
    send(sim, a.id, 'show');
    send(sim, b.id, '/broadcast x');
    expect(a.state).toBe('crashed');
  });
});
