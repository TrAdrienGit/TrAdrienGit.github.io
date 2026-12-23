import { describe, expect, it } from 'vitest';
import { complete, handle, type BotState } from '../../../demos/arias-bot/bot';
import { makeBan, network } from '../../../demos/arias-bot/data';
import { defaultFilters, disconnect, eligible, findChannel, tagsOf, update } from '../../../demos/arias-bot/network';
import { random } from '../../../demos/_kit/random';

const state = (): BotState => ({ running: true, thread: false, logging: false, codes: [], network: network() });
const send = (s: BotState, text: string, role: 'admin' | 'member' = 'admin') => handle(s, role, 'Visitor', text, random(1).next);
const has = (s: BotState, channel: string, user: string) => findChannel(s.network, channel)!.bans.some((b) => b.user === user);

describe('Arias_bot demo', () => {
  it('tags a ban from its reason and length', () => {
    expect(tagsOf('racism', false, true)).toMatchObject({ permanent: true, commented: true, rascism: true, other: false, trusted: true });
    expect(tagsOf('rude', true, false)).toMatchObject({ timeout: true, permanent: false, other: true });
  });

  it('applies the filters, and ignores categories while bans without comment are accepted', () => {
    const filters = defaultFilters();
    expect(eligible(tagsOf('spam', false, false), filters)).toBe(true);
    expect(eligible(tagsOf('spam', true, false), filters)).toBe(false);
    expect(eligible(tagsOf('spam', false, false), { ...filters, notcommented: false })).toBe(false);
    expect(eligible(tagsOf('spam', false, false), { ...filters, trusted: true })).toBe(false);
  });

  it('shares a new ban with the other channels on !update, never back to its origin', () => {
    const s = state();
    expect(has(s, 'BrumeLive', 'copycat_kev')).toBe(false);
    const out = send(s, '!update');
    expect(out.replies[0].text).toBe('Force update de Arias_bot.');
    expect(out.report!.added).toEqual(['copycat_kev']);
    expect(has(s, 'BrumeLive', 'copycat_kev')).toBe(true);
    expect(out.report!.applied.some((a) => a.channel === a.origin)).toBe(false);
  });

  it('withdraws an account when its channel unbans it', () => {
    const s = state();
    const origin = findChannel(s.network, 'BrumeLive')!;
    origin.bans = origin.bans.filter((b) => b.user !== 'linkdropper');
    expect(update(s.network).removed).toContain('linkdropper');
    expect(has(s, 'AtelierNox', 'linkdropper')).toBe(false);
  });

  it('respects Give-Only and Receive-Only', () => {
    const s = state();
    const nox = findChannel(s.network, 'AtelierNox')!;
    const orage = findChannel(s.network, 'PixelOrage')!;
    nox.receiveOnly = true;
    orage.giveOnly = true;
    orage.bans.push(makeBan('blunt_spoon', 'spam'));
    const report = update(s.network);
    expect(s.network.master.some((m) => m.user === 'copycat_kev')).toBe(false);
    expect(report.applied.some((a) => a.channel === 'PixelOrage')).toBe(false);
    expect(report.added).toContain('blunt_spoon');
  });

  it('reverts and disconnects without touching the manual bans', () => {
    const s = state();
    send(s, '!revert AtelierNox');
    expect(findChannel(s.network, 'AtelierNox')!.bans.map((b) => b.user)).toEqual(['salt_miner', 'copycat_kev']);
    disconnect(s.network, 'BrumeLive');
    expect(findChannel(s.network, 'BrumeLive')).toBeUndefined();
  });

  it('keeps admin commands to admins', () => {
    const s = state();
    expect(send(s, '!stop', 'member').replies).toEqual([]);
    expect(send(s, '!help', 'member').replies[0].text).toBe('Available commands : !help | !code');
    expect(send(s, '!help').replies[0].text).toContain('!revert <name>');
  });

  it('answers !code in private and in the channel', () => {
    const s = state();
    const out = send(s, '!code', 'member');
    expect(out.replies.map((r) => r.to)).toEqual(['dm', 'channel']);
    expect(out.replies[0].text).toMatch(/: [a-z0-9]{20}$/);
    expect(s.codes).toHaveLength(1);
  });

  it('answers the errors and stops answering after !stop', () => {
    const s = state();
    expect(send(s, '!getid nobody').replies[0].text).toBe('Wrong format: !getid <name>');
    expect(send(s, '!ban 4821907').replies[0].text).toBe('User 4821907 banned from the network.');
    expect(s.network.banned).toEqual([4821907]);
    send(s, '!unban 4821907');
    expect(s.network.banned).toEqual([]);
    send(s, '!stop');
    expect(send(s, '!help').replies).toEqual([]);
  });

  it('completes commands according to the role', () => {
    expect(complete('!th', 'admin').map((c) => c.name)).toEqual(['!thread start', '!thread stop']);
    expect(complete('!th', 'member')).toEqual([]);
    expect(complete('hello', 'admin')).toEqual([]);
  });
});
