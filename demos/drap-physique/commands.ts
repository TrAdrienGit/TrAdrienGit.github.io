/**
 * The command console of the original (command_console.h): same words, same answers. Only the state changes here;
 * the screen reads it afterwards.
 */
import type { Cloth } from '@/bll/cloth/engine';
import { corners, hold, OBJECTS, side, type ObjectKind } from './scene';

export const FEATURES = ['gravity', 'tension', 'collision', 'selfCollision', 'wind', 'grab'] as const;
const SHOWN = ['tissu', ...OBJECTS, 'disk'] as const;
const WIRES = ['tissuWire', 'sphereWire', 'boxWire', 'cylinderWire', 'coneWire', 'diskWire'] as const;
export type Flag = (typeof FEATURES)[number] | (typeof SHOWN)[number] | (typeof WIRES)[number];

export interface State {
  flags: Record<Flag, boolean>;
  paused: boolean;
  cameraPaused: boolean;
  recording: boolean;
}

export function initialState(): State {
  const on: Flag[] = ['gravity', 'tension', 'collision', 'grab', 'tissu', 'sphere', 'disk'];
  const flags = Object.fromEntries([...FEATURES, ...SHOWN, ...WIRES].map((f) => [f, on.includes(f)])) as Record<Flag, boolean>;
  return { flags, paused: false, cameraPaused: false, recording: false };
}

export const activeObjects = (state: State): ObjectKind[] => OBJECTS.filter((kind) => state.flags[kind]);

/** What the screen still has to do after a command. */
export type Effect = 'reset' | 'exit' | 'clearRecords' | 'stopRecording';

export interface Result {
  lines: string[];
  effect?: Effect;
}

export const HELP = [
  'resetPos                    -> Resets the cloth position',
  'lockCorner / unlockCorner   -> Locks or unlocks the corners of the cloth',
  'lockSide / unlockSide       -> Locks or unlocks the borders of the cloth',
  'fixVertex <i> <j>           -> Fixes vertex at position (i, j)',
  'unlockVertex <i> <j>        -> Unlocks vertex at position (i, j)',
  'pause                       -> Toggles simulation pause',
  'pauseCamera                 -> Toggles camera movement pause',
  'startRecording              -> Starts recording the simulation',
  'stopRecording               -> Stops the recording',
  'enable <option>             -> Enables a simulation feature (see below)',
  'disable <option>            -> Disables a simulation feature',
  `  Options: ${FEATURES.join(', ')}`,
  `           ${SHOWN.join(', ')}`,
  `           ${WIRES.join(', ')}`,
  'deleteRecords               -> Erase all files in the recording folder',
  'exit                        -> Exits the simulation',
  'help                        -> Displays this help message',
];

export function run(input: string, state: State, cloth: Cloth): Result {
  const [command = '', target = '', second = ''] = input.trim().split(/\s+/);
  const say = (...lines: string[]): Result => ({ lines });
  switch (command) {
    case '':
      return say();
    case 'resetPos':
      return { lines: ['Tissu reseted'], effect: 'reset' };
    case 'lockCorner':
    case 'unlockCorner':
      hold(cloth, corners(cloth), command === 'lockCorner');
      return say(command === 'lockCorner' ? 'Corner locked' : 'Corner unlocked');
    case 'lockSide':
    case 'unlockSide':
      hold(cloth, side(cloth), command === 'lockSide');
      return say(command === 'lockSide' ? 'Corner locked' : 'Corner unlocked');
    case 'fixVertex':
    case 'unlockVertex': {
      const [i, j] = [Number(target), Number(second)];
      if (!target || !second || Number.isNaN(i) || Number.isNaN(j)) return say(`Usage: ${command} <i> <j>`);
      const [x, y] = [Math.trunc(i), Math.trunc(j)];
      if (x < 0 || y < 0 || x >= cloth.columns || y >= cloth.rows) return say('getIndex: indices (x, y) OOB.');
      hold(cloth, [cloth.index(x, y)], command === 'fixVertex');
      return say();
    }
    case 'pause':
      state.paused = !state.paused;
      return say();
    case 'pauseCamera':
      state.cameraPaused = !state.cameraPaused;
      return say();
    case 'startRecording':
      state.recording = true;
      return say('recording Enabled');
    case 'stopRecording':
      state.recording = false;
      return { lines: ['recording Stopped'], effect: 'stopRecording' };
    case 'deleteRecords':
      return { lines: ['Records succesfully deleted'], effect: 'clearRecords' };
    case 'enable':
    case 'disable': {
      if (!Object.hasOwn(state.flags, target)) return say(`Unknown flag: ${target}`);
      const value = command === 'enable';
      state.flags[target as Flag] = value;
      return say(`${target} set to ${value ? 'enabled' : 'disabled'}`);
    }
    case 'help':
      return say('Available commands:', ...HELP);
    case 'exit':
      return { lines: [], effect: 'exit' };
    default:
      return say(`[Unknown command]: ${command}`);
  }
}
