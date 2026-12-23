import { describe, expect, it } from 'vitest';
import { request } from '../../../demos/server-monitor/api';
import { disk, extensions, find } from '../../../demos/server-monitor/fs';
import { alerts, squarify, stats, tempLevel, unitState, unitSummary, usageLevel } from '../../../demos/server-monitor/rules';
import { machine, WINDOW } from '../../../demos/server-monitor/sim';

const run = (server: ReturnType<typeof machine>, seconds: number) => {
  for (let i = 0; i < seconds; i++) server.tick();
};
const unit = (server: ReturnType<typeof machine>, name: string) => server.units.find((u) => u.unit === name)!;

describe('server-monitor demo', () => {
  it('has the thresholds of the original page', () => {
    expect([usageLevel(75), usageLevel(76), usageLevel(90), usageLevel(91)]).toEqual(['ok', 'warn', 'warn', 'bad']);
    expect([tempLevel(74), tempLevel(75), tempLevel(90)]).toEqual(['ok', 'warn', 'bad']);
    expect([tempLevel(71, 82), tempLevel(72, 82), tempLevel(82, 82)]).toEqual(['ok', 'warn', 'bad']);
  });

  it('calls a stopped service offline only when it should run', () => {
    expect(unitState({ active: 'inactive', enabled: true })).toEqual({ state: 'offline', level: 'bad' });
    expect(unitState({ active: 'inactive', enabled: true, timer: true }).state).toBe('stopped');
    expect(unitState({ active: 'active', enabled: true, timer: true }).state).toBe('planned');
    expect(unitSummary(machine().units)).toEqual({ up: 6, down: 1 });
  });

  it('lists the serious alerts first, and nothing when all is well', () => {
    const calm = { cpu: 10, ram: 20, vram: 30, temp: 45, disks: [], units: [], services: [] };
    expect(alerts(calm)).toEqual([]);
    const list = alerts({ ...calm, cpu: 80, disks: [{ mount: '/data', percent: 95 }], services: [{ id: 'cloud', state: 'inactive' }] });
    expect(list.map((a) => [a.id, a.level])).toEqual([['cloud', 'bad'], ['/data', 'bad'], ['cpu', 'warn']]);
  });

  it('averages, and never divides by zero', () => {
    expect(stats([2, 4, 9])).toEqual({ average: 5, min: 2, max: 9 });
    expect(stats([])).toEqual({ average: 0, min: 0, max: 0 });
  });

  it('opens with the last minute filled, always the same for a seed', () => {
    expect(machine().history).toHaveLength(WINDOW);
    expect(machine().history).toEqual(machine().history);
  });

  it('heats up under load, and releases the model memory for image generation', () => {
    const server = machine();
    const calm = server.latest();
    request(server, 'POST', 'api/transcribe/start');
    run(server, 40);
    expect(server.latest().cpu).toBeGreaterThan(calm.cpu + 35);
    expect(server.latest().temp).toBeGreaterThan(calm.temp + 10);
    request(server, 'POST', 'api/images/start');
    run(server, 40);
    expect(server.latest().vram).toBeLessThan(100);
    expect(usageLevel(server.latest().cpu)).toBe('bad');
    expect(server.journal.throttling.length).toBeGreaterThan(0);
  });

  it('brings a failed unit back, and refuses protected units, timers and unguarded calls', () => {
    const server = machine();
    expect(request(server, 'POST', 'api/services/start?unit=notes-mail.service', false).status).toBe(400);
    for (const name of ['vpn.service', 'notes-backup.timer', 'other.service']) {
      expect(request(server, 'POST', `api/services/restart?unit=${name}`).status).toBe(403);
    }
    expect(request(server, 'POST', 'api/services/start?unit=notes-mail.service').status).toBe(200);
    expect(unit(server, 'notes-mail.service').active).toBe('activating');
    run(server, 4);
    expect(unit(server, 'notes-mail.service').active).toBe('active');
  });

  it('stops and starts a stack', () => {
    const server = machine();
    const cloud = server.stacks.find((s) => s.id === 'cloud')!;
    request(server, 'POST', 'api/cloud/stop');
    run(server, 3);
    expect(cloud.state).toBe('inactive');
    request(server, 'POST', 'api/cloud/start');
    run(server, 4);
    expect(cloud.state).toBe('active');
  });

  it('asks for a confirmation before power actions, and comes back after a reboot', () => {
    const server = machine();
    expect(request(server, 'POST', 'api/power/reboot').status).toBe(400);
    expect(request(server, 'POST', 'api/power/reboot?confirm=reboot').status).toBe(200);
    expect(request(server, 'GET', 'api/stats').status).toBe(0);
    run(server, 20);
    expect(server.power).toBe('on');
    expect(server.uptime).toBeLessThan(20);
    expect(server.units.every((u) => u.active === 'active')).toBe(true);
    request(server, 'POST', 'api/power/poweroff?confirm=poweroff');
    run(server, 20);
    expect(server.power).toBe('off');
    server.wake();
    run(server, 10);
    expect(server.power).toBe('on');
  });

  it('draws rectangles that fill the map in proportion to the sizes', () => {
    const rects = squarify([6, 6, 4, 3, 2, 2, 1], (n) => n, 0, 0, 600, 400);
    expect(rects).toHaveLength(7);
    for (const [size, , , w, h] of rects) expect(w * h).toBeCloseTo((size / 24) * 240_000);
    expect(squarify([], Number, 0, 0, 10, 10)).toEqual([]);
  });

  it('sums folder sizes and file types', () => {
    const root = disk();
    expect(root.size).toBe(root.children!.reduce((s, c) => s + c.size, 0));
    expect(extensions(root).reduce((s, e) => s + e.size, 0)).toBe(root.size);
    expect(find(root, '/data/models')!.files).toBe(7);
    expect(find(root, '/nowhere')).toBeNull();
  });
});
