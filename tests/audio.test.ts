import { describe, expect, it } from 'vitest';
import { ZONES } from '../src/data';
import { SFX_NAMES, STRUCK, castOf, hitOf, makePlace, makeSfx, makeStruck, variants, type Place } from '../src/audio/samples';
import { SECTIONS, THEMES, composeBar, isBoss, readMelody, type ThemeId } from '../src/audio/score';
import { readMix } from '../src/audio/sound';

const IDS = Object.keys(THEMES) as ThemeId[];
const check = (name: string, data: Float32Array) => {
  let top = 0, power = 0, jump = 0;
  for (let i = 0; i < data.length; i++) { const v = data[i]; if (!Number.isFinite(v)) throw new Error(`${name}: valor inválido em ${i}`); top = Math.max(top, Math.abs(v)); power += v * v; jump = Math.max(jump, Math.abs(v - (data[i - 1] ?? 0))); }
  expect(top, name).toBeLessThanOrEqual(1);
  expect(Math.sqrt(power / data.length), name).toBeGreaterThan(0.004);
  return { top, start: Math.abs(data[0]), end: Math.abs(data[data.length - 1]) };
};

describe('som', () => {
  it('todo efeito e instrumento soa, sem estourar nem estalar nas pontas', () => {
    for (const name of SFX_NAMES) for (let v = 0; v < variants(name); v++) {
      const { start, end } = check(name, makeSfx(name, v));
      expect(start + end, name).toBeLessThan(0.02);
    }
    for (const name of STRUCK) check(name, makeStruck(name));
  }, 30_000);

  it('o ambiente dá a volta sem emenda audível', () => {
    for (const place of ['ramparts', 'swamp', 'cathedral', 'abyss', 'frost', 'grove', 'crypt', 'altar', 'fire'] as Place[]) {
      const data = makePlace(place);
      check(place, data);
      expect(Math.abs(data[0] - data[data.length - 1]), place).toBeLessThan(0.12);
    }
  }, 30_000);

  it('cada zona, chefe e escola de magia tem som próprio', () => {
    for (const { scenery, boss } of ZONES) { expect(THEMES[scenery]).toBeDefined(); expect(THEMES[boss.sprite as ThemeId]).toBeDefined(); }
    for (const fx of ['fire', 'holy', 'dark', 'blade', 'arrow', 'poison', 'bone', 'blood', 'frost', 'storm'] as const) { expect(SFX_NAMES).toContain(castOf(fx)); expect(SFX_NAMES).toContain(hitOf(fx)); }
  });

  it('as melodias fecham os compassos e repousam em notas do acorde', () => {
    for (const id of IDS) for (const part of [0, 1]) {
      const { melody, chords, beats } = THEMES[id], bars = melody[part].split('|'), roots = chords[part].split(' ');
      expect(bars).toHaveLength(8);
      expect(roots).toHaveLength(8);
      bars.forEach((line, i) => {
        const notes = readMelody(line), where = `${id} ${part} compasso ${i + 1}`;
        expect(notes.reduce((s, n) => s + n.long, 0), where).toBe(beats);
        const longest = notes.reduce((a, b) => (b.long > a.long ? b : a));
        const step = (((longest.degree - parseInt(roots[i], 10)) % 7) + 7) % 7;
        expect([0, 2, 4], where).toContain(step);
      });
    }
  });

  it('o arranjo fica na região audível e não lota os músicos', () => {
    for (const id of IDS) for (let bar = 0; bar < SECTIONS * 8 * 2; bar++) for (const rage of isBoss(id) ? [false, true] : [false]) {
      const notes = composeBar(id, bar, rage, -3);
      expect(notes.length).toBeGreaterThan(0);
      expect(notes.length).toBeLessThan(50);
      for (const n of notes) { expect(n.note, `${id} ${bar} ${n.voice}`).toBeGreaterThan(20); expect(n.note, `${id} ${bar} ${n.voice}`).toBeLessThan(100); expect(n.at).toBeLessThan(THEMES[id].beats); expect(n.long).toBeGreaterThan(0); }
      expect(composeBar(id, bar, rage, -3)).toEqual(notes);
    }
  });

  it('preferências estragadas não quebram o som', () => {
    for (const bad of [null, '', '{', 'null', '[]', '{"music":"alto","on":3}']) expect(readMix(bad)).toMatchObject({ on: true, music: 0.6 });
    expect(readMix('{"on":false,"music":9,"effects":0}')).toMatchObject({ on: false, music: 1, effects: 0 });
  });
});
