import { describe, expect, it } from 'vitest';
import { readFeelFrom } from '../src/mixer';
import { FlashLimit, Shake } from '../src/view/impact';

describe('peso dos golpes', () => {
  it('o tremor volta ao repouso e golpes seguidos não o acumulam', () => {
    const s = new Shake();
    let peak = 0, frames = 0;
    s.hit(5); s.update(0.03, 1); s.hit(5);
    do { s.update(1 / 60, 1); peak = Math.max(peak, Math.abs(s.x)); frames++; } while ((s.x || s.y) && frames < 200);
    expect(peak).toBeGreaterThan(2);
    expect(peak).toBeLessThanOrEqual(5);
    expect(frames / 60).toBeLessThan(0.7);
    expect([s.x, s.y].map(Math.abs)).toEqual([0, 0]);
  });
  it('o tremor é contínuo, sem saltos de um quadro para o outro', () => {
    const s = new Shake();
    let last: number | null = null;
    s.hit(7);
    for (let i = 0; i < 60; i++) { s.update(1 / 120, 1); if (last !== null) expect(Math.abs(s.x - last)).toBeLessThan(3.5); last = s.x; }
  });
  it('com força zero a câmera não sai do lugar', () => {
    const s = new Shake();
    s.hit(7); s.update(0.05, 0);
    expect(Math.abs(s.x) + Math.abs(s.y)).toBe(0);
  });
  it('deixa passar três clarões por segundo', () => {
    const f = new FlashLimit();
    expect([0, 0.2, 0.4, 0.6].map((t) => f.allow(0.5, t))).toEqual([0.5, 0.5, 0.5, 0.08]);
    expect(f.allow(0.5, 1.01)).toBe(0.5);
  });
  it('a preferência guardada vale; sem ela, segue o sistema', () => {
    expect(readFeelFrom(null, false)).toEqual({ shake: 1, flash: 1 });
    expect(readFeelFrom(null, true)).toEqual({ shake: 0, flash: 0.2 });
    expect(readFeelFrom('{"shake":0.5,"flash":9}', true)).toEqual({ shake: 0.5, flash: 1 });
    expect(readFeelFrom('lixo', false)).toEqual({ shake: 1, flash: 1 });
  });
});
