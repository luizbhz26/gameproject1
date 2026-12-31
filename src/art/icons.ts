// Ícones dos itens, com as mesmas ferramentas dos personagens.
import { LEGENDARY, type Item, type Slot } from '../gear';
import { Sculptor, mat, type Pt } from './body';
import { itemColor } from './dress';
import { Pix } from './pix';

const cache = new Map<string, string>();

export function itemIcon(item: Item): string {
  const key = `${item.slot}:${item.rarity}:${item.rarity === LEGENDARY ? item.name : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url = draw(item.slot, item.rarity, itemColor(item));
  cache.set(key, url);
  return url;
}

function draw(slot: Slot, rarity: number, color: number): string {
  const pix = new Pix(32, 32), art = new Sculptor(pix, 16, 16, 1);
  const metal = mat(rarity === 0 ? 0x77716c : color, true), wood = mat(0x5c4232), grip = mat(0xa8803c, true);
  if (slot === 'weapon') {
    const c = Math.SQRT1_2;
    const P = (a: number, s: number): Pt => [-9 + (a - s) * c, -9 + (a + s) * c];
    art.part((p) => art.tube(p, [[...P(-3, 0), 1.2], [...P(5, 0), 1.2]], wood));
    art.part((p) => { art.flat(p, [P(6, 2.6), P(24, 2.2), P(28.5, 0), P(6, 0)], metal.tones[3]); art.flat(p, [P(6, 0), P(28.5, 0), P(24, -2.2), P(6, -2.6)], metal.tones[1]); art.line(p, P(7, 2.6), P(24, 2.2), metal.tones[4]); });
    art.part((p) => art.tube(p, [[...P(5.6, -5), 1.2], [...P(6, 0), 1.6], [...P(5.6, 5), 1.2]], grip));
    art.part((p) => art.blob(p, ...P(-4, 0), 2, grip));
    if (rarity >= 3) for (let i = 0; i < 4; i++) art.dot(pix, P(10 + i * 4, 0), 0xffffff);
  } else if (slot === 'armor') {
    art.part((p) => art.panel(p, [[-7, 9], [-3, 8], [0, 6], [3, 8], [7, 9], [8, 2], [6, -4], [6.4, -11], [0, -13], [-6.4, -11], [-6, -4], [-8, 2]], metal));
    for (const s of [-1, 1]) art.part((p) => art.tube(p, [[s * 7.6, 7.5, 4], [s * 10, 4.5, 3]], metal));
    art.part((p) => { art.line(p, [0, 6], [0, -12], metal.tones[4]); art.line(p, [-6, -4], [6, -4], grip.tones[3]); });
    if (rarity >= 2) art.part((p) => { art.blob(p, 0, 2, 2.2, mat(color)); art.dot(p, [-0.6, 2.8], 0xffffff); });
    if (rarity >= 3) for (const s of [-1, 1]) art.part((p) => art.tube(p, [[s * 9, 9, 1.6], [s * 13, 14, 0.3]], grip));
  } else {
    const gem = mat(color);
    if (rarity === LEGENDARY) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; art.line(pix, [Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a) * 14, Math.sin(a) * 14], color); }
    art.part((p) => art.panel(p, [[0, 12], [6, 4], [5, -6], [0, -12], [-5, -6], [-6, 4]], gem));
    art.part((p) => { art.flat(p, [[0, 12], [0, 0], [-6, 4]], gem.tones[4]); art.flat(p, [[0, 0], [6, 4], [5, -6]], gem.tones[1]); art.line(p, [0, 0], [0, -12], gem.tones[0]); });
    art.part((p) => { art.tube(p, [[-6, -3, 1], [0, -5, 1.3], [6, -3, 1]], grip); });
  }
  art.finish(0x08060c, 0xffe8c0);
  return pix.flush().toDataURL();
}
