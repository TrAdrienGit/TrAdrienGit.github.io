// The routes of the original server, answered in memory: same paths, same refusals.
import type { Machine, StackId } from './sim';

export interface Reply {
  method: 'GET' | 'POST';
  url: string;
  status: number;
}

const STACKS: Record<string, StackId> = { cloud: 'cloud', share: 'share', transcribe: 'transcribe', images: 'images', game: 'game' };
export const ROUTE: Record<StackId, string> = { cloud: 'cloud', share: 'share', transcribe: 'transcribe', images: 'images', game: 'game' };

/** `guard` stands for the X-Monitor-Action header: without it, a POST is rejected. */
export function request(server: Machine, method: 'GET' | 'POST', url: string, guard = true): Reply {
  const reply = (status: number): Reply => ({ method, url, status });
  if (server.power !== 'on') return reply(0);
  if (method === 'GET') return reply(200);
  if (!guard) return reply(400);
  const [path, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').slice(1);
  if (parts[0] === 'power') {
    const action = parts[1];
    if (action !== 'reboot' && action !== 'poweroff') return reply(404);
    if (params.get('confirm') !== action) return reply(400);
    server[action]();
    return reply(200);
  }
  const action = parts[1];
  if (parts[0] === 'services') {
    const ok = (action === 'start' || action === 'restart') && server.unitAction(action, params.get('unit') ?? '');
    return reply(ok ? 200 : 403);
  }
  const stack = STACKS[parts[0]];
  if (!stack || (action !== 'start' && action !== 'stop')) return reply(404);
  server.stackAction(action, stack);
  return reply(200);
}
