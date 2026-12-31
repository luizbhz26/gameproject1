// Armas e escudos. Cada arma se desenha ao longo do cabo, a partir da mão.
import { mix } from './pix';
import { darker, mat, type Bone, type Mat, type Pt } from './body';
import { BONE, BROWN, GOLD, IRON, MOSS, RUST, STEEL, STONE, TAN, VOID, WHITE, type Weapon } from './looks';
import { bell, candle, chain, fire, frame, horn, keys, lerp, metalOf, strand, type Kit } from './rig';

/** Mão (x, y), ângulo da arma, avanço do quadril e inclinação do tronco. */
export type Grip = readonly [number, number, number, number, number];

export const IDLE: Record<Weapon, Grip> = {
  sword: [4, 33, 0.62, 0, 0.06], broken: [5, 30, 0.3, 0, 0.1], mace: [5, 32, 0.85, 0, 0.04], greatsword: [5, 36, 1.12, 0, 0.08], axe: [4, 32, 0.78, 0, 0.1],
  cleaver: [-6, 29, 3.95, 0, 0.12], hammer: [10, 37, -1.3, 0, 0.12], gavel: [14, 35, 1.3, 0, 0.02], shovel: [12, 38, -1.42, 0, 0.12], anchor: [-6, 29, 3.92, 0, 0.12], bell: [6, 34, 0.98, 0, 0.08],
  scythe: [12, 38, 1.42, 0, 0.06], spear: [11, 36, 1.5, 0, 0.03], staff: [11, 41, 1.52, 0, 0.03], eye: [11, 41, 1.5, 0, 0], needle: [12, 41, 1.38, 0, 0.04],
  censer: [11, 42, 1.5, 0, 0.02], flame: [14, 36, 1.57, 0, 0.05], bow: [6, 36, 0, 0, 0.05], claws: [9, 33, -0.7, 0, 0.12],
};
const HEAVY = new Set<Weapon>(['greatsword', 'axe', 'cleaver', 'hammer', 'gavel', 'shovel', 'anchor', 'bell']);
export const twoHanded = (w: Weapon) => HEAVY.has(w) || w === 'scythe';

const TAU = Math.PI * 2;
/** O mesmo ângulo, na volta mais próxima da referência: evita que a arma dê piruetas. */
const nearest = (g: Grip, ref: number): Grip => [g[0], g[1], g[2] + Math.round((ref - g[2]) / TAU) * TAU, g[3], g[4]];

