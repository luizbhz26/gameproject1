// Ícones dos itens, com as mesmas ferramentas dos personagens.
import type { HeroId } from '../data';
import { LEGENDARY, type Item, type Slot } from '../gear';
import { Sculptor, as, mat, type Pt } from './body';
import { itemColor } from './dress';
import { Pix, mix } from './pix';

const cache = new Map<string, string>();

export function itemIcon(item: Item): string {
  const key = `${item.slot}:${item.rarity}:${item.hero ?? ''}${item.hero || item.rarity === LEGENDARY ? item.name : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url = draw(item.slot, item.rarity, itemColor(item), item.hero);
  cache.set(key, url);
  return url;
}

type Brush = { art: Sculptor; pix: Pix; metal: ReturnType<typeof mat>; wood: ReturnType<typeof mat>; grip: ReturnType<typeof mat>; color: number };
const pole = ({ art, wood }: Brush) => art.part((p) => art.tube(p, [[-10, -12, 1.2], [6, 9, 1.2]], wood));

/** A arma de cada classe, para o conjunto ser reconhecido na mochila. */
const ARMS: Record<HeroId, (b: Brush) => void> = {
  knight(b) {
    const { art, metal, grip } = b;
    pole(b);
    art.part((p) => { art.flat(p, [[3, 8], [8, 4], [13, 14]], metal.tones[2]); art.flat(p, [[3, 8], [5.5, 6], [13, 14]], metal.tones[4]); });
    art.part((p) => art.tube(p, [[1.6, 7.4, 1.3], [7.4, 3.4, 1.3]], grip));
  },
  priestess({ art, pix, metal, grip, color }) {
    art.part((p) => { for (let i = 0; i < 9; i++) art.dot(p, [-8 + i * 1.3, 13 - i * 1.5], grip.tones[i % 2 ? 4 : 1], 1.5, 1.5); });
    art.part((p) => art.blob(p, 4, -5, 7, metal)); art.part((p) => { art.tube(p, [[-2.6, -3.4, 1.1], [10.4, -3.4, 1.1]], grip); art.tube(p, [[3, 2.4, 1.6], [5, 2.4, 1.6]], grip); });
    for (const x of [0, 4, 8]) art.dot(pix, [x, -6.4], 0xffffff, 1.4, 2.4); art.orb(6, 8, 2, color); art.orb(9, 11, 1.3, color);
  },
  pyromancer({ art, color }) {
    for (const [x, y, r] of [[0, -6, 8], [-3, -1, 6], [3, 0, 5.4], [-1, 5, 4.4], [1, 9, 2.6], [0, 13, 1.2]]) art.orb(x, y, r, color);
    for (const [x, y, r] of [[0, -7, 5.4], [-1, -2, 4], [1, 2.4, 2.2]]) art.orb(x, y, r, 0xffe0a0);
    art.orb(0, -8, 2.8, 0xffffff);
  },
  huntress({ art, pix, metal, grip }) {
    art.part((p) => art.tube(p, [[-9, 12, 0.7], [0, 11, 1.5], [7, 5.4, 1.9], [10, -3, 1.5], [9, -12, 0.7]], metal)); art.part((p) => art.tube(p, [[5.6, 7, 2.2], [8, 4, 2.2]], grip));
    art.line(pix, [-9, 12], [9, -12], 0xe8e0d0); art.line(pix, [-11, -11], [10, 10], 0xd0c0a0, 1.2); art.part((p) => art.flat(p, [[9, 13], [13, 13], [13, 9]], metal.tones[4]));
  },
  necromancer(b) {
    const { art, metal } = b;
    pole(b);
    art.part((p) => { const top: Pt[] = [[8, 11], [1, 13], [-7, 11], [-13, 4]], low: Pt[] = [[-7, 7.6], [0, 8.6], [5, 7]]; art.panel(p, [...top, ...low], metal); for (let i = 0; i < 2; i++) art.line(p, low[i], low[i + 1], 0xffffff); });
  },
  executioner(b) {
    const { art, metal, grip } = b;
    pole(b);
    art.part((p) => { art.panel(p, [[1, 4], [6, 9], [0, 14], [-8, 12], [-10, 4], [-6, -1]], metal); art.line(p, [0, 14], [-8, 12], metal.tones[4], 1.4); art.line(p, [-8, 12], [-10, 4], metal.tones[4], 1.4); art.line(p, [-10, 4], [-6, -1], metal.tones[4], 1.4); });
    art.part((p) => art.blob(p, 4, 6.4, 2.4, grip));
  },
};

function draw(slot: Slot, rarity: number, color: number, hero?: HeroId): string {
  const pix = new Pix(32, 32), art = new Sculptor(pix, 16, 16, 1);
  const metal = mat(rarity === 0 ? 0x77716c : color, true), wood = mat(0x5c4232), grip = mat(0xa8803c, true);
  if (slot === 'weapon' && hero) ARMS[hero]({ art, pix, metal, wood, grip, color });
  else if (slot === 'weapon') {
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
    // Gola e saiote marcam a armadura de classe
    if (hero) { const cloth = as(mat(mix(color, 0x201420, 0.5)), 'weave'); art.part((p) => art.panel(p, [[-5, 10], [0, 7.4], [5, 10], [4, 14], [0, 12.4], [-4, 14]], cloth)); art.part((p) => art.panel(p, [[-6.4, -6], [6.4, -6], [8, -15], [3, -12.6], [0, -15], [-3, -12.6], [-8, -15]], cloth)); }
    if (rarity >= 2) art.part((p) => { art.blob(p, 0, 2, 2.2, mat(color)); art.dot(p, [-0.6, 2.8], 0xffffff); });
    if (rarity >= 3) for (const s of [-1, 1]) art.part((p) => art.tube(p, [[s * 9, 9, 1.6], [s * 13, 14, 0.3]], grip));
  } else {
    const gem = mat(color);
    if (hero) { const ring: [number, number, number][] = []; for (let i = 0; i <= 16; i++) ring.push([Math.cos(i * Math.PI / 8) * 12, Math.sin(i * Math.PI / 8) * 12, 1.2]); art.part((p) => art.tube(p, ring, grip)); }
    if (rarity === LEGENDARY) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; art.line(pix, [Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a) * 14, Math.sin(a) * 14], color); }
    art.part((p) => art.panel(p, [[0, 12], [6, 4], [5, -6], [0, -12], [-5, -6], [-6, 4]], gem));
    art.part((p) => { art.flat(p, [[0, 12], [0, 0], [-6, 4]], gem.tones[4]); art.flat(p, [[0, 0], [6, 4], [5, -6]], gem.tones[1]); art.line(p, [0, 0], [0, -12], gem.tones[0]); });
    art.part((p) => { art.tube(p, [[-6, -3, 1], [0, -5, 1.3], [6, -3, 1]], grip); });
  }
  art.finish(0x08060c, 0xffe8c0);
  return pix.flush().toDataURL();
}
