import { describe, expect, it } from 'vitest';
import { service, STATES, TESTS } from '../../../demos/leagueway-tournament/service';

const player = { uuid: 'p', name: 'Orlo' };

describe('LeagueWay-Tournament demo', () => {
  it('creates tournaments with an empty roster, in the CREATED state', () => {
    const s = service(1);
    const cup = s.createTournament('Cup');
    expect(cup).toMatchObject({ name: 'Cup', state: 'CREATED', players: [] });
    s.createTournament('League');
    expect(s.getAllTournaments().map((t) => t.name)).toEqual(['Cup', 'League']);
  });

  it('takes players in the CREATED state only, even twice the same one', () => {
    const s = service(1);
    const cup = s.createTournament('Cup');
    s.addPlayer(cup.id, player);
    s.addPlayer(cup.id, player);
    expect(cup.players).toHaveLength(2);
    for (const state of STATES.slice(1)) {
      s.setState(cup.id, state);
      expect(() => s.addPlayer(cup.id, player)).toThrow(`Cannot join tournament in state: ${state}`);
    }
  });

  it('accepts any change of state and refuses an unknown tournament', () => {
    const s = service(1);
    const cup = s.createTournament('Cup');
    s.setState(cup.id, 'FINISHED');
    s.setState(cup.id, 'CREATED');
    expect(cup.state).toBe('CREATED');
    expect(() => s.setState('none', 'CREATED')).toThrow('Tournament not found');
  });

  it('replays the two tests of the repository', () => {
    expect(TESTS.map((t) => t.run())).toEqual([true, true]);
  });
});
