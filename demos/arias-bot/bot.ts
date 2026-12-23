// What the bot answers to a message, following the order of the tests in the original on_message.
import { findChannel, revert, update, type Network, type Report } from './network';

export type Role = 'admin' | 'member';

export interface BotState {
  running: boolean;
  thread: boolean;
  logging: boolean;
  codes: string[];
  network: Network;
}

export interface Reply {
  to: 'channel' | 'dm';
  text: string;
}

export interface Outcome {
  replies: Reply[];
  log: string[];
  report?: Report;
}

export const COMMANDS = [
  { name: '!update', args: '', admin: true },
  { name: '!help', args: '', admin: false },
  { name: '!code', args: '', admin: false },
  { name: '!getid', args: '<name>', admin: true },
  { name: '!ban', args: '<id>', admin: true },
  { name: '!unban', args: '<id>', admin: true },
  { name: '!revert', args: '<name>', admin: true },
  { name: '!thread start', args: '', admin: true },
  { name: '!thread stop', args: '', admin: true },
  { name: '!log start', args: '', admin: true },
  { name: '!log stop', args: '', admin: true },
  { name: '!stop', args: '', admin: true },
] as const;

/** Completions for what is being typed, restricted to what the role may run. */
export function complete(input: string, role: Role) {
  const typed = input.toLowerCase();
  if (!typed.startsWith('!')) return [];
  return COMMANDS.filter((c) => (role === 'admin' || !c.admin) && c.name.startsWith(typed) && c.name !== typed);
}

const ADMIN_HELP = 'Available commands : !help | !stop | !update | !ban <id> | !unban <id> | !getid <name> | !thread start | !thread stop | !log start | !log stop | !revert <name> | !code';

export function iterationLog(report: Report) {
  return [
    "| It's time for an iteration of the update thread |",
    'Part 1/3',
    ...report.withdrawn.map((w) => `Successfully unban user ${w.user} from channel user ${w.channel}`),
    'Part 2/3',
    ...report.removed.map((u) => `User ${u} remove from Master banlist`),
    ...report.added.map((u) => `Added successfully user ${u} into Master banlist`),
    'Part 3/3',
    ...report.applied.map((a) => `Successfully banned user ${a.user} for the channel user ${a.channel}`),
    '| End of this iteration for the update thread |',
  ];
}

export function handle(state: BotState, role: Role, author: string, text: string, random: () => number): Outcome {
  const out: Outcome = { replies: [], log: [] };
  if (!state.running) return out;
  const say = (line: string) => out.replies.push({ to: 'channel', text: line });
  const { network } = state;

  if (role === 'admin') {
    if (text.startsWith('!help')) {
      say(ADMIN_HELP);
      return out;
    }
    if (text.startsWith('!stop') || text.startsWith('!close')) {
      say('Bot is closing, Bye.');
      out.log.push('Discord bot is closing');
      state.running = state.logging = false;
      return out;
    }
    if (text.startsWith('!update')) {
      say('Force update de Arias_bot.');
      out.report = update(network);
      out.log.push('Forced iteration of the update thread by discord bot', ...iterationLog(out.report));
      return out;
    }
    if (text.startsWith('!ban') || text.startsWith('!unban')) {
      const banning = text.startsWith('!ban');
      const id = text.slice(banning ? 5 : 7).trim();
      if (!/^\d+$/.test(id)) {
        say(`Wrong format: ${banning ? '!ban' : '!unban'} <id>`);
        return out;
      }
      say(`User ${id} ${banning ? 'banned' : 'unbanned'} from the network.`);
      network.banned = network.banned.filter((n) => n !== Number(id));
      if (banning) network.banned.push(Number(id));
      out.log.push(`Member ${id} have been ${banning ? 'banned' : 'unbanned'} from the network for discord bot`);
      return out;
    }
    if (text.startsWith('!getid')) {
      const channel = findChannel(network, text.slice(7));
      if (!channel) say('Wrong format: !getid <name>');
      else {
        say(`User ${channel.name} got this id: ${channel.id}`);
        out.log.push(`Member with id ${channel.id} have the name ${channel.name} from discord bot`);
      }
      return out;
    }
    if (text.startsWith('!log start')) {
      say('Logging ON');
      state.logging = true;
      return out;
    }
    if (text.toLowerCase() === '!log stop') {
      if (state.logging) say('Logging OFF');
      state.logging = false;
      return out;
    }
    if (text.startsWith('!revert')) {
      const channel = findChannel(network, text.slice(8));
      if (!channel) say('Wrong format: !revert <name>');
      else out.log.push(...revert(channel).map((u) => `Successfully unban user ${u} from channel user ${channel.name}`), 'Revert all actions made by Arias_bot');
      return out;
    }
    if (text.startsWith('!thread start') || text.startsWith('!thread stop')) {
      state.thread = text.startsWith('!thread start');
      say(`Thread update Arias_bot ${state.thread ? 'starting' : 'stoping'}`);
      out.log.push(state.thread ? 'Start of the daily update thread' : 'End of the daily update thread');
      return out;
    }
  }

  if (text.startsWith('!code') || text.startsWith('/code')) {
    const letters = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const code = Array.from({ length: 20 }, () => letters[Math.floor(random() * letters.length)]).join('');
    // The original keeps the fifty latest codes.
    state.codes = [...state.codes, code].slice(-50);
    out.replies.push({ to: 'dm', text: `A new code has been generated: ${code}` });
    say(`@${author} A new code has been generated, check your private message`);
    out.log.push(`A new code has been generated : --------- for user ${author}`);
    return out;
  }
  if (text.startsWith('!help')) say('Available commands : !help | !code');
  return out;
}
