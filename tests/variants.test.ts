import { describe, expect, it } from 'vitest';
import { LOOKS, isRanged } from '../src/art/looks';
import { vary } from '../src/art/variants';

const common = Object.keys(LOOKS).filter((id) => !id.startsWith('boss') && !/^(knight|priestess|pyromancer|huntress|necromancer|executioner)/.test(id));

describe('variações dos inimigos', () => {
  it('todo inimigo comum tem variações, e a mesma semente repete a mesma figura', () => {
    for (const id of common) {
      const seen = new Set(Array.from({ length: 30 }, (_, i) => { const l = vary(id, LOOKS[id], i / 30); return [l.head, l.weapon, l.cloth.tones[2], l.body.tones[2], l.props?.join()].join('|'); }));
      expect(seen.size, id).toBeGreaterThan(2);
      expect(vary(id, LOOKS[id], 0.4)).toEqual(vary(id, LOOKS[id], 0.4));
    }
  });
  it('o alcance do golpe, o tipo de corpo e o porte continuam os do inimigo', () => {
    for (const id of common) for (let i = 0; i < 60; i++) {
      const l = vary(id, LOOKS[id], i / 60);
      expect(isRanged(l), id).toBe(isRanged(LOOKS[id]));
      expect(l.kind).toBe(LOOKS[id].kind);
      expect(Math.abs(l.scale / LOOKS[id].scale - 1)).toBeLessThan(0.06);
    }
  });
  it('chefes e heróis não mudam', () => {
    for (const id of ['bossKing', 'bossDemon', 'knight', 'huntress:a', 'bossFirst', 'knight:c+']) expect(vary(id, LOOKS[id], 0.3)).toBe(LOOKS[id]);
  });
});
