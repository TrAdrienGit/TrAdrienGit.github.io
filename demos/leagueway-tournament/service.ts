/** Port of the mod's TournamentService and its model: same states, same checks, same messages, nothing more. */
import { random } from '../_kit/random';

export const STATES = ['CREATED', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'IN_PROGRESS', 'FINISHED', 'CANCELLED'] as const;
export type State = (typeof STATES)[number];

export interface Player { uuid: string; name: string }
export interface Tournament { id: string; name: string; state: State; players: Player[] }

export class ServiceError extends Error {
  constructor(readonly type: 'IllegalArgumentException' | 'IllegalStateException', message: string) {
    super(message);
  }
}

export function service(seed: number) {
  const r = random(seed);
  const hex = (length: number) => Array.from({ length }, () => r.int(0, 15).toString(16)).join('');
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
  const tournaments = new Map<string, Tournament>();

  const find = (id: string) => {
    const tournament = tournaments.get(id);
    if (!tournament) throw new ServiceError('IllegalArgumentException', 'Tournament not found');
    return tournament;
  };

  return {
    uuid,
    createTournament(name: string): Tournament {
      const tournament: Tournament = { id: uuid(), name, state: 'CREATED', players: [] };
      tournaments.set(tournament.id, tournament);
      return tournament;
    },
    getAllTournaments: () => [...tournaments.values()],
    /** Players join a tournament that was just created, and only then. */
    addPlayer(id: string, player: Player) {
      const tournament = find(id);
      if (tournament.state !== 'CREATED') throw new ServiceError('IllegalStateException', `Cannot join tournament in state: ${tournament.state}`);
      tournament.players.push(player);
    },
    /** Any state can follow any other: the service does not check the order. */
    setState(id: string, state: State) {
      find(id).state = state;
    },
  };
}

export type Service = ReturnType<typeof service>;

/** The two JUnit tests of the repository, replayed on a new service. */
export const TESTS: { name: string; run: () => boolean }[] = [
  {
    name: 'shouldCreateTournament',
    run: () => {
      const tournament = service(1).createTournament('Summer Cup');
      return tournament.name === 'Summer Cup' && !!tournament.id && tournament.players.length === 0;
    },
  },
  {
    name: 'shouldAddPlayer',
    run: () => {
      const s = service(2);
      const tournament = s.createTournament('Cup');
      s.addPlayer(tournament.id, { uuid: s.uuid(), name: 'Orlo' });
      return tournament.players.length === 1;
    },
  },
];