/** Antecipação lenta, golpe em poucos quadros, pausa no impacto e recuperação. */
export function strikeKeys(w: Weapon, rest: Grip): (readonly number[])[] {
  const out = nearest(rest, 1.6);
  if (w === 'spear') return [[0, ...out], [0.2, -9, 44, 0.16, -4, -0.12], [0.3, -11, 44, 0.12, -6, -0.18], [0.41, 16, 45, -0.02, 10, 0.36], [0.6, 14, 45, -0.02, 9, 0.32], [1, ...nearest(rest, 0)]];
  if (w === 'claws') return [[0, ...out], [0.2, -8, 58, 1.6, -4, -0.2], [0.3, -10, 61, 1.8, -5, -0.28], [0.43, 17, 40, -0.6, 10, 0.5], [0.62, 11, 28, -1.1, 8, 0.44], [1, ...nearest(rest, -1)]];
  // Fogo: o braço vai atrás da cabeça e arremessa, sem passar na frente do rosto.
  if (w === 'flame') return [[0, ...out], [0.16, -14, 40, 2.2, -3, -0.12], [0.26, -15, 52, 2, -4, -0.2], [0.38, 13, 57, 1, 4, 0.2], [0.6, 17, 46, 0.7, 5, 0.26], [1, ...rest]];
  if (w === 'staff' || w === 'censer' || w === 'eye' || w === 'needle') return [[0, ...out], [0.24, 7, 45, 1.95, -3, -0.12], [0.3, 6, 46, 2, -3, -0.14], [0.4, 16, 48, 0.8, 4, 0.22], [0.62, 16, 47, 0.85, 4, 0.2], [1, ...rest]];
  // Corda: busca a flecha, puxa até o queixo, segura e solta.
  if (w === 'bow') return [[0, ...out], [0.13, 17, 45, 0, 0, 0.02], [0.32, -4, 46, 0, -2, -0.07], [0.41, -5, 46, 0, -2, -0.09], [0.48, -10, 47, 0, -1, -0.03], [0.66, -8, 45, 0, 0, 0], [1, ...rest]];
  const end = nearest(rest, w === 'greatsword' || w === 'gavel' ? 0.6 : -0.6);
  // Peso: sobe devagar, desaba e demora a levantar.
  if (HEAVY.has(w)) return [[0, ...out], [0.2, -8, 55, 2.35, -5, -0.2], [0.31, -7, 59, 2.6, -6, -0.28], [0.38, 6, 62, 1.35, 3, 0.1], [0.44, 16, 38, -0.2, 11, 0.44], [0.5, 15, 34, -0.42, 11, 0.5], [0.66, 14, 33, -0.4, 10, 0.46], [1, ...end]];
  return [[0, ...out], [0.18, -9, 53, 2.4, -4, -0.18], [0.29, -9, 58, 2.75, -5, -0.24], [0.37, 6, 61, 1.3, 3, 0.1], [0.44, 16, 40, -0.14, 10, 0.38], [0.6, 12, 30, -0.6, 9, 0.4], [1, ...end]];
}
export function castKeys(w: Weapon, rest: Grip): (readonly number[])[] {
  if (w === 'bow') return [[0, ...rest], [0.17, 17, 45, 0, 0, 0.02], [0.42, -4, 47, 0, -2, -0.12], [0.53, -5, 47, 0, -2, -0.14], [0.6, -10, 48, 0, -1, -0.06], [0.75, -8, 45, 0, 0, 0], [1, ...rest]];
  return [[0, ...nearest(rest, 1.4)], [0.12, rest[0], rest[1] - 3, nearest(rest, 1.4)[2], -1, 0.12], [0.34, 13, 57, 1.42, -2, -0.14], [0.68, 14, 58, 1.36, -1, -0.08], [1, ...nearest(rest, 1.4)]];
}

export function shield(k: Kit, at: Pt) {
  const { art, look } = k, kind = look.crest ?? 'heater';
  const S = frame([at[0] + 1.6, at[1] + 1], 0.06);
  if (kind === 'tomb') {
    // Lápide arrancada do chão: epitáfio, rachadura e musgo
    const slab: Pt[] = [[-7, -16], [-7.4, 9], [-5, 13.4], [0.4, 15.4], [6, 13.4], [8, 9], [7.6, -15], [2, -16.6]];
    art.part((p) => art.panel(p, slab.map(([x, y]) => S(x + 1.6, y)), darker(STONE, 0.4)));
    art.part((p) => art.panel(p, slab.map(([x, y]) => S(x, y)), STONE));
    art.part((p) => {
      art.line(p, S(0.4, 11), S(0.4, 1), STONE.tones[0], 1.6); art.line(p, S(-3, 7.6), S(4, 7.6), STONE.tones[0], 1.6);
      for (const [y, w] of [[-2.4, 4], [-5, 3], [-7.6, 4]]) for (let x = -w; x <= w; x += 2) art.dot(p, S(x + 0.4, y), STONE.tones[0], 1.2, 1);
      art.line(p, S(7.4, 5), S(4.4, 1), VOID); art.line(p, S(4.4, 1), S(6, -3), VOID); art.line(p, S(-6.6, 8), S(-6.4, -14), STONE.tones[4]);
    });
    art.part((p) => { art.tube(p, [[...S(-6, -14), 1.6], [...S(-2, -15.6), 2], [...S(3, -15.4), 1.2]], MOSS); art.tube(p, [[...S(3, 14), 1], [...S(6.6, 11), 1.4]], MOSS); });
    const [cx, cy] = S(-2.6, 14);
    candle(k, cx, cy, 2.4);
    return;
  }
  const tower = kind === 'tower';
  const base: Pt[] = tower ? [[-7, 13], [0.6, 15], [8, 13], [8, -10], [0.6, -16], [-7, -10]] : [[-6.4, 9.6], [0.6, 11.4], [7.2, 9.6], [7, 0], [4.6, -7], [0.6, -12.4], [-3.8, -7], [-6.4, 0]];
  const shape = (s: number): Pt[] => base.map(([x, y]) => S(x * s, y * s));
  art.part((p) => art.panel(p, shape(1), look.body));
  art.part((p) => art.panel(p, shape(0.78), look.cloth));
  if (tower) art.part((p) => { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; art.line(p, S(0.6 + Math.cos(a) * 3, 2 + Math.sin(a) * 3), S(0.6 + Math.cos(a) * (i % 2 ? 4.4 : 6), 2 + Math.sin(a) * (i % 2 ? 4.4 : 6)), look.trim.tones[3]); } art.line(p, S(0.6, -4), S(0.6, -11), look.trim.tones[2], 1.4); });
  else art.part((p) => { art.line(p, S(0.4, 8.4), S(0.4, -8.4), look.trim.tones[3], 1.4); art.line(p, S(-4.4, 3), S(5, 3), look.trim.tones[3], 1.4); });
  art.part((p) => art.blob(p, ...S(0.6, tower ? 2 : 3), 2.3, look.trim));
  // Marcas de batalha
  art.part((p) => { art.line(p, S(2.6, 8.6), S(5.4, 5), look.body.tones[4]); art.line(p, S(3.4, 8.8), S(6, 5.4), VOID); art.line(p, S(-4.6, -1), S(-1.8, -4), look.body.tones[0]); });
}

