// Geometria do esqueleto, contexto do quadro e miudezas usadas por trajes e armas.
import { Pix, mix, type Color } from './pix';
import { Sculptor, darker, type Bone, type Mat, type Pt } from './body';
import { BONE, BROWN, GOLD, IRON, VOID, WHITE, type Look } from './looks';

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (a: Pt, b: Pt, u: number): Pt => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];

/** Interpola listas de valores entre instantes: [instante, ...valores]. */
export function keys(t: number, frames: readonly (readonly number[])[]): number[] {
  let i = 1;
  while (i < frames.length - 1 && t > frames[i][0]) i++;
  const a = frames[i - 1], b = frames[i], u = ease((t - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, k) => lerp(v, b[k + 1], u));
}

/** Meio de um membro de dois segmentos. `bend` 1 dobra como cotovelo; -1, como joelho. */
export function joint(a: Pt, b: Pt, l1: number, l2: number, bend: number): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], full = Math.hypot(dx, dy) || 1, d = Math.min(full, l1 + l2 - 0.01) || 1e-6;
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const ux = dx / full, uy = dy / full;
  return [a[0] + ux * along + uy * off, a[1] + uy * along - ux * off];
}
/** Limita o alvo ao alcance do membro. */
export function reach(a: Pt, b: Pt, max: number): Pt {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return d <= max ? b : [a[0] + ((b[0] - a[0]) * max) / d, a[1] + ((b[1] - a[1]) * max) / d];
}
/** Sistema de coordenadas local: origem e inclinação para a frente. */
export const frame = (o: Pt, lean: number) => {
  const c = Math.cos(lean), s = Math.sin(lean);
  return (x: number, y: number): Pt => [o[0] + x * c + y * s, o[1] + y * c - x * s];
};
export type Frame = ReturnType<typeof frame>;

/** O que cada peça precisa saber sobre o quadro atual. */
export interface Kit {
  art: Sculptor; pix: Pix; look: Look;
  t: number; walk: number;
  /** Atraso do que pende: positivo quando o corpo avança e o tecido fica para trás. */
  lag: number;
  rage: number;
}
/** Articulações do quadro atual. */
export interface Joints { C: Frame; T: Frame; H: Frame; near: Pt; far: Pt; hand: Pt; farHand: Pt; pelvis: Pt }

/** Chama: do halo ao miolo claro. `size` é a altura. */
export function fire(k: Kit, x: number, y: number, size: number, tint: Color = k.look.glow, n = 6) {
  // Fogo de almas clareia para o branco, não para o amarelo
  const pale = ((tint >> 16) & 255) > (tint & 255) + 40 ? 0xfff0a0 : 0xe8f6ff;
  const turn = (k.t * 1.7 + x * 0.13) % 1;
  for (let i = n - 1; i >= 0; i--) {
    const u = (turn + i) / n;
    const c = u < 0.45 ? mix(tint, pale, 0.4) : u < 0.78 ? tint : mix(tint, 0x401828, 0.4);
    k.art.orb(x + Math.sin(k.t * 9 + i * 2.1 + x) * size * 0.13 * (0.4 + u) - k.lag * u * 0.5 - k.walk * u * size * 0.4, y + u * size, size * 0.27 * (1 - u * 0.82), c);
  }
  // Miolo quase branco, só na base
  k.art.orb(x, y + size * 0.05, size * 0.15, mix(tint, 0xfffce0, 0.8));
  k.art.orb(x + Math.sin(k.t * 9 + x) * size * 0.05, y + size * 0.24, size * 0.09, mix(tint, 0xfffce0, 0.7));
}

export function skull(k: Kit, x: number, y: number, r: number, m: Mat = BONE) {
  const { art } = k;
  art.part((p) => { art.tube(p, [[x + r * 0.35, y - r * 0.75, r * 0.6]], m); art.blob(p, x, y, r, m); });
  art.part((p) => { art.dot(p, [x + r * 0.05, y], VOID, r * 0.45, r * 0.5); art.dot(p, [x + r * 0.8, y], VOID, r * 0.35, r * 0.5); });
}

/** Corrente entre dois pontos, com barriga. */
export function chain(k: Kit, a: Pt, b: Pt, sag: number, m: Mat = IRON) {
  const { art } = k, n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4));
  art.part((p) => { for (let i = 0; i <= n; i++) { const u = i / n; art.dot(p, [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag], m.tones[i % 2 ? 4 : 1], 1.2, 1.2); } });
}

