import { describe, expect, it } from 'vitest';
import { measure } from '../dev/balance';
import { HERO_IDS, ULTIMATE } from '../src/data';
import { createGame, newSave, tick } from '../src/engine';

describe('equilíbrio das classes', () => {
  it('nenhum caminho leva o grupo muito mais longe que outro', () => {
    for (const level of [40, 60]) {
      const rows = measure(level, 10), mean = rows.reduce((a, r) => a + r.reach, 0) / rows.length;
      for (const r of rows) expect(Math.abs(r.reach - mean), `${r.id} ${r.path}${r.dogma} nível ${level}`).toBeLessThan(1.7);
    }
  }, 30_000);

  const veteran = (stage: number) => createGame({ ...newSave(), stage, maxStage: stage, pushing: false, levels: Object.fromEntries(HERO_IDS.map((id) => [id, 60])), party: ['knight'],
    talents: { knight: { t1: 1, t2: 1, t3: 1, b1: 1, b2: 1, b3: 1, b6: 1, b4: 1 } } }, () => 0.5);
  const sunAt = (game: ReturnType<typeof createGame>) => game.battle.heroes[0].skills.find((s) => s.skill.cooldown >= ULTIMATE)!;

  it('a recarga segue de uma luta para a outra', () => {
    const game = veteran(5), first = game.battle;
    expect(sunAt(game).ready).toBeGreaterThan(9);
    for (let i = 0; i < 3000 && game.battle === first; i++) tick(game);
    const left = first.heroes[0].skills.find((s) => s.skill.cooldown >= ULTIMATE)!.ready;
    expect(game.battle).not.toBe(first);
    expect(sunAt(game).ready).toBeLessThan(left);
  });
  it('contra um chefe a suprema sai logo', () => {
    expect(sunAt(veteran(10)).ready).toBeLessThan(3);
  });
});