/** Desenha a arma e devolve o ponto que brilha. */
export function weapon(k: Kit, hand: Pt, angle: number): Pt {
  const { art, pix, look, t } = k;
  const c = Math.cos(angle), n = Math.sin(angle);
  /** `along` segue o cabo; `side` é a perpendicular. */
  const P = (along: number, side = 0): Pt => [hand[0] + c * along - n * side, hand[1] + n * along + c * side];
  const m = look.blade, metal = metalOf(look.trim), wood = darker(BROWN, 0.1), flare = look.flare ?? look.glow;
  const pole = (from: number, to: number, r: number, w: Mat = wood) => art.part((p) => { art.tube(p, [[...P(from), r], [...P(to), r]], w); for (let a = -2; a <= 3; a += 2.4) art.line(p, P(a, -r), P(a + 1, r), w.tones[0]); });
  /** Inscrições acesas ao longo da arma. */
  const runes = (from: number, to: number, side = 0) => {
    if (!look.runes) return;
    for (let a = from, i = 0; a <= to; a += 3, i++) art.dot(pix, P(a, side + (i % 2 ? 0.7 : -0.7)), Math.sin(t * 4 - i) > 0.2 ? 0xffffff : flare, 1.2, 1.2);
  };
  switch (look.weapon) {
    case 'sword':
    case 'broken':
    case 'greatsword': {
      const big = look.weapon === 'greatsword', stub = look.weapon === 'broken';
      const len = big ? 43 : stub ? 20 : 30, w = big ? 3.1 : 1.9, guard = big ? w + 3.6 : w + 3;
      pole(big ? -8 : -4, 2, 1);
      art.part((p) => {
        const top: Pt[] = stub ? [P(len, w * 0.9), P(len - 3, 0)] : [P(len - 5, w * 0.8), P(len, 0)], low: Pt[] = stub ? [P(len - 3, 0), P(len - 1.4, -w * 0.7)] : [P(len, 0), P(len - 5, -w * 0.8)];
        art.flat(p, [P(3, w), ...top, P(3, 0)], m.tones[3]);
        art.flat(p, [P(3, 0), ...low, P(3, -w)], m.tones[1]);
        art.line(p, P(4, w), P(len - 5, w * 0.8), m.tones[4]);
        if (big) { art.line(p, P(4), P(len * 0.72), m.tones[0], 1.4); art.line(p, P(4, 0.8), P(len * 0.72, 0.8), m.tones[2]); }
        // Dentes no fio
        if (m === RUST || stub) for (const a of [9, 15, 26, 33]) if (a < len - 3) { art.dot(p, P(a, -w), VOID, 1.4, 1.4); art.dot(p, P(a + 2, w * 0.4), m.tones[0], 1.4); }
        if (look.flare !== undefined) art.line(p, P(5), P(len - 7), look.flare);
      });
      if (look.head === 'pyre') {
        // Lâmina em brasa
        art.line(pix, P(5), P(len - 4), 0xffe080, 1.2); art.line(pix, P(5, -1.2), P(len - 6, -1.2), flare);
        for (let i = 0; i < 7; i++) { const q = P(8 + i * 5, 0); fire(k, q[0], q[1], 6 + (i % 3) * 2, flare, 4); }
      }
      runes(7, len - 8);
      art.part((p) => art.tube(p, [[...P(big ? 4.4 : 2.4, -guard), 0.9], [...P(2.6), 1.6], [...P(big ? 4.4 : 2.4, guard), 0.9]], metal));
      art.part((p) => art.blob(p, ...P(big ? -8.6 : -5), 1.7, metal));
      if (big) art.part((p) => art.dot(p, P(2.6), flare, 1.3, 1.3));
      return P(len - 8);
    }
    case 'mace': {
      pole(-5, 15, 1.1);
      art.part((p) => art.tube(p, [[...P(15), 3], [...P(21), 4.4], [...P(24), 3.8]], m));
      for (const s of [-1, 1]) for (const a of [17, 21.5]) art.part((p) => art.panel(p, [P(a - 1.6, s * 3), P(a + 1.6, s * 3), P(a + 0.4, s * 6.4)], m));
      art.part((p) => { art.panel(p, [P(24, -1.8), P(24, 1.8), P(28.6, 0)], m); art.line(p, P(16, 0), P(24, 0), m.tones[0]); art.line(p, P(20, -3), P(20, 3), m.tones[0]); });
      art.part((p) => { art.tube(p, [[...P(12), 1.8], [...P(14), 2]], GOLD); art.blob(p, ...P(-5.4), 1.7, GOLD); });
      if (look.flare !== undefined) art.line(pix, P(17), P(26), look.flare);
      runes(16, 25);
      return P(21);
    }
    case 'axe': {
      pole(-12, 28, 1.2);
      art.part((p) => {
        art.panel(p, [P(16, -1), P(13, -8), P(9.6, -12.4), P(16, -15.6), P(24, -15.6), P(31.4, -12), P(27.4, -7), P(24.5, -1)], m);
        art.line(p, P(9.6, -12.4), P(16, -15.6), m.tones[4]); art.line(p, P(16, -15.6), P(24, -15.6), m.tones[4]); art.line(p, P(24, -15.6), P(31.4, -12), m.tones[4]);
        art.line(p, P(13, -11.4), P(17, -13.6), m.tones[1]); art.line(p, P(17, -13.6), P(28, -11.4), m.tones[1]);
        art.dot(p, P(20.4, -5), VOID, 1.8, 1.8);
      });
      art.part((p) => art.panel(p, [P(18, 1), P(17, 5), P(20.4, 10), P(23.6, 5), P(23, 1)], m));
      art.part((p) => { art.tube(p, [[...P(16.5), 1.9], [...P(24.5), 1.9]], metal); art.blob(p, ...P(-12), 1.7, metal); });
      if (look.head === 'tyrant') { art.line(pix, P(12, -10), P(28, -10), look.glow, 1.2); for (let i = 0; i < 4; i++) { const q = P(13 + i * 5, -12); fire(k, q[0], q[1], 7 + k.rage * 5, look.glow, 4); } }
      if (look.flare !== undefined) art.line(pix, P(15, -9), P(26, -9), look.flare);
      runes(14, 27, -6);
      return P(21, -8);
    }
    case 'cleaver': {
      // Cutelo de açougue do tamanho de um homem, com fio serrilhado
      pole(-9, 9, 1.3);
      const teeth: Pt[] = [];
      for (let i = 0; i <= 10; i++) teeth.push(P(36 - i * 2.7, (i % 2 ? -6.6 : -9) + i * 0.16));
      art.part((p) => { art.panel(p, [P(8, 1.6), P(34, 3), P(38.6, 0), ...teeth, P(8, -4)], m); art.line(p, P(9, 1.4), P(34, 2.8), m.tones[4], 1.2); art.line(p, P(10, -4), P(35, -5), m.tones[1]); art.dot(p, P(32, -0.6), VOID, 2.4, 2.4); });
      art.part((p) => { art.flat(p, [P(18, -7), P(20, -2), P(25, -3.6), P(28, 0), P(33, -2), P(35, -6)], 0xa01c26); art.line(p, P(19, -7), P(34, -6.4), 0xc8303a); art.line(p, P(12, -3), P(14, -7), 0xa01c26, 1.3); });
      art.part((p) => { art.tube(p, [[...P(8, -4), 1.3], [...P(8, 1.6), 1.3]], metal); art.blob(p, ...P(-9.6), 1.8, metal); });
      if (look.flare !== undefined) art.line(pix, P(11, 0), P(31, 0.6), look.flare);
      runes(12, 30, -1.6);
      return P(28, -4);
    }
    case 'hammer':
    case 'gavel': {
      const law = look.weapon === 'gavel', w = law ? 9.6 : 7.6, d = law ? 5 : 4.4, at = 28;
      pole(-11, at + 5, 1.25);
      art.part((p) => art.panel(p, [P(at - d, -w), P(at - d, w), P(at + d, w), P(at + d, -w)], m, () => 0.2));
      art.part((p) => { for (const s of [-1, 1]) { art.panel(p, [P(at - d - 1, s * w), P(at + d + 1, s * w), P(at + d + 1, s * (w - 2.8)), P(at - d - 1, s * (w - 2.8))], law ? IRON : look.trim, () => 0.3); } });
      art.part((p) => { art.tube(p, [[...P(at - d - 1.4), 2], [...P(at + d + 1.4), 2]], metal); if (law) { art.line(p, P(at, -4.6), P(at, 4.6), VOID); art.line(p, P(at - 2.4, -4), P(at + 2.4, -4), VOID); art.line(p, P(at - 2.4, 4), P(at + 2.4, 4), VOID); } });
      if (!law) art.line(pix, P(at - 2.4, -w - 0.4), P(at + 2.4, -w - 0.4), flare, 1.6);
      if (look.flare !== undefined) art.line(pix, P(at + d, -w + 1), P(at + d, w - 1), look.flare);
      runes(5, at - 8);
      return P(at, -w);
    }
    case 'shovel':
      pole(-14, 28, 1.2);
      art.part((p) => art.tube(p, [[...P(-14, -3), 1.1], [...P(-14, 3), 1.1]], wood));
      art.part((p) => { art.panel(p, [P(26, -5.6), P(26, 5.6), P(35, 5.8), P(41, 0), P(35, -5.8)], m); art.line(p, P(27, 0), P(37, 0), m.tones[0]); art.line(p, P(35, 5.6), P(41, 0), m.tones[4], 1.2); art.line(p, P(41, 0), P(35, -5.6), m.tones[4], 1.2); });
      art.part((p) => { art.tube(p, [[...P(22), 1.6], [...P(28), 1.7]], look.trim); art.tube(p, [[...P(34, -3), 1.6], [...P(38, 0), 1.8], [...P(35, 3), 1.4]], BROWN); });
      return P(34);
    case 'anchor': {
      // Âncora arrancada do fundo, com craca e corrente
      pole(-7, 30, 1.7, m);
      const arm: Bone[] = [];
      for (let i = 0; i <= 8; i++) { const a = -1.25 + (i / 8) * 2.5; arm.push([...P(20 + Math.cos(a) * 14, Math.sin(a) * 14), 2.4 - Math.abs(i - 4) * 0.2]); }
      art.part((p) => art.tube(p, arm, m));
      for (const s of [-1, 1]) art.part((p) => art.panel(p, [P(27, s * 9), P(20.6, s * 16.6), P(20, s * 9.6)], m));
      art.part((p) => { art.tube(p, [[...P(5, -6), 1.4], [...P(5, 6), 1.4]], wood); });
      chain(k, P(-7), [P(-7)[0] + 5, P(-7)[1] - 13], -1);
      art.part((p) => { art.tube(p, [[...P(32, -4), 1.6], [...P(35, 0), 1.8], [...P(31, 5), 1.4]], MOSS); for (const [a, s] of [[14, 0.6], [18, -0.6], [24, 0.4]]) { art.dot(p, P(a, s), BONE.tones[4], 1.6, 1.6); art.dot(p, P(a, s), VOID); } });
      strand(k, P(22), 9, 1.1, MOSS, 1); strand(k, P(27, 9), 7, 0.9, look.cloth, 3);
      return P(33);
    }
    case 'bell': {
      pole(-20, 26, 1.4);
      art.part((p) => { art.tube(p, [[...P(25), 1.7], [...P(26, -7), 1.4]], IRON); art.line(p, P(18, -0.6), P(25, -6), IRON.tones[3]); });
      const hang = P(26, -7), top: Pt = [hang[0], Math.max(hang[1], 26)], swing = Math.sin(t * 2.4 + 0.8) * 0.16 + k.lag * 0.05 + k.walk * 0.4 - c * 0.12;
      chain(k, hang, [top[0] - swing * 4, top[1] - 4], 0);
      bell(k, [top[0] - swing * 4, top[1] - 4], swing, 1.5, m);
      return [top[0] - swing * 10, top[1] - 14];
    }
    case 'spear':
      // Alabarda da guarda
      pole(-24, 34, 1.05);
      art.part((p) => { art.flat(p, [P(32, 0), P(35, 2), P(46, 0)], STEEL.tones[4]); art.flat(p, [P(32, 0), P(35, -2), P(46, 0)], STEEL.tones[2]); });
      art.part((p) => { art.panel(p, [P(26, -1), P(24, -7), P(28, -9), P(34, -7), P(32, -1)], m); art.line(p, P(24, -7), P(28, -9), m.tones[4]); art.line(p, P(28, -9), P(34, -7), m.tones[4]); art.panel(p, [P(28, 1), P(29, 6), P(32, 1)], m); });
      art.part((p) => art.tube(p, [[...P(25), 1.6], [...P(33), 1.6]], look.trim));
      strand(k, P(23), 7, 1.1, look.cloth, 1, 0.8);
      return P(38);
    case 'scythe': {
      pole(-30, 27, 1.1);
      art.part((p) => {
        const outer: Pt[] = [], inner: Pt[] = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12; outer.push(P(28.6 + Math.sin(u * 2.2) * 5.4 - u * u * 13, -u * 28)); inner.push(P(23.4 + Math.sin(u * 2.2) * 4 - u * u * 8, -u * 27.6)); }
        art.panel(p, [...outer, ...inner.slice().reverse()], m);
        for (let i = 0; i < 12; i++) art.line(p, inner[i], inner[i + 1], look.flare ?? m.tones[4]);
        // Lâmina de vértebras
        if (look.head === 'ribs') for (let i = 2; i < 11; i += 2) art.line(p, inner[i], outer[i], BONE.tones[0]);
      });
      runes(8, 20);
      art.part((p) => art.tube(p, [[...P(21), 1.7], [...P(28), 2]], look.trim));
      art.part((p) => art.panel(p, [P(27, 1), P(31, 5), P(24, 3)], look.trim));
      strand(k, P(19), 9, 1.1, look.cloth, 2, 0.8);
      return P(24, -14);
    }
    case 'staff':
      pole(-34, 21, 1.1, m === STEEL ? wood : m);
      // Galhos retorcidos que prendem a luz
      horn(k, frame(P(19), Math.PI / 2 - angle), [0, 0], [3, 13], -3.4, 1.4, look.trim); horn(k, frame(P(19), Math.PI / 2 - angle), [0, 0], [-3, 12], 3.4, 1.4, look.trim);
      art.part((p) => { art.tube(p, [[...P(26), 2.6]], mat(flare)); art.dot(p, P(26.6, 0.6), 0xffffff, 1.2, 1.2); });
      if (look.hunch > 0.3) { art.part((p) => art.line(p, P(18), [P(18)[0] + 4, P(18)[1] - 3], wood.tones[3])); strand(k, [P(18)[0] + 4, P(18)[1] - 3], 7, 0.6, BONE, 0, 1.6); }
      runes(5, 18);
      return P(26);
    case 'eye': {
      // Báculo cujo olho gira sozinho
      pole(-34, 18, 1, metal);
      const o = P(26), R = frame(o, 0);
      art.part((p) => { const ring: Bone[] = []; for (let i = 0; i <= 14; i++) { const a = angle + Math.PI + (i / 14 - 0.5) * 5; ring.push([...R(Math.cos(a) * 7, Math.sin(a) * 7), 1 - Math.abs(i - 7) * 0.07]); } art.tube(p, ring, metal); });
      art.part((p) => art.blob(p, ...o, 4.2, WHITE));
      const look2 = Math.sin(t * 0.9) * 1.2;
      art.part((p) => { art.blob(p, o[0] + 0.9 + look2, o[1] - 0.2, 2.3, mat(flare)); art.dot(p, [o[0] + 1 + look2, o[1] + 1], VOID, 1.2, 2.4); art.dot(p, [o[0] - 1.4, o[1] + 2], 0xffffff); art.line(p, R(-3.4, 1), R(-1.6, 0), 0x9a3038); });
      runes(5, 16);
      return o;
    }
    case 'needle': {
      // Agulha de tear, com o fio ainda preso
      art.part((p) => { art.tube(p, [[...P(-26), 0.4], [...P(6), 1.3], [...P(24), 1.7], [...P(31), 1]], look.trim); art.line(p, P(-20, 0.4), P(20, 0.8), look.trim.tones[4]); art.flat(p, [P(21, 0.8), P(28, 0.8), P(28, -0.6), P(21, -0.6)], VOID); });
      let last = P(24);
      for (let i = 1; i <= 9; i++) { const u = i / 9, q: Pt = [P(24)[0] - u * 14 - k.lag * u - k.walk * u * 8, P(24)[1] - 4 - u * 20 + Math.sin(t * 2 + u * 7) * 4 * u]; art.line(pix, last, q, i % 2 ? flare : mix(flare, 0xffffff, 0.4)); last = q; }
      art.orb(...P(31), 2.4, flare); art.orb(...P(31), 1.2, 0xffffff);
      runes(4, 18);
      return P(31);
    }
    case 'censer': {
      pole(-30, 20, 1, look.trim);
      art.part((p) => { art.tube(p, [[...P(20), 1], [...P(24, -2), 1], [...P(23, -6), 0.8]], look.trim); art.line(p, P(18, -2.4), P(18, 2.4), look.trim.tones[4], 1.3); art.line(p, P(15), P(24), look.trim.tones[4], 1.3); });
      const top = P(23, -6), sway = Math.sin(t * 2.4) * 2.6 - c * 3 - k.lag * 0.9;
      const x = top[0] + sway, y = top[1] - 11;
      art.part((p) => { art.line(p, top, [x - 1.6, y + 3], look.trim.tones[1]); art.line(p, top, [x + 1.4, y + 3], look.trim.tones[4]); });
      art.part((p) => { art.tube(p, [[x, y + 2.4, 1.6], [x, y - 1, 3.6], [x, y - 3.6, 1.8]], look.trim); art.dot(p, [x - 2, y], flare, 4, 1.2); art.dot(p, [x - 1, y - 1.8], flare, 2, 1); art.dot(p, [x - 0.4, y - 0.4], 0xfff6d0, 1.4, 1); });
      runes(5, 18);
      for (let i = 0; i < 6; i++) { const u = (t * 0.45 + i / 6) % 1; art.dot(pix, [x + Math.sin(t * 2 + i * 2) * 3 * u - k.lag * u, y + 4 + u * 14], WHITE.tones[u < 0.5 ? 2 : 1], u < 0.5 ? 2 : 1, 1); }
      return [x, y];
    }
    case 'flame': {
      const [fx, fy] = P(4);
      fire(k, fx, fy - 1, look.head === 'ember' ? 19 : 15, look.flare ?? look.glow, 9);
      return [fx, fy + 4];
    }
    case 'claws':
      for (const s of [-1.8, 0, 1.8]) art.part((p) => art.tube(p, [[...P(1.6, s), 1], [...P(5.5, s * 1.5), 0.8], [...P(9.4, s * 1.3 - 1.6), 0.35]], BONE));
      return P(6);
    case 'bow': return hand;
  }
}

