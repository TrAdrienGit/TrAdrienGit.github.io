// A living machine, invented: one tick is one second. No display code here.
import { random } from '../_kit/random';
import { tempLevel, type Unit } from './rules';

export const CORES = 8;
export const RAM_TOTAL = 32;
export const VRAM_TOTAL = 12;
/** Number of live measures kept: the last minute. */
export const WINDOW = 60;

export type StackId = 'cloud' | 'share' | 'transcribe' | 'images' | 'game';
export type StackState = 'active' | 'inactive' | 'activating' | 'deactivating';

export interface Stack {
  id: StackId;
  state: StackState;
  /** Expected to run all the time: off is an alert. */
  permanent: boolean;
  /** Seconds left before the state settles. */
  wait: number;
}

export interface Sample {
  cpu: number;
  ram: number;
  vram: number;
  temp: number;
}

export type LogKind = 'kernel' | 'system' | 'mce' | 'oom' | 'throttling' | 'boots';
export type Power = 'on' | 'rebooting' | 'off';

export interface Disk {
  mount: string;
  device: string;
  fstype: string;
  used: number;
  total: number;
}

/** Clock time of a simulated second, for the journal lines. */
export const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

const COST: Record<StackId, { cpu: number; ram: number; vram: number }> = {
  cloud: { cpu: 3, ram: 1.6, vram: 0 },
  share: { cpu: 1, ram: 0.4, vram: 0 },
  transcribe: { cpu: 52, ram: 3.8, vram: 3.4 },
  images: { cpu: 27, ram: 6.5, vram: 9.6 },
  game: { cpu: 17, ram: 4, vram: 0 },
};
/** Memory held by the local language models, released when image generation starts. */
const MODELS_VRAM = 4.8;

