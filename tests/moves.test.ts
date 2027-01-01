import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/art/arms';
import { LOOKS } from '../src/art/looks';
import { castKeys, deathOf, feralKeys, movesOf, strikeKeys, type Gesture } from '../src/art/moves';
import { keys } from '../src/art/rig';
import { ZONES, BALANCE } from '../src/data';
import { ENTRANCES } from '../src/view/entrances';

const weapons = Object.keys(IDLE) as (keyof typeof IDLE)[];
const turn = (a: number, b: number) => Math.abs(Math.sin((a - b) / 2));

describe('movimentos', () => {
  it('todo gesto sai do repouso e volta a ele, em ordem', () => {
    for (const w of weapons) {
      const clips = [...movesOf(w).map((_, m) => strikeKeys(w, IDLE[w], m)), ...(['raise', 'thrust', 'slam', 'ascend'] as Gesture[]).map((g) => castKeys(w, IDLE[w], g))];
      for (const clip of clips) {
        for (let i = 1; i < clip.length; i++) expect(clip[i][0], w).toBeGreaterThan(clip[i - 1][0]);
        for (const at of [clip[0], clip[clip.length - 1]]) {
          expect(at.slice(1, 3)).toEqual(IDLE[w].slice(0, 2));
          expect(turn(at[3], IDLE[w][2]), w).toBeLessThan(1e-6);
          expect(at[6]).toBe(0);
        }
      }
    }
  });
  it('cada arma tem três golpes diferentes, todos à frente e no chão na hora do dano', () => {
    for (const w of weapons) {
      expect(new Set(movesOf(w)).size, w).toBe(3);
      if (w === 'bow') continue;
      movesOf(w).forEach((_, m) => {
        const [x, , , push, , rise] = keys(0.43, strikeKeys(w, IDLE[w], m));
        expect(x, `${w} ${m}`).toBeGreaterThan(11);
        expect(push, `${w} ${m}`).toBeGreaterThan(3);
        expect(rise, `${w} ${m}`).toBeLessThan(4);
      });
    }
    for (let m = 0; m < 3; m++) expect(keys(0.43, feralKeys(m))[1]).toBeGreaterThan(6);
  });
  it('cada chefe entra a seu modo, as mortes variam, e estão de pé quando a luta começa', () => {
    const bosses = ZONES.map((z) => z.boss.sprite);
    expect(new Set(bosses.map((b) => ENTRANCES[b].kind)).size).toBe(ZONES.length);
    expect(new Set(bosses.map((b) => deathOf(b, true, 0))).size).toBe(4);
    for (const b of bosses) {
      const e = ENTRANCES[b];
      for (const v of Object.values(e.at(e.roar + 0.01, 120))) expect(Math.abs(v), b).toBeLessThan(0.01);
      expect(e.land).toBeLessThanOrEqual(e.roar);
      expect(e.roar + 0.5).toBeLessThan(BALANCE.bossMarchSeconds);
    }
  });
  it('um golpe crítico arremessa quem é comum, nunca um chefe', () => {
    for (const id of Object.keys(LOOKS)) expect(deathOf(id, true, 0) === 'back', id).toBe(!id.startsWith('boss') || id === 'bossDemon');
  });
});