/** Arco de uma arma de corda. Devolve a ponta da flecha; a mão do arco é desenhada por quem chama. */
export function bow(k: Kit, grip: Pt, hand: Pt, attack: number, cast: number): Pt {
  const { art, pix, look } = k;
  const pull = attack >= 0 ? keys(attack, [[0, 0], [0.12, 0], [0.32, 1], [0.41, 1], [0.44, 0], [1, 0]])[0] : cast >= 0 ? keys(cast, [[0, 0], [0.16, 0], [0.44, 1], [0.52, 1], [0.55, 0], [1, 0]])[0] : 0;
  const aiming = (attack >= 0 && attack < 0.75) || (cast >= 0 && cast < 0.8);
  // A corda vibra depois do disparo
  const hum = aiming && pull === 0 ? Math.sin(k.t * 60) * 0.7 : 0;
  const B = frame(grip, aiming ? 0 : 0.42);
  const limb = (dir: number): Bone[] => Array.from({ length: 7 }, (_, i) => { const u = i / 6; return [...B(1.2 - u * u * (6 + pull * 4) + (u > 0.9 ? 1.8 : 0), dir * u * (22.5 - pull * 2)), 1.45 - u * 0.75] as Bone; });
  const up = limb(1), down = limb(-1);
  art.part((p) => { art.tube(p, up, look.blade); art.tube(p, down, look.blade); });
  art.part((p) => { for (const l of [up, down]) for (const i of [2, 4]) art.line(p, [l[i][0] - 1.4, l[i][1]], [l[i][0] + 1.2, l[i][1]], metalOf(look.trim).tones[3]); });
  // Espinhos no arco de osso
  if (look.head === 'antlers') for (const l of [up, down]) for (const i of [2, 4]) art.part((p) => art.tube(p, [[l[i][0], l[i][1], 0.9], [l[i][0] + 3.6, l[i][1] + (l === up ? 1.6 : -1.6), 0.3]], BONE));
  if (look.flare !== undefined) for (const l of [up, down]) for (const i of look.runes ? [2, 3, 4, 5] : [3, 5]) art.dot(pix, [l[i][0], l[i][1]], look.flare, 1.4, 1.4);
  art.part((p) => art.tube(p, [[...B(1.2, 2.4), 1.6], [...B(1.2, -2.4), 1.6]], darker(BROWN, 0.2)));
  const a: Pt = [up[6][0], up[6][1]], b: Pt = [down[6][0], down[6][1]];
  if (aiming && pull > 0.02) {
    // A corda e a mão recuam até o rosto
    const nock: Pt = [lerp(a[0], hand[0] + 1, pull), grip[1]];
    art.line(pix, a, nock, 0xd0c8b8); art.line(pix, b, nock, 0xd0c8b8);
    const head = grip[0] + 11;
    art.part((p) => { art.line(p, nock, [head - 4, grip[1]], TAN.tones[4]); art.flat(p, [[head - 5, grip[1] + 2], [head, grip[1]], [head - 5, grip[1] - 2]], look.flare ?? look.glow); art.line(p, [nock[0] + 1, grip[1] + 1.4], [nock[0] + 4, grip[1] + 1.4], look.cloth.tones[4]); });
  } else { const mid: Pt = [(a[0] + b[0]) / 2 + hum, (a[1] + b[1]) / 2]; art.line(pix, a, mid, 0xd0c8b8); art.line(pix, mid, b, 0xd0c8b8); }
  return [grip[0] + 6, grip[1]];
}
