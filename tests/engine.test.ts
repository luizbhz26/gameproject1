import { describe, expect, it } from 'vitest';
import { BALANCE, HEROES } from '../src/data';
import {
  advance, createGame, isBossStage, levelCost, levelUp, maxAffordable, newSave, setPushing, tick, toggleParty, zoneOf,
} from '../src/engine';
import { parseSave } from '../src/save';

function seeded(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('progressão', () => {
  it('o grupo inicial vence a primeira fase sem ajuda', () => {
    for (let seed = 0; seed < 30; seed++) {
      const game = createGame(newSave(), seeded(seed));
      while (game.battle.phase === 'fight') tick(game);
      expect(game.battle.phase).toBe('victory');
      expect(game.save.stage).toBe(2);
      expect(game.save.gold).toBeGreaterThan(0);
    }
  });

  it('derrota recua uma fase e para de avançar', () => {
    const game = createGame({ ...newSave(), stage: 40, maxStage: 40 }, seeded());
    while (game.battle.phase === 'fight') tick(game);
    expect(game.battle.phase).toBe('defeat');
    expect(game.save).toMatchObject({ stage: 39, maxStage: 40, pushing: false });
    setPushing(game, true);
    expect(game.save.stage).toBe(40);
  });

  it('um jogador ativo encontra um ritmo razoável', () => {
    const game = createGame(newSave(), seeded(7));
    const reached: Record<number, number> = {};
    for (let minute = 1; minute <= 120; minute++) {
      for (let i = 0; i < 6; i++) {
        advance(game, 10);
        for (;;) {
          const id = [...game.save.party].sort((a, b) => game.save.levels[a]! - game.save.levels[b]!)[0];
          if (!levelUp(game, id, 1)) break;
        }
      }
      if (!game.save.pushing) setPushing(game, true);
      reached[minute] = game.save.maxStage;
    }
    if (process.env.PACE) console.log([1, 5, 10, 20, 30, 60, 120].map((m) => `${m}min: fase ${reached[m]}`).join(' | '), game.save.levels);
    expect(reached[5]).toBeGreaterThanOrEqual(5);
    expect(reached[60]).toBeGreaterThan(20);
    expect(reached[120]).toBeLessThan(120);
  });

  it('zonas têm 10 fases, com chefe na última', () => {
    expect(zoneOf(10)).toMatchObject({ step: 10, cycle: 1 });
    expect(zoneOf(11)).toMatchObject({ step: 1, cycle: 1 });
    expect(zoneOf(31).cycle).toBe(2);
    expect(isBossStage(10)).toBe(true);
    expect(isBossStage(11)).toBe(false);
  });
});

describe('grupo e níveis', () => {
  it('cobra o custo certo e recusa sem ouro', () => {
    const game = createGame({ ...newSave(), gold: 100 }, seeded());
    const count = maxAffordable(1, 100);
    expect(levelCost(1, count)).toBeLessThanOrEqual(100);
    expect(levelCost(1, count + 1)).toBeGreaterThan(100);
    expect(levelUp(game, 'knight', count)).toBe(true);
    expect(game.save.gold).toBe(100 - levelCost(1, count));
    expect(levelUp(game, 'knight', 50)).toBe(false);
    expect(levelUp(game, 'executioner', 1)).toBe(false);
  });

  it('desbloqueia heróis pela fase e respeita o limite do grupo', () => {
    const game = createGame({ ...newSave(), stage: 15, maxStage: 15 }, seeded());
    expect(game.save.party).toContain('huntress');
    expect(HEROES.necromancer.unlockStage).toBe(15);
    expect(game.save.levels.necromancer).toBeDefined();
    expect(toggleParty(game, 'necromancer')).toBe(false);
    toggleParty(game, 'pyromancer');
    expect(toggleParty(game, 'necromancer')).toBe(true);
    expect(game.save.party).toHaveLength(4);
  });
});

describe('offline e save', () => {
  it('rende ouro offline, com teto e sem tempo negativo', () => {
    const game = createGame({ ...newSave(), pushing: false }, seeded());
    expect(advance(game, -500)).toEqual({ seconds: 0, gold: 0, stages: 0 });
    const result = advance(game, 1e9);
    expect(result.seconds).toBe(BALANCE.offlineCapSeconds);
    expect(result.gold).toBeGreaterThan(0);
  });

  it('faz ida e volta e rejeita dados inválidos', () => {
    const save = { ...newSave(123), gold: 42 };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
    for (const bad of ['', '{', 'null', '{"version":2}', JSON.stringify({ ...save, gold: null }), JSON.stringify({ ...save, party: ['x'] })]) {
      expect(parseSave(bad)).toBeNull();
    }
  });
});