export function machine(seed = 7, start = 0) {
  const r = random(seed);
  const units: Unit[] = (
    [
      ['notes-api', 'Carnet', 190],
      ['notes-reminders', 'Carnet', 62],
      ['notes-mail', 'Carnet', 48],
      ['notes-backup.timer', 'Carnet', 0],
      ['postgresql', 'data', 640],
      ['models', 'data', 410],
      ['server-monitor', 'net', 44],
      ['vpn', 'net', 36],
    ] as const
  ).map(([name, group, memory]) => ({
    unit: name.includes('.') ? name : `${name}.service`,
    group,
    memory,
    active: name === 'notes-mail' ? 'failed' : 'active',
    enabled: true,
    protected: name === 'server-monitor' || name === 'vpn',
    timer: name.endsWith('.timer'),
    since: -r.int(3600, 6 * 86400),
  }));

  const stacks: Stack[] = (['cloud', 'share', 'transcribe', 'images', 'game'] as const).map((id) => ({
    id,
    state: id === 'cloud' || id === 'share' || id === 'game' ? 'active' : 'inactive',
    permanent: id === 'cloud' || id === 'share',
    wait: 0,
  }));

  const journal: Record<LogKind, string[]> = {
    kernel: [],
    system: [`${stamp(start - 540_000)} atlas notes-mail[2214]: SMTP connection refused, giving up`, `${stamp(start - 539_000)} atlas systemd[1]: notes-mail.service: Failed with result 'exit-code'.`],
    mce: [],
    oom: [],
    throttling: [],
    boots: [`-2  ${stamp(start - 1_900_000_000)}`, `-1  ${stamp(start - 1_100_000_000)}`, ` 0  ${stamp(start - 540_000_000)}`],
  };

  const history: Sample[] = [];
  let now = 0;
  let power: Power = 'on';
  let bootIn = 0;
  let uptime = 540_000;
  let cpu = 14;
  let temp = 47;
  let hot = false;
  let done = 0;
  let progress = 0;

  const running = (id: StackId) => stacks.find((s) => s.id === id)!.state === 'active';
  const on = (name: string) => units.find((u) => u.unit === `${name}.service`)!.active === 'active';
  const log = (kind: LogKind, line: string) => {
    journal[kind].push(`${stamp(start + now * 1000)} atlas ${line}`);
    if (journal[kind].length > 40) journal[kind].shift();
  };

  function measure(): Sample {
    const loads = stacks.filter((s) => s.state === 'active' || s.state === 'activating');
    const target = 8 + loads.reduce((sum, s) => sum + COST[s.id].cpu, 0);
    cpu += (target - cpu) * 0.3 + r.between(-2.4, 2.4);
    cpu = Math.min(99, Math.max(2, cpu));
    const ram = 7.2 + loads.reduce((sum, s) => sum + COST[s.id].ram, 0) + (on('postgresql') ? 1.1 : 0) + r.between(-0.15, 0.15);
    const models = on('models') && !running('images') ? MODELS_VRAM : 0;
    const vram = Math.min(VRAM_TOTAL - 0.3, 0.4 + models + loads.reduce((sum, s) => sum + COST[s.id].vram, 0) + r.between(-0.08, 0.08));
    const gpuBusy = running('images') ? 22 : running('transcribe') ? 12 : 0;
    temp += (36 + cpu * 0.38 + gpuBusy * 0.5 - temp) * 0.14 + r.between(-0.5, 0.5);
    return { cpu, ram: (ram / RAM_TOTAL) * 100, vram: (vram / VRAM_TOTAL) * 100, temp };
  }

  const nothing: Sample = { cpu: 0, ram: 0, vram: 0, temp: 0 };

  function tick() {
    now++;
    if (power !== 'on') {
      history.push(nothing);
      if (power === 'rebooting' && --bootIn <= 0) boot();
    } else {
      uptime++;
      for (const s of stacks) {
        if (s.wait > 0 && --s.wait === 0) s.state = s.state === 'activating' ? 'active' : 'inactive';
      }
      for (const u of units) {
        if (u.active === 'activating' && now >= u.since) {
          u.active = 'active';
          log('system', `systemd[1]: Started ${u.unit}.`);
        }
      }
      const sample = measure();
      history.push(sample);
      if (running('transcribe')) {
        progress += 0.045;
        if (progress >= 1) {
          progress = 0;
          done++;
        }
      }
      const throttling = tempLevel(sample.temp) !== 'ok';
      if (throttling && !hot) log('throttling', `kernel: thermal: CPU temperature above threshold (${sample.temp.toFixed(0)} °C)`);
      hot = throttling;
    }
    if (history.length > WINDOW) history.shift();
  }

  function boot() {
    power = 'on';
    uptime = 0;
    cpu = 70;
    journal.boots.push(` 0  ${stamp(start + now * 1000)}`);
    for (const u of units) {
      if (!u.enabled) continue;
      u.active = 'activating';
      u.since = now + r.int(1, 7);
    }
    for (const s of stacks) {
      // Stacks that were stopped by hand stay stopped, on-demand ones never start alone.
      if (s.state !== 'active') continue;
      s.state = 'activating';
      s.wait = r.int(3, 8);
    }
  }

  // The last minute is already there when the page opens.
  for (let i = 0; i < WINDOW; i++) tick();

  return {
    units,
    stacks,
    journal,
    history,
    tick,
    get now() {
      return now;
    },
    get power() {
      return power;
    },
    get uptime() {
      return uptime;
    },
    get transcription() {
      return { progress, done, pending: 3 };
    },
    latest: () => history[history.length - 1],

    /** Same rule as the original: start or restart only, never a protected unit or a timer. */
    unitAction(action: 'start' | 'restart', name: string) {
      const u = units.find((x) => x.unit === name);
      if (power !== 'on' || !u || u.protected || u.timer) return false;
      u.active = 'activating';
      u.since = now + 3;
      log('system', `systemd[1]: ${action === 'restart' ? 'Restarting' : 'Starting'} ${u.unit}…`);
      return true;
    },

    stackAction(action: 'start' | 'stop', id: StackId) {
      const s = stacks.find((x) => x.id === id);
      if (power !== 'on' || !s) return false;
      const target = action === 'start' ? 'active' : 'inactive';
      if (s.state === target) return true;
      s.state = action === 'start' ? 'activating' : 'deactivating';
      s.wait = action === 'start' ? 3 : 2;
      if (id === 'transcribe') progress = 0;
      return true;
    },

    reboot() {
      if (power !== 'on') return false;
      power = 'rebooting';
      bootIn = 6;
      return true;
    },
    poweroff() {
      if (power !== 'on') return false;
      power = 'off';
      return true;
    },
    /** Wake-on-LAN from the local network. */
    wake() {
      if (power !== 'off') return;
      power = 'rebooting';
      bootIn = 4;
    },

    disks(): Disk[] {
      return [
        { mount: '/', device: '/dev/nvme0n1p2', fstype: 'ext4', used: 212, total: 930 },
        { mount: '/data', device: '/dev/sda1', fstype: 'ext4', used: 1420, total: 1830 },
      ];
    },

    temps() {
      const t = this.latest().temp;
      return [
        { label: 'Package', chip: 'coretemp', c: t, high: 90 },
        { label: 'Core 0', chip: 'coretemp', c: t ? t - 2 : 0, high: 90 },
        { label: 'Composite', chip: 'nvme', c: t ? 38 + (t - 47) * 0.2 : 0, high: 82 },
        { label: 'GPU', chip: 'gpu', c: t ? t - 6 + (running('images') ? 9 : 0) : 0 },
      ];
    },

    processes() {
      const s = this.latest();
      const list: { pid: number; name: string; user: string; cpu: number; rss: number; cmd: string }[] = [];
      const add = (pid: number, name: string, user: string, share: number, rss: number, cmd: string) =>
        list.push({ pid, name, user, cpu: Math.max(0, share + r.between(-0.3, 0.3)), rss, cmd });
      if (power !== 'on') return list;
      if (running('transcribe')) add(9114, 'worker', 'transcribe', (s.cpu * COST.transcribe.cpu) / 100, 3720, 'python worker.py --model medium');
      if (running('images')) add(9302, 'python', 'studio', (s.cpu * COST.images.cpu) / 100, 6480, 'python main.py --listen');
      if (running('game')) add(1877, 'java', 'game', 14, 3900, 'java -Xmx4G -jar server.jar nogui');
      if (running('cloud')) add(1402, 'apache2', 'www-data', 1.8, 610, 'apache2 -DFOREGROUND');
      if (running('share')) add(1560, 'httpd', 'www-data', 0.4, 180, 'httpd -DFOREGROUND');
      if (on('postgresql')) add(812, 'postgres', 'postgres', 1.6, 640, 'postgres: writer process');
      if (on('models')) add(940, 'models', 'models', 0.6, 410, 'models serve');
      if (on('notes-api')) add(1033, 'node', 'notes', 2.1, 190, 'node api/server.js');
      add(655, 'server-monitor', 'root', 0.9, 44, 'python3 monitor.py');
      add(1, 'systemd', 'root', 0.2, 13, '/sbin/init');
      return list;
    },

    /** Hourly history, sampled once a minute by the original. Temperatures are the average and maximum of the sensors. */
    pastReadings(hours: number) {
      const q = random(seed * 31 + hours);
      const count = 120;
      const nowTemp = this.latest().temp || 40;
      return Array.from({ length: count }, (_, i) => {
        const at = start + now * 1000 - (count - 1 - i) * ((hours * 3_600_000) / (count - 1));
        const hour = new Date(at).getHours();
        const day = hour >= 9 && hour <= 23 ? 1 : 0;
        const spike = q.next() > 0.93 ? q.between(9, 22) : 0;
        const avg = i === count - 1 ? nowTemp - 4 : 40 + day * 6 + q.between(-2, 2) + spike * 0.6;
        const unplugged = i > 70 && i < 84 ? (i - 70) * 3 : i >= 84 && i < 98 ? (98 - i) * 3 : 0;
        return { at, avg, max: i === count - 1 ? nowTemp : avg + 5 + q.between(0, 4) + spike * 0.5, battery: 80 - unplugged };
      });
    },
  };
}

export type Machine = ReturnType<typeof machine>;