/** Algo que pende e balança: corda, alga, trança. Devolve a ponta. */
export function strand(k: Kit, at: Pt, len: number, r: number, m: Mat, phase = 0, tip = 0.3): Pt {
  const n = 4, bones: Bone[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    bones.push([at[0] - (k.lag * 0.9 + k.walk * len * 0.5) * u * u + Math.sin(k.t * 2.4 - u * 2.6 + phase) * u * (0.6 + len * 0.05), at[1] - len * u * (1 - k.walk * 0.2), lerp(r, tip, u)]);
  }
  k.art.part((p) => k.art.tube(p, bones, m));
  return [bones[n][0], bones[n][1]];
}

export function candle(k: Kit, x: number, y: number, h: number) {
  const { art } = k;
  art.part((p) => { art.tube(p, [[x, y, 1.1], [x, y + h, 0.9]], WHITE); art.dot(p, [x - 0.8, y + h * 0.6], WHITE.tones[4], 1, h * 0.6); });
  fire(k, x, y + h + 0.8, 4.4, 0xff9a30, 4);
}

/** Pena que parte de `a` na direção `angle`. */
export function feather(k: Kit, a: Pt, angle: number, len: number, w: number, m: Mat) {
  const c = Math.cos(angle), s = Math.sin(angle);
  k.art.part((p) => k.art.tube(p, [[a[0], a[1], w * 0.8], [a[0] + c * len * 0.6, a[1] + s * len * 0.6, w], [a[0] + c * len, a[1] + s * len, 0.3]], m));
}

export function lantern(k: Kit, x: number, y: number, s = 1, tint: Color = k.look.glow) {
  const { art } = k;
  art.part((p) => { art.tube(p, [[x, y - 1 * s, 2.7 * s], [x, y - 4 * s, 2.7 * s]], IRON); });
  art.part((p) => { art.flat(p, [[x - 1.6 * s, y - 0.8 * s], [x + 1.6 * s, y - 0.8 * s], [x + 1.6 * s, y - 4.6 * s], [x - 1.6 * s, y - 4.6 * s]], tint); art.dot(p, [x - 0.5 * s, y - 2 * s], 0xfff4c8, 1.6 * s, 2.2 * s); });
  art.part((p) => { art.line(p, [x - 2.4 * s, y], [x + 2.4 * s, y], IRON.tones[4]); art.line(p, [x - 2.6 * s, y - 5.6 * s], [x + 2.6 * s, y - 5.6 * s], IRON.tones[3]); });
}

/** Sino pendurado em `top`, inclinado por `tilt`. `s` é o tamanho. */
export function bell(k: Kit, top: Pt, tilt: number, s: number, m: Mat) {
  const { art } = k, F = frame(top, tilt);
  const ring = Math.sin(k.t * 2.4) * 1.4 - k.lag * 0.4;
  art.part((p) => art.tube(p, [[...F(0, -9 * s), 0.8 * s], [...F(ring * s, -13.4 * s), 1.7 * s]], IRON));
  art.part((p) => art.panel(p, [F(-1.6 * s, 0), F(-3.8 * s, -1.8 * s), F(-4.4 * s, -6 * s), F(-6.6 * s, -10.6 * s), F(6.6 * s, -10.6 * s), F(4.4 * s, -6 * s), F(3.8 * s, -1.8 * s), F(1.6 * s, 0)], m));
  art.part((p) => { art.line(p, F(-6.4 * s, -10 * s), F(6.4 * s, -10 * s), m.tones[4], 1.2); art.line(p, F(-4.4 * s, -5.4 * s), F(4.4 * s, -5.4 * s), m.tones[1]); art.line(p, F(-4 * s, -3.2 * s), F(3.8 * s, -3.2 * s), m.tones[3]); });
  art.part((p) => { art.line(p, F(2 * s, -10 * s), F(1 * s, -7.6 * s), VOID); art.line(p, F(1 * s, -7.6 * s), F(2 * s, -6.4 * s), VOID); });
}

/** Chifre ou galho: curva que se afina, com pontas secundárias opcionais. */
export function horn(k: Kit, F: Frame, from: Pt, to: Pt, bow: number, r: number, m: Mat, tines = 0) {
  const { art } = k, bones: Bone[] = [], n = 6, dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1;
  const at = (u: number): Pt => { const b = Math.sin(u * Math.PI) * bow; return F(lerp(from[0], to[0], u) - (dy / l) * b, lerp(from[1], to[1], u) + (dx / l) * b); };
  for (let i = 0; i <= n; i++) bones.push([...at(i / n), r * (1 - i / n) + 0.35]);
  for (let i = 0; i < tines; i++) {
    const a = at(0.35 + (i * 0.5) / tines), side = i % 2 ? 1 : -1;
    art.part((p) => art.tube(p, [[...a, r * 0.55], [a[0] + side * l * 0.16 + (dx / l) * 2, a[1] + l * 0.2, 0.3]], m));
  }
  art.part((p) => art.tube(p, bones, m));
}

export const leather = darker(BROWN, 0.2);
export const metalOf = (m: Mat) => (m.metal ? m : GOLD);
