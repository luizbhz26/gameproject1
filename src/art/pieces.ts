// Materiais e peças que montam os cenários: pedra, arquitetura, estátuas, árvores e objetos animados.
import { Pix, bayer, mix, vivid, type Color } from './pix';

export type Rng = () => number;
/** Cor por pixel; `u` vai de -1 (borda esquerda) a 1 (direita). */
export type Shade = (x: number, y: number, u: number) => Color;

/** Rampa do escuro ao iluminado de um plano. `side` diz de que lado vem a luz. */
export interface Tone { ramp: Color[]; window: Color | null; side: number }

const STEPS = 9;
const BLACK = 0x04030a, NIGHT = 0x06051a;

/** `contrast` cai com a distância: planos ao fundo quase não têm sombra. */
export function toneOf(base: Color, light: Color, contrast = 1, side = 1, window: Color | null = null): Tone {
  // No caminho até a luz a cor passa pelo âmbar (luz quente) ou pelo azul (luz fria)
  const warm = (light >> 16) >= (light & 255), deep = vivid(mix(light, warm ? 0xc04818 : 0x2858c8, 0.42), 1.1);
  const ramp = Array.from({ length: STEPS }, (_, i) => {
    const t = i / (STEPS - 1) * 2 - 1;
    // Sombra fria e luz saturada no meio do caminho: a rampa muda de matiz, não só de brilho.
    return t < 0 ? vivid(mix(base, NIGHT, -t * 0.7 * contrast), 1 - t * 0.3 * contrast) : mix(base, mix(deep, light, t), t * 0.68 * contrast);
  });
  return { ramp, window, side };
}
export const at = (tone: Tone, v: number) => tone.ramp[v <= 0 ? 0 : v >= 1 ? STEPS - 1 : Math.floor(v * STEPS)];

// ---------- Ruído ----------

export function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Ruído suave; com `period`, emenda na horizontal. */
export function noise(x: number, y: number, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const wrap = (i: number) => (period ? ((i % period) + period) % period : i);
  const a = wrap(xi), b = wrap(xi + 1);
  const top = hash(a, yi) + (hash(b, yi) - hash(a, yi)) * u, low = hash(a, yi + 1) + (hash(b, yi + 1) - hash(a, yi + 1)) * u;
  return top + (low - top) * v;
}
export function fbm(x: number, y: number, octaves = 4, period = 0) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) { sum += noise(x, y + i * 17.3, period) * amp; amp *= 0.5; x *= 2; y *= 2; period *= 2; }
  return sum / (1 - amp * 2);
}

// ---------- Materiais ----------

/** Alvenaria: blocos de tons variados, rejunte, topo iluminado e desgaste. */
export function stone(tone: Tone, bw = 9, bh = 5, form = 0.26, bias = 0): Shade {
  return (x, y, u) => {
    x = Math.floor(x);
    const row = Math.floor(y / bh), sx = x + (row & 1) * (bw >> 1), col = Math.floor(sx / bw);
    const jy = y - row * bh, jx = sx - col * bw, h = hash(col, row);
    let v = 0.46 + bias + u * tone.side * form + (h - 0.5) * 0.2;
    if (jy === 0 || jx === 0) v -= h < 0.8 ? 0.16 : 0.02;
    else if (jy === 1) v += h > 0.4 ? 0.1 : 0;
    const g = hash(x >> 1, y);
    if (g < 0.03) v -= 0.12; else if (g > 0.98) v += 0.12;
    return at(tone, v);
  };
}
/** Rocha, casca e tecido: ruído esticado na vertical. */
export function grain(tone: Tone, sx = 4, sy = 13, form = 0.3, bias = 0): Shade {
  return (x, y, u) => {
    const n = noise(x / sx, y / sy) + noise(x / sx * 2.3, y / sy * 1.8) * 0.5;
    return at(tone, 0.46 + bias + u * tone.side * form + (n - 0.75) * 0.46);
  };
}

export function fill(p: Pix, x: number, y: number, w: number, h: number, shade: Shade) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  for (let j = Math.max(0, y); j < Math.min(p.h, y + h); j++) for (let i = 0; i < w; i++) p.set(x + i, j, shade(x + i, j, w > 1 ? (i / (w - 1)) * 2 - 1 : 0));
}

/** Cornija: aresta de luz e sombra projetada embaixo. */
export function ledge(p: Pix, x: number, y: number, w: number, h: number, tone: Tone) {
  p.rect(x, y, w, h, at(tone, 0.55));
  p.rect(x, y, w, 1, at(tone, 0.86));
  p.rect(x + 1, y + h, w - 2, 1, at(tone, 0.1));
}

/** Volume roliço entre dois pontos, sombreado pela normal. `tube` ignora as pontas, para emendar segmentos sem gomos. */
export function limb(p: Pix, x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, tone: Tone, rough = 0.16, bias = 0, tube = false) {
  const dx = x2 - x1, dy = y2 - y1, span = Math.hypot(dx, dy) || 1, len = dx * dx + dy * dy || 1, R = Math.max(r1, r2);
  for (let y = Math.max(0, Math.floor(Math.min(y1, y2) - R)); y <= Math.min(p.h - 1, Math.max(y1, y2) + R); y++) for (let x = Math.floor(Math.min(x1, x2) - R); x <= Math.max(x1, x2) + R; x++) {
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len));
    let ox = x - x1 - dx * t, oy = y - y1 - dy * t;
    const r = r1 + (r2 - r1) * t, d = Math.hypot(ox, oy);
    if (d > r + 0.2) continue;
    if (tube) { const q = ((x - x1) * dy - (y - y1) * dx) / span; ox = q * dy / span; oy = -q * dx / span; }
    // Na casca o veio corre ao longo do galho; no resto, a aspereza é manchada.
    const n = !rough ? 0 : tube ? (noise(((x * dy - y * dx) / span) / 1.5 + 400, ((x * dx + y * dy) / span) / 13 + 400) - 0.5) * rough * 1.9 : (noise(x / 3.2, y / 5) - 0.5) * rough * 1.6;
    p.set(x, y, at(tone, 0.45 + bias + ((ox * tone.side * 0.75 - oy * 0.65) / (r + 0.5)) * 0.42 + n));
  }
}

/** Dissolve a base de um plano na bruma, para separar um plano do outro. */
export function mist(p: Pix, y0: number, y1: number, color: Color, top = 0, bottom = 0.85) {
  const [r, g, b] = [color >> 16, (color >> 8) & 255, color & 255];
  for (let y = Math.max(0, y0); y < p.h; y++) {
    const t = top + (bottom - top) * Math.min(1, (y - y0) / (y1 - y0));
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x, c = p.data[i];
      if (!c) continue;
      const k = Math.floor(t * 14 + bayer(x, y)) / 14;
      const cr = c & 255, cg = (c >> 8) & 255, cb = (c >> 16) & 255;
      p.data[i] = ((c & 0xff000000) | ((cb + (b - cb) * k) << 16) | ((cg + (g - cg) * k) << 8) | (cr + (r - cr) * k)) >>> 0;
    }
  }
}

// ---------- Arquitetura ----------

export function lancet(p: Pix, x: number, y: number, w: number, h: number, tone: Tone, lit = true) {
  const glass = lit && tone.window ? tone.window : null, frame = at(tone, 0.12);
  x = Math.round(x); y = Math.round(y); w = Math.max(1, Math.round(w)); h = Math.round(h);
  if (w > 2) {
    p.poly([x - 1, y, x + w, y, x + (w - 1) / 2, y - w - 1], frame);
    p.rect(x - 1, y, w + 2, h + 1, frame);
    p.rect(x - 1, y + h, w + 2, 1, at(tone, 0.8));
  }
  const c = (j: number) => (glass ? mix(glass, at(tone, 0.2), 0.12 + 0.5 * Math.max(0, j / h)) : at(tone, 0.04));
  for (let j = 0; j < h; j++) p.rect(x, y + j, w, 1, c(j));
  if (w > 2) p.poly([x, y, x + w - 1, y, x + (w - 1) / 2, y - w + 1], c(0)); else p.set(x, y - 1, c(0));
  if (w > 4) { p.rect(x + w / 2, y - 1, 1, h, frame); for (let j = 4; j < h; j += 6) p.rect(x, y + j, w, 1, frame); }
}

export function spire(p: Pix, x: number, y: number, w: number, h: number, tone: Tone) {
  const cx = x + (w - 1) / 2;
  p.poly([x - 1, y, x + w, y, cx, y - h], stone(tone, 5, 4, 0.34));
  p.line(cx, y - h, cx, y - h - 2 - w * 0.25, at(tone, 0.4));
  if (w > 7) p.rect(cx - 1, y - h - w * 0.16, 3, 1, at(tone, 0.6));
  for (let i = 1; i < h / 5; i++) {
    const u = (i * 5) / h;
    p.set(x - 1 + (w / 2) * u, y - h * u, at(tone, tone.side < 0 ? 0.8 : 0.3));
    p.set(x + w - (w / 2) * u, y - h * u, at(tone, tone.side > 0 ? 0.8 : 0.3));
  }
}

/** Topo desmoronado em degraus de bloco. */
function crumble(p: Pix, x: number, top: number, w: number, reach: number, shade: Shade, rng: Rng) {
  const lean = rng() < 0.5 ? 1 : -1;
  let h = rng() * reach * 0.5;
  for (let i = 0; i < w; i++) {
    if (i % 3 === 0) h = Math.max(0, reach * (0.5 + lean * (i / w - 0.5)) * 0.9 + (rng() - 0.5) * reach * 0.5);
    const th = Math.round(h / 3) * 3;
    for (let j = 0; j < th; j++) p.set(x + i, top - j, shade(x + i, top - j, (i / w) * 2 - 1));
  }
}

export type Crown = 'spire' | 'ruin' | 'keep';
export function tower(p: Pix, x: number, base: number, w: number, h: number, tone: Tone, rng: Rng, crown: Crown = 'spire', lit = 0.7) {
  x = Math.round(x); w = Math.round(w); h = Math.round(h);
  const top = base - h, shade = stone(tone, Math.max(4, Math.min(10, Math.round(w / 2.6))), w > 14 ? 5 : 4);
  fill(p, x, top, w, h, shade);
  if (w > 9) {
    // Contrafortes em degraus
    const b = Math.max(2, Math.round(w * 0.16));
    for (const [k, o] of [[0.62, 1], [0.34, 2]]) {
      fill(p, x - b * o, base - h * k, b, h * k, stone(tone, 4, 5, 0, tone.side < 0 ? 0.2 : -0.16));
      fill(p, x + w + b * (o - 1), base - h * k, b, h * k, stone(tone, 4, 5, 0, tone.side > 0 ? 0.2 : -0.16));
      p.line(x - b * o, base - h * k, x - b * (o - 1), base - h * k - b, at(tone, 0.7));
      p.line(x + w + b * o - 1, base - h * k, x + w + b * (o - 1) - 1, base - h * k - b, at(tone, 0.8));
    }
  }
  for (const k of [0.3, 0.62]) if (h > 40) ledge(p, x - 1, top + h * k, w + 2, w > 12 ? 3 : 2, tone);
  const slim = Math.max(1, Math.round(w / 7));
  for (let row = 0; row < Math.floor((h - 12) / 24); row++) {
    const y = top + 12 + slim * 2 + row * 24, on = rng() < lit;
    if (w > 22) { lancet(p, x + w * 0.28 - slim / 2, y, slim, 6 + slim * 2, tone, on); lancet(p, x + w * 0.68 - slim / 2, y, slim, 6 + slim * 2, tone, rng() < lit); }
    else if (on || w > 9) lancet(p, x + w / 2 - slim / 2, y, slim, 5 + slim * 2, tone, on);
  }
  if (crown === 'ruin') return crumble(p, x, top, w, Math.min(26, w * 0.9), shade, rng);
  const o = Math.max(1, Math.round(w * 0.13));
  // Mísulas sob a coroa
  for (let i = -o; i < w + o; i += 3) p.rect(x + i, top - 1, 1, 3, at(tone, 0.2));
  ledge(p, x - o, top - 4, w + o * 2, 4, tone);
  if (crown === 'keep') {
    for (let i = -o; i < w + o; i += 5) { fill(p, x + i, top - 9, 3, 5, stone(tone, 5, 5, 0.2)); p.rect(x + i, top - 9, 3, 1, at(tone, 0.88)); }
    return;
  }
  spire(p, x, top - 4, w, w * (1.7 + rng() * 1.1), tone);
  if (w > 9) for (const sx of [x - o, x + w + o - 3]) { fill(p, sx, top - 9, 3, 6, stone(tone, 4, 4)); spire(p, sx, top - 9, 3, w * 0.6, tone); }
}

/** Metade da altura livre de um arco ogival na distância `d` do eixo. */
const ogive = (d: number, a: number, rise: number) => (d >= a ? 0 : (Math.sqrt(4 * a * a - (d + a) ** 2) / (a * 1.732)) * rise);

/** Arco ogival com molduras, sobre dois pilares. Desenha só a pedra; o vão fica aberto. */
export function arch(p: Pix, x: number, base: number, w: number, h: number, pier: number, tone: Tone, broken = 0) {
  const shade = stone(tone, 8, 5, 0.1), a = (w - pier) / 2 - pier / 2, cx = x + w / 2, rise = Math.min(h * 0.5, a * 1.6), spring = base - h + rise + pier * 0.7;
  x = Math.round(x);
  for (let i = 0; i < w; i++) {
    const d = Math.abs(x + i - cx + 0.5);
    if (broken && Math.abs((x + i - cx) / a + 0.25) < broken) continue;
    const end = d >= a ? base : spring - ogive(d, a, rise);
    const inner = d < a ? 0 : (i < pier ? (i / (pier - 1)) * 2 - 1 : ((i - w + pier) / (pier - 1)) * 2 - 1);
    const jag = broken ? Math.round(hash(i >> 1, 7) * 3) * 2 : 0;
    for (let y = Math.round(base - h) + jag; y < end; y++) {
      const c = shade(x + i, y, inner * 2.4);
      const rim = d < a ? end - y : 99;
      p.set(x + i, y, rim < 2 ? at(tone, 0.16) : rim < 4 ? at(tone, 0.74) : rim < 5 ? at(tone, 0.22) : c);
    }
  }
  if (!broken) ledge(p, x - 1, base - h - 2, w + 2, 3, tone);
  for (const px of [x, x + w - pier]) ledge(p, px - 1, spring - 1, pier + 2, 2, tone);
}

/** Rosácea acesa: pétalas de vidro entre raios de pedra. */
export function rose(p: Pix, cx: number, cy: number, r: number, tone: Tone, glass: Color[]) {
  p.disc(cx, cy, r + 3, (x, y) => at(tone, 0.5 + ((x - cx) * tone.side - (y - cy)) / r * 0.24));
  p.disc(cx, cy, r + 1, at(tone, 0.08));
  p.disc(cx, cy, r, (x, y, d) => {
    const ang = (Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 1) * 12, f = Math.abs((ang % 1) - 0.5);
    if (d < 0.16) return glass[0];
    if (Math.abs(d - 0.22) < 0.05 || Math.abs(d - 0.62) < 0.035) return at(tone, 0.1);
    if (f > 0.5 - 0.045 / d) return at(tone, 0.16);
    if (d > 0.62 && Math.hypot(d - 0.81, (f - 0.25) * 0.7) > 0.17 && r > 12) return at(tone, 0.1);
    const g = glass[(Math.floor(ang) * (d > 0.62 ? 2 : 1) + (d > 0.62 ? 1 : 0)) % glass.length];
    return mix(g, 0xffffff, (1 - d) * 0.35);
  });
}

/** Fachada de catedral: duas torres, empena, rosácea e portais. */
export function facade(p: Pix, cx: number, base: number, k: number, tone: Tone, glass: Color[], rng: Rng) {
  const tw = Math.round(27 * k), hall = 48 * k;
  // Nave ao fundo, com arcobotantes dos dois lados
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const bx = cx + s * (hall / 2 + tw + 8 * k + i * 15 * k), h = (74 - i * 12) * k;
    fill(p, bx - 3 * k, base - h, 6 * k, h, stone(tone, 5, 4));
    spire(p, bx - 3 * k, base - h, 6 * k, 20 * k, tone);
    for (let t = 0; t < 3; t++) p.line(bx, base - h + 6 * k + t, bx - s * 15 * k, base - h - 12 * k + t, at(tone, t ? 0.3 : 0.8));
  }
  fill(p, cx - hall / 2, base - 112 * k, hall, 112 * k, stone(tone, 8, 5, 0.12));
  p.poly([cx - hall / 2, base - 112 * k, cx + hall / 2, base - 112 * k, cx, base - 146 * k], stone(tone, 7, 5, 0.2));
  p.line(cx - hall / 2, base - 112 * k, cx, base - 146 * k, at(tone, 0.8));
  p.line(cx + hall / 2, base - 112 * k, cx, base - 146 * k, at(tone, 0.8));
  spire(p, cx - 2 * k, base - 144 * k, 4 * k, 18 * k, tone);
  for (const s of [-1, 1]) {
    const tx = cx + s * (hall / 2 + tw / 2) - tw / 2;
    tower(p, tx, base, tw, 138 * k, tone, rng, 'spire', 1);
  }
  for (const y of [112, 52]) ledge(p, cx - hall / 2 - 1, base - y * k, hall + 2, 3, tone);
  // Galeria de reis
  for (let i = 0; i < 7; i++) lancet(p, cx - hall / 2 + (4 + i * 6.2) * k, base - 46 * k, Math.max(2, 3 * k), 8 * k, tone, false);
  rose(p, Math.round(cx), Math.round(base - 82 * k), Math.round(17 * k), tone, glass);
  const a = 11 * k;
  for (let i = -a - 4; i <= a + 4; i++) {
    const h1 = 14 * k + ogive(Math.abs(i), a + 4, a * 1.9), h2 = 13 * k + ogive(Math.abs(i), a, a * 1.7);
    for (let y = 0; y < h1; y++) p.set(cx + i, base - y, Math.abs(i) < a && y < h2 ? at(tone, 0.02) : at(tone, (h1 - y) % 3 < 1 ? 0.7 : 0.25));
  }
}

/** Cidadela colossal, empilhada em degraus de torres. */
export function citadel(p: Pix, cx: number, base: number, k: number, tone: Tone, rng: Rng) {
  const put = (dx: number, w: number, h: number, crown: Crown = 'spire') => tower(p, cx + (dx - w / 2) * k, base, w * k, h * k, tone, rng, crown, 0.4);
  const curtain = (dx: number, w: number, h: number) => {
    fill(p, cx + (dx - w / 2) * k, base - h * k, w * k, h * k, stone(tone, 8, 5, 0.12));
    for (let i = 0; i < w * k; i += 9) { fill(p, cx + (dx - w / 2) * k + i, base - h * k + 3, 3, h * k, stone(tone, 3, 6, 0, 0.12)); p.rect(cx + (dx - w / 2) * k + i, base - h * k - 3, 5, 4, at(tone, 0.5)); }
    ledge(p, cx + (dx - w / 2) * k, base - h * k, w * k, 2, tone);
  };
  put(-6, 9, 158); put(8, 8, 146);
  put(0, 22, 128);
  curtain(0, 74, 92); put(-34, 12, 118); put(33, 14, 108);
  put(-22, 7, 104); put(20, 7, 112);
  curtain(4, 128, 62); put(-60, 15, 88); put(64, 12, 82, 'ruin'); put(-47, 7, 74); put(48, 8, 76);
  curtain(-6, 196, 34); put(-100, 14, 56); put(92, 18, 50, 'keep'); put(-80, 8, 50); put(76, 7, 54);
  // Portal
  const a = 9 * k;
  for (let i = -a; i <= a; i++) p.rect(cx + i, base - 14 * k - ogive(Math.abs(i), a, a * 1.7), 1, 60, at(tone, 0.06));
}

/** Viaduto de arcos altos; `gap` deixa um trecho caído. */
export function viaduct(p: Pix, x: number, base: number, count: number, w: number, h: number, tone: Tone, gap = -1) {
  for (let i = 0; i < count; i++) {
    if (i === gap) {
      crumble(p, x + i * w - 2, base - h + 4, 9, 8, stone(tone, 5, 4), () => 0.8);
      continue;
    }
    arch(p, x + i * w, base, w + 1, h, Math.max(3, w * 0.2), tone, 0);
  }
}

// ---------- Estátuas ----------

/** Rei ajoelhado, apoiado na espada fincada; ou, se `titan`, um gigante de chifres com os braços presos no alto. Cerca de 100 unidades de altura. */
export function kneeler(p: Pix, x: number, base: number, k: number, tone: Tone, dir: 1 | -1 = 1, titan = false) {
  const X = (v: number) => x + v * k * dir, Y = (v: number) => base - v * k;
  const l = (a: number, b: number, r: number, c: number, d: number, q: number, bias = 0) => limb(p, X(a), Y(b), r * k, X(c), Y(d), q * k, tone, 0.14, bias);
  const poly = (pts: number[], c: Color | Shade) => p.poly(pts.map((v, i) => (i % 2 ? Y(v) : X(v))), c);
  // Pedestal
  fill(p, X(0) - 44 * k, Y(4), 88 * k, 5 * k, stone(tone, 10, 5));
  ledge(p, X(0) - 46 * k, Y(5), 92 * k, 2, tone);
  const cloak: Shade = (px, py, u) => {
    const fold = Math.sin(((px - x) * dir / k + (base - py) / k * 0.28) * 0.62) * 0.2;
    return at(tone, 0.36 + fold + u * tone.side * 0.14 + (noise(px / 4, py / 9) - 0.5) * 0.2);
  };
  // Perna de trás, capa e tronco
  l(-6, 30, 9, -2, 12, 8, -0.12); l(-2, 11, 7, -26, 9, 5, -0.12);
  poly([-1, 80, -9, 77, -16, 60, -22, 36, -34, 6, -29, 5, -25, 8, -20, 5, -14, 7, -8, 5, -4, 26, 4, 50, 8, 72], cloak);
  l(-3, 36, 12, 0, 58, 13); l(0, 60, 13.5, 4, 70, 11.5);
  for (let i = 0; i < 4; i++) l(-9 + i, 40 + i * 6, 1.2, 11 + i, 37 + i * 6.4, 1.2, -0.24); // fendas da couraça
  // Coxa e canela da frente
  l(0, 32, 9.5, 21, 36, 8); l(21, 35, 7.4, 20, 11, 5.4); l(18, 8, 4.4, 28, 7, 3.4); l(21, 37, 6, 23, 38, 5, 0.14);
  // Saiote rasgado
  poly([-12, 38, 14, 40, 12, 24, 8, 28, 4, 18, 0, 25, -5, 14, -9, 22, -14, 12], cloak);
  if (titan) {
    l(-2, 71, 7.4, 20, 82, 5.8, -0.1); l(20, 82, 5.6, 30, 104, 4.4); l(30, 105, 4.6, 32, 109, 3.6, 0.1); l(27, 98, 5.6, 28, 101, 5.6, -0.2);
    l(-6, 73, 9, -20, 86, 6, 0.04); l(-20, 86, 5.8, -25, 107, 4.4); l(-25, 108, 4.6, -26, 112, 3.6, 0.1); l(-24, 100, 5.6, -24.5, 103, 5.6, -0.2);
    l(6, 76, 7.4, 12, 77, 7, 0.05); l(15, 72, 4.6, 17, 74, 4.4, -0.05);
    for (const [q, z] of [[4, -0.1], [11, 0.06]]) for (let i = 0; i < 9; i++) { const g = (v: number) => [q - v * 1.5 + v * v * 0.02, 82 + Math.sin(v * 0.24) * 15] as const; const [e, t] = g(i), [o, m] = g(i + 1); l(e, t, 3 - i * 0.28, o, m, 2.8 - i * 0.28, z); }
    p.rect(X(13), Y(76.5), 4 * k, 1.6 * k, tone.window ?? at(tone, 0));
    return;
  }
  // Espada
  poly([32, 60, 37, 60, 36.6, 14, 34.5, 5, 32.4, 14], (_, __, u) => at(tone, u * dir * tone.side > 0.1 ? 0.92 : 0.4));
  poly([26, 63, 43, 63, 43, 60, 26, 60], at(tone, 0.72)); l(34.5, 63, 1.5, 34.5, 75, 1.5); l(34.5, 77, 2.6, 34.5, 77.2, 2.6, 0.2);
  // Braços
  l(-2, 70, 7, 12, 54, 5.4, -0.08); l(12, 54, 5, 32, 68, 4, 0.05); l(33, 67, 4.2, 35, 70, 4.2, 0.08);
  l(-5, 73, 9.2, 1, 71, 7.4, 0.08); l(-7, 77, 5, 1, 76, 4, 0.22);
  // Elmo curvado e coroa
  l(7, 78, 7, 11, 83, 7.4, 0.04); l(13, 77, 4.4, 15, 81, 4.2);
  for (let i = 0; i < 6; i++) { const a = -2 + i * 3.3; poly([a, 88 - i * 0.3, a + 2.6, 88 - i * 0.3, a + 0.4 - (i === 0 ? 2 : 0), 97 + (i % 2) * 4 - i * 0.4], at(tone, i % 2 ? 0.8 : 0.56)); }
  poly([13, 82.5, 19.5, 80.5, 19.5, 79, 13, 81], at(tone, 0));
  // Rachaduras
  for (const [a, b] of [[-4, 66], [6, 50], [-14, 40]]) { let [cx, cy] = [X(a), Y(b)]; for (let i = 0; i < 7 * k; i++) { cx += (hash(i, a) - 0.42) * 2.4; cy += 1; p.set(cx, cy, at(tone, 0.04)); } }
}

/** Anjo velado, de asas recolhidas e mãos postas. Cerca de 110 unidades de altura. */
export function angel(p: Pix, x: number, base: number, k: number, tone: Tone) {
  const X = (v: number) => x + v * k, Y = (v: number) => base - v * k;
  for (const s of [-1, 1]) {
    // Penas longas que pendem do arco da asa e, por cima, as curtas
    for (const [n, long, bias] of [[13, 1, -0.16], [10, 0.5, -0.04]]) for (let i = n; i >= 0; i--) {
      const u = i / n, ax = 7 + u * 26, ay = 82 + Math.sin(u * 2.2) * 24, l = (58 - u * 26 + Math.sin(u * 3.1) * 12) * long;
      limb(p, X(s * ax), Y(ay), 3 * k, X(s * (ax + 3 + u * 9)), Y(ay - l), 1 * k, tone, 0.06, bias + (i % 2 ? -0.1 : 0.04), true);
    }
    for (let i = 0; i < 12; i++) { const q = (v: number) => [X(s * (7 + v * 26)), Y(83 + Math.sin(v * 2.2) * 24)] as const; const [x1, y1] = q(i / 12), [x2, y2] = q((i + 1) / 12); limb(p, x1, y1, 3.2 * k, x2, y2, 3 * k, tone, 0.1, 0.14, true); }
  }
  fill(p, X(-19), Y(9), 38 * k, 10 * k, stone(tone, 8, 5));
  ledge(p, X(-21), Y(10), 42 * k, 2, tone);
  const robe: Shade = (_, py, u) => at(tone, 0.56 + Math.sin(u * (7 + (base - py) / k * 0.02) + 0.6) * 0.17 + u * tone.side * 0.24);
  p.poly([-15, 10, 15, 10, 11, 40, 9.5, 62, 12, 78, 6, 86, -6, 86, -12, 78, -9.5, 62, -11, 40].map((v, i) => (i % 2 ? Y(v) : X(v))), robe);
  for (const s of [-1, 1]) { limb(p, X(s * 11), Y(77), 4 * k, X(s * 10), Y(62), 4 * k, tone); limb(p, X(s * 10), Y(61), 3.6 * k, X(s * 1.4), Y(70), 2.2 * k, tone, 0.1, 0.06); }
  limb(p, X(0), Y(69), 2 * k, X(0), Y(78), 1.2 * k, tone, 0, 0.25);
  limb(p, X(0), Y(90), 7 * k, X(0), Y(94), 7 * k, tone, 0.06);
  p.poly([X(-4), Y(86), X(4), Y(86), X(4), Y(93), X(0), Y(96), X(-4), Y(93)], at(tone, 0.05));
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + i * 0.1); p.line(X(Math.cos(a) * 10), Y(92 + Math.sin(a) * 10), X(Math.cos(a) * (15 + (i % 2) * 3)), Y(92 + Math.sin(a) * (15 + (i % 2) * 3)), at(tone, 0.78)); }
}

// ---------- Natureza ----------

/** Tronco retorcido com casca, raízes e galhos. */
export function tree(p: Pix, x: number, base: number, h: number, thick: number, tone: Tone, rng: Rng, opt: { moss?: Color; roots?: number; spread?: number; lean?: number; gen?: number } = {}) {
  const { moss, roots = 1, spread = 1.7, lean = 0, gen: first = 0 } = opt;
  const grow = (x1: number, y1: number, angle: number, len: number, w: number, gen: number) => {
    if (len < 5 || y1 < -20) return;
    let [cx, cy, a] = [x1, y1, angle];
    const steps = Math.ceil(len / 6);
    for (let i = 0; i < steps; i++) {
      // Galhos sobem e se abrem; troncos grossos mal se curvam
      a = Math.max(0.12, Math.min(3.02, a + (rng() - 0.5) * (w > 12 ? 0.24 : 0.5)));
      const nx = cx + Math.cos(a) * 6, ny = cy - Math.sin(a) * 6;
      const w0 = w * (1 - (i / steps) * 0.42), w1 = w * (1 - ((i + 1) / steps) * 0.42);
      if (w0 > 2.4) limb(p, cx, cy, w0 / 2, nx, ny, w1 / 2, tone, 0.22, 0, true); else p.line(cx, cy, nx, ny, at(tone, w0 > 1.4 ? 0.5 : 0.36), Math.max(1, Math.round(w0)));
      if (moss && w0 < 5 && rng() < 0.2) { const l = 5 + rng() * 20; for (let j = 0; j < l; j++) if (hash(nx, j) < 0.9) p.set(nx + (j > l * 0.6 ? (hash(nx, 3) - 0.5) * 2 : 0), ny + j, moss); }
      // Galho lateral
      if (gen < 3 && i > (gen === first ? steps * 0.6 : 0) && rng() < 0.18) grow(nx, ny, a + (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.6), len * 0.45, w1 * 0.4, gen + 2);
      [cx, cy] = [nx, ny];
    }
    const forks = gen < 2 ? 3 : 2;
    for (let i = 0; i < forks; i++) grow(cx, cy, a + ((i + 0.5) / forks - 0.5) * spread + (rng() - 0.5) * 0.5, len * (0.55 + rng() * 0.22), w * 0.5, gen + 1);
  };
  for (let i = 0; i < 7 * roots; i++) {
    const s = (i / (7 * roots - 1)) * 2 - 1, reach = thick * (1.2 + rng() * 1.4) * roots;
    let [cx, cy, w] = [x + s * thick * 0.3, base - thick * (1.5 - Math.abs(s) * 0.6), thick * 0.34];
    for (let j = 1; j <= 5; j++) {
      const u = j / 5, nx = x + s * (thick * 0.3 + reach * u), ny = base + 3 - (thick * (1.5 - Math.abs(s) * 0.6)) * (1 - u) ** 2;
      if (w > 1.6) limb(p, cx, cy, w / 2, nx, ny, w * 0.42, tone, 0.3, 0, true); else p.line(cx, cy, nx, ny, at(tone, 0.4), 1);
      [cx, cy] = [nx, ny]; w *= 0.84;
    }
  }
  grow(x, base, Math.PI / 2 + lean + (rng() - 0.5) * 0.14, h * 0.44, thick, first);
}

/** Arquiárvore: coluna cinza que some acima das nuvens. */
export function archtree(p: Pix, x: number, base: number, w: number, tone: Tone, rng: Rng, top = 30) {
  const bark = grain(tone, 3, 34, 0.4);
  for (let y = top; y < base; y++) {
    const u = (y - top) / (base - top), half = (w / 2) * (1 + 1.5 * Math.max(0, u - 0.72) ** 1.6 * 6 + 1.2 * Math.max(0, 0.16 - u) ** 1.4 * 9);
    for (let i = -Math.round(half); i <= half; i++) p.set(x + i, y, bark(x + i, y, i / half));
  }
  for (let i = 0; i < 9; i++) {
    const s = i / 8 * 2 - 1;
    limb(p, x + s * w * 0.3, top + 8, w * 0.22, x + s * w * 1.9, top - 14 - (1 - Math.abs(s)) * 16 + rng() * 6, w * 0.07, tone, 0.1);
  }
  // Copa: massa de folhagem de fundo plano
  const rx = w * 3.6, ry = w * 1.1, cy = top - ry * 0.5;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) for (let i = -Math.round(rx); i <= rx; i++) {
    const d = Math.hypot(i / rx, (y - cy) / (y < cy ? ry : ry * 0.6)), n = fbm((x + i) / 11, y / 6, 3);
    if (d + (n - 0.5) * 1.1 < 0.86) p.set(x + i, y, at(tone, 0.34 + (n - 0.5) * 0.7 - (y - cy) / ry * 0.22));
  }
}

/** Serra com facetas de rocha. `top` devolve a altura em cada coluna e precisa emendar. */
export function mountains(p: Pix, top: (x: number) => number, tone: Tone, snow = 0) {
  for (let x = 0; x < p.w; x++) {
    const y0 = Math.round(top(x)), slope = (top(x + 2) - top(x - 2)) / 4;
    for (let y = Math.max(0, y0); y < p.h; y++) {
      const d = y - y0, n = noise((x + d * 0.6 * Math.sign(slope || 1)) / 7, y / 15, 0) + noise(x / 3, y / 5) * 0.4;
      let v = 0.44 + Math.max(-0.3, Math.min(0.3, slope * tone.side * 0.4)) + (n - 0.7) * 0.4;
      if (d === 0) v += 0.2;
      if (snow && d < snow * n) v += 0.3;
      p.set(x, y, at(tone, v));
    }
  }
}

/** Prismas de basalto em feixe, mais altos no meio. */
export function basalt(p: Pix, x: number, base: number, w: number, h: number, tone: Tone, rng: Rng, hot?: Color) {
  const cols: { x: number; w: number; h: number }[] = [];
  for (let i = 0; i < w;) { const cw = 5 + Math.floor(rng() * 5), u = (i + cw / 2) / w * 2 - 1; cols.push({ x: x + i, w: cw, h: h * (1 - Math.abs(u) ** 1.7) * (0.62 + rng() * 0.38) + 6 }); i += cw - 1; }
  cols.sort((a, b) => b.h - a.h);
  for (const c of cols) {
    const cut = Math.round(c.w * 0.4), top = base - c.h;
    for (let i = 0; i < c.w; i++) {
      const near = tone.side > 0 ? i >= cut : i < c.w - cut, cap = Math.round(Math.min(i, c.w - 1 - i) * 0.6);
      for (let y = Math.round(top - cap); y < base; y++) {
        const seg = hash(Math.floor((y + c.x * 3) / 13), c.x | 0);
        let v = (near ? 0.5 : 0.22) + (seg - 0.5) * 0.14 + (hash(c.x + i, y) < 0.06 ? 0.1 : 0);
        if ((y + (c.x * 3 | 0)) % 13 === 0) v -= 0.14;
        if (y < top + 1) v = 0.8;
        if (i === 0 || i === c.w - 1) v -= 0.12;
        let color = at(tone, v);
        const low = (y - base + 26) / 26;
        if (hot && low > 0 && bayer(c.x + i, y) < low * 0.9) color = mix(color, hot, low * 0.4);
        p.set(c.x + i, y, color);
      }
    }
  }
}

/** Costela gigante, curvada para `lean`. */
export function rib(p: Pix, x: number, base: number, h: number, lean: number, tone: Tone, thick: number) {
  let [px, py] = [x, base + 4];
  for (let i = 1; i <= 22; i++) {
    const u = i / 22, nx = x + Math.sin(u * 2.4) * h * 0.4 * lean, ny = base - h * Math.sin(u * 1.72);
    limb(p, px, py, Math.max(0.8, thick * (0.56 - u * 0.48)), nx, ny, Math.max(0.6, thick * (0.54 - u * 0.48)), tone, 0.24, 0, true);
    [px, py] = [nx, ny];
  }
}

// ---------- Astros e nuvens ----------

export type Orb = 'sun' | 'moon' | 'eclipse' | 'sign';
export function orb(kind: Orb, r: number, color: Color): HTMLCanvasElement {
  const R = kind === 'eclipse' || kind === 'sign' ? Math.round(r * 1.7) : r, p = new Pix(R * 2 + 1, R * 2 + 1);
  if (kind === 'sun' || kind === 'moon') p.disc(R, R, r, (x, y, d) => {
    if (kind === 'sun') return mix(0xffffff, color, Math.min(1, Math.floor(d * d * 6 + bayer(x, y) * 0.7) / 5));
    const n = fbm(x / r * 2.2 + 3, y / r * 2.2 + 9, 3), crater = n > 0.56 ? 0.26 : n > 0.5 ? 0.14 : 0;
    return mix(mix(0xffffff, color, 0.35 + d * d * 0.5), 0x1a1c38, crater + Math.max(0, (R - x + y - R) / r - 0.4) * 0.18);
  });
  else {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const dx = x - R, dy = y - R, d = Math.hypot(dx, dy) / r, a = Math.atan2(dy, dx);
      if (d < 0.97) { p.set(x, y, mix(BLACK, color, d > 0.9 ? 0.16 : 0.03)); continue; }
      const drip = kind === 'sign' && dy > 0 ? Math.max(0, noise(dx / 2.4 + 40, 2) - 0.36) * 2.2 * (dy / R) ** 2 : 0;
      const flare = 0.1 + fbm(Math.cos(a) * 3 + 8, Math.sin(a) * 3 + 8, 3) * 0.42 + drip;
      const v = 1 - (d - 0.97) / flare;
      if (v > 0) p.set(x, y, mix(color, 0xffffff, Math.max(0, v - 0.45) * 1.5), Math.min(255, Math.floor(v * 5 + bayer(x, y)) / 4 * 255));
    }
  }
  return p.flush();
}

/** Banco de nuvens com volume. `under` acende a barriga, como num pôr do sol. */
export function clouds(p: Pix, y0: number, y1: number, cells: number, flat: number, cover: number, dark: Color, lit: Color, seed: number, under = true, alpha = 235) {
  const w = p.w, h = y1 - y0, sx = cells / w, sy = sx * flat, field = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) field[y * w + x] = fbm(x * sx, (y + seed) * sy + seed, 4, cells);
  const ramp = [0, 0.18, 0.4, 0.68, 1].map((t) => mix(dark, lit, t));
  for (let y = 0; y < h; y++) {
    const edge = Math.abs(y / h * 2 - 1) ** 3 * 0.24;
    for (let x = 0; x < w; x++) {
      const n = field[y * w + x], d = n - (1 - cover) - edge;
      if (d <= 0) continue;
      const ty = under ? Math.min(h - 1, y + 5) : Math.max(0, y - 5), slope = n - field[ty * w + ((x + 4) % w)];
      const v = 0.4 + slope * 4.6 - d * 1.7;
      const a = d < 0.02 ? 0.35 : d < 0.05 ? 0.7 : 1;
      p.set(x, y0 + y, ramp[Math.max(0, Math.min(4, Math.floor(v * 4 + bayer(x, y) * 0.55)))], alpha * a);
    }
  }
}

// ---------- Objetos animados ----------

/** Quadros lado a lado numa só textura. `ox`/`oy` é o ponto preso ao cenário. */
export interface Strip { canvas: HTMLCanvasElement; w: number; h: number; n: number; ox: number; oy: number }
export interface Prop {
  x: number; y: number;
  strip?: Strip;
  fps?: number;
  /** Soma luz em vez de cobrir. */
  add?: boolean;
  /** Oscilação lenta da opacidade, de 0 a 1. */
  breathe?: number;
  alpha?: number;
  /** Clarão ao redor; `flat` achata a luz contra o chão. */
  glow?: { radius: number; color: Color; alpha: number; flat?: number };
  /** Fagulhas por segundo e a força com que sobem. */
  sparks?: { rate: number; power: number; colors: Color[] };
}

const strip = (w: number, h: number, n: number, ox: number, oy: number, paint: (set: (x: number, y: number, c: Color, a?: number) => void, f: number, phase: number) => void): Strip => {
  const p = new Pix(w * n, h);
  for (let f = 0; f < n; f++) paint((x, y, c, a) => { if (x >= 0 && x < w) p.set(Math.round(x) + f * w, y, c, a); }, f, (f / n) * Math.PI * 2);
  return { canvas: p.flush(), w, h, n, ox, oy };
};

/** Chama em 8 quadros; as cores vão do miolo à ponta. */
export function flame(size: number, colors: Color[], seed = 0): Strip {
  const w = Math.max(5, Math.round(size * 0.9) | 1), h = Math.round(size * 1.35) + 2, c = (w - 1) / 2;
  return strip(w, h, 8, c, h - 1, (set, _, ph) => {
    for (let y = 0; y < h; y++) {
      const u = y / h, tall = 0.86 + Math.sin(ph + seed) * 0.12;
      if (u > tall) continue;
      const q = u / tall, half = size * 0.36 * Math.sin(Math.min(1, q * 1.5 + 0.28) * Math.PI * 0.5) * (1 - q ** 1.7) + 0.3;
      const sway = (Math.sin(ph + q * 5 + seed) * 0.6 + Math.sin(ph * 2 - q * 8 + seed) * 0.4) * q * size * 0.2;
      for (let i = -Math.ceil(half); i <= half; i++) {
        const d = Math.abs(i) / (half + 0.4) * 0.62 + q * 0.62 + (hash(i + seed * 9, y + _ * 5) - 0.5) * 0.14;
        set(c + i + sway, h - 1 - y, colors[Math.min(colors.length - 1, Math.floor(d * colors.length))]);
      }
    }
  });
}

/** Clareia sem lavar os tons escuros. */
const brighten = (c: Color) => [16, 8, 0].reduce((sum, b) => sum | (Math.min(255, Math.round(((c >> b) & 255) * 1.14)) << b), 0);

/** Balança um desenho preso pelo topo, deslocando linhas inteiras. */
export function swing(src: Pix, ox: number, amp: number, wave = 0, n = 12): Strip {
  const pad = Math.ceil(amp) + 1;
  return strip(src.w + pad * 2, src.h, n, ox + pad, 0, (set, _, ph) => {
    for (let y = 0; y < src.h; y++) {
      const u = y / src.h, dx = Math.round(Math.sin(ph - u * wave) * amp * u ** 1.2), fold = wave ? Math.cos(ph - u * wave) : 0;
      for (let x = 0; x < src.w; x++) {
        const c = src.data[y * src.w + x];
        if (!c) continue;
        const rgb = ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
        set(x + pad + dx, y, fold > 0.35 ? brighten(rgb) : fold < -0.35 ? mix(rgb, 0x000000, 0.2) : rgb, c >>> 24);
      }
    }
  });
}

/** Estandarte rasgado com o selo de Vhar. */
export function banner(w: number, h: number, cloth: Tone, trim: Color, seed = 1): Strip {
  const p = new Pix(w, h);
  for (let x = 1; x < w - 1; x++) {
    const end = h - 3 - Math.floor(hash(x >> 1, seed) * h * 0.24) - Math.abs(x - w / 2) * 0.5;
    for (let y = 2; y < end; y++) {
      if (hash(x >> 1, (y >> 2) + seed * 31) < 0.03 && y > h * 0.35) continue;
      const v = 0.46 + Math.sin(x / w * 9 + 0.6) * 0.16 - (y / h) * 0.14 + (hash(x, y) < 0.08 ? -0.1 : 0);
      p.set(x, y, x === 2 || x === w - 3 ? mix(trim, at(cloth, 0.2), 0.45) : at(cloth, v));
    }
  }
  const cy = h * 0.36, r = w * 0.24;
  p.disc(w / 2 - 0.5, cy, r, (_, __, d) => (d > 0.62 ? trim : null));
  for (let i = -r * 1.6; i < r * 2.2; i++) p.set(w / 2 - 0.5, cy + i, trim);
  p.rect(0, 0, w, 2, at(cloth, 0.08));
  return swing(p, w / 2, Math.max(1.5, w * 0.16), 4.4);
}

function links(p: Pix, x: number, length: number, tone: Tone) {
  for (let y = 0; y < length; y += 6) {
    for (let j = 0; j < 4; j++) { p.set(x - 1, y + j, at(tone, 0.6)); p.set(x + 1, y + j, at(tone, 0.2)); }
    p.set(x, y, at(tone, 0.7)); p.rect(x, y + 4, 1, 2, at(tone, 0.4));
  }
}
export function chain(length: number, tone: Tone, hook = true): Strip {
  const p = new Pix(9, length + 6);
  links(p, 4, length, tone);
  if (hook) { p.line(4, length, 4, length + 3, at(tone, 0.6)); p.line(4, length + 4, 2, length + 3, at(tone, 0.4)); }
  return swing(p, 4, Math.min(5, length * 0.045));
}
/** Gaiola suspensa, com quem ficou dentro. */
export function cage(length: number, k: number, tone: Tone): Strip {
  const w = Math.round(15 * k) | 1, c = (w - 1) / 2, h = length + Math.round(28 * k), p = new Pix(w, h), top = length + 5 * k;
  links(p, c, length, tone);
  p.disc(c + k, top + 8 * k, 2.2 * k, at(tone, 0.72)); p.rect(c, top + 8 * k, 1, 1, at(tone, 0)); p.rect(c + 2 * k, top + 8 * k, 1, 1, at(tone, 0));
  p.poly([c - 2 * k, top + 11 * k, c + 3 * k, top + 11 * k, c + 4 * k, top + 20 * k, c - 3 * k, top + 20 * k], at(tone, 0.34));
  p.poly([c - 6 * k, top, c + 6 * k, top, c, top - 6 * k], (_, __, u) => at(tone, 0.45 + u * tone.side * 0.3));
  for (let i = -2; i <= 2; i++) p.rect(c + i * 2.8 * k, top, Math.max(1, k * 0.8), 20 * k, at(tone, 0.42 + i * tone.side * 0.14));
  for (const j of [0, 9, 19]) { p.rect(c - 6.4 * k, top + j * k, 13 * k, Math.max(1, 1.4 * k), at(tone, 0.3)); p.rect(c - 6.4 * k, top + j * k, 13 * k, 1, at(tone, 0.66)); }
  return swing(p, c, Math.min(5, h * 0.05));
}
export function hanged(rope: number, k: number, tone: Tone): Strip {
  const w = Math.round(11 * k) | 1, c = (w - 1) / 2, p = new Pix(w, Math.round(rope + 25 * k)), dark = at(tone, 0.3), lit = at(tone, 0.62);
  p.line(c, 0, c, rope, lit);
  p.disc(c + k, rope + 2 * k, 2.1 * k, dark); p.set(c + k * 2, rope + k, lit);
  p.poly([c - 2.4 * k, rope + 4 * k, c + 2.6 * k, rope + 4 * k, c + 3.4 * k, rope + 15 * k, c - 3 * k, rope + 16 * k], (_, __, u) => (u * tone.side > 0.4 ? lit : dark));
  for (const s of [-1, 1]) { p.line(c + s * 2.4 * k, rope + 5 * k, c + s * 3 * k, rope + 13 * k, dark, k); p.line(c + s * 1.3 * k, rope + 15 * k, c + s * 1.5 * k, rope + 22 * k, dark, k); }
  return swing(p, c, Math.min(5, rope * 0.12));
}
/** Barba-de-velho. */
export function moss(w: number, h: number, tone: Tone, seed: number): Strip {
  const p = new Pix(w, h);
  for (let x = 0; x < w; x++) { const side = Math.abs(x / w * 2 - 1), l = h * (0.25 + hash(x, seed) * 0.75) * (1 - side * 0.5); for (let y = Math.round(side * side * w * 0.4); y < l; y++) if (hash(x, y + seed) < 0.94 - y / h * 0.3) p.set(x, y, at(tone, 0.55 - y / h * 0.3 + (hash(x, seed + 1) - 0.5) * 0.3)); }
  return swing(p, w / 2, h * 0.09, 2.4);
}
/** Queda de lava ou água em laço. */
export function fall(w: number, h: number, colors: Color[], seed = 0): Strip {
  const n = 8, loop = 16;
  return strip(w + 6, h, n, w / 2 + 3, 0, (set, f) => {
    for (let y = 0; y < h; y++) {
      const half = w / 2 + (y / h) ** 3 * 2.6, bend = Math.round(Math.sin(y * 0.05 + seed) * 1.2);
      for (let i = -Math.floor(half); i <= half; i++) {
        const yy = (((y - f * 2) % loop) + loop) % loop, v = noise(i * 0.8 + seed * 7 + 50, yy / 4) * 0.7 + Math.abs(i) / half * 0.55;
        set(w / 2 + 3 + i + bend, y, colors[Math.min(colors.length - 1, Math.floor(v * colors.length))]);
      }
    }
  });
}
/** Brilho que se abre e fecha na água. */
export function glint(w: number, color: Color): Strip {
  return strip(w, 3, 8, w / 2, 1, (set, f) => {
    const l = Math.sin((f / 8) * Math.PI) * w * 0.5;
    for (let i = -Math.floor(l); i <= l; i++) { set(w / 2 + i, 1, color, 255 * (1 - Math.abs(i) / (l + 1))); if (Math.abs(i) < l * 0.4) set(w / 2 + i + 2, 2, color, 90); }
  });
}
/** Feixe de luz oblíquo, suave por ser translúcido. `slant` é o quanto anda por pixel descido. */
export function shaft(w: number, h: number, slant: number, color: Color, strength = 0.4): Strip {
  const p = new Pix(Math.ceil(w * 1.6 + Math.abs(slant) * h), h), x0 = slant < 0 ? Math.abs(slant) * h : 0;
  for (let y = 0; y < h; y++) {
    const wide = w * (1 + (y / h) * 0.6), fade = strength * (1 - y / h) ** 0.8;
    for (let i = 0; i < wide; i++) {
      const u = i / wide, a = Math.sin(u * Math.PI) ** 1.4 * fade * (0.72 + 0.28 * Math.sin(u * 17 + 1));
      p.set(x0 + slant * y + i, y, color, Math.floor(a * 255));
    }
  }
  return { canvas: p.flush(), w: p.w, h, n: 1, ox: x0 + w / 2, oy: 0 };
}

/** Ave ao longe: três poses de asa. */
export function crow(color: Color): Strip {
  return strip(11, 8, 6, 5, 4, (set, f) => {
    const lift = [3, 2, 0, -2, 0, 2][f];
    for (let i = -4; i <= 4; i++) { const u = Math.abs(i) / 4; set(5 + i, 4 - Math.round(lift * Math.sin(u * 2)), color); if (u < 0.6) set(5 + i, 5 - Math.round(lift * Math.sin(u * 2)), color); }
    set(6, 4, color); set(3, 5, color);
  });
}
/** Dragão em voo, de perfil, virado para a direita. */
export function dragon(color: Color, edge: Color): Strip {
  const n = 8, w = 92, h = 58, p = new Pix(w * n, h);
  for (let f = 0; f < n; f++) {
    const x = f * w, lift = Math.cos((f / n) * Math.PI * 2), y = 32 - lift * 2;
    const put = (pts: number[], c: Color) => p.poly(pts.map((v, i) => (i % 2 ? v : v + x)), c);
    const wing = (rx: number, back: number, c: Color) => {
      const ty = y - 24 * lift - 3, tx = rx - 8;
      put([rx + 5, y - 2, tx + 3, ty, tx - back, ty + 9 + 5 * lift, tx - back + 6, ty + 12 + 7 * lift, tx - back - 2, y - 6 * lift + 3, tx - back + 11, y - 5 * lift, rx - 9, y + 2], c);
      p.line(x + rx + 5, y - 2, x + tx + 3, ty, edge); p.line(x + tx + 3, ty, x + tx - back, ty + 9 + 5 * lift, edge);
    };
    wing(52, 15, mix(color, edge, 0.35));
    // Cauda, corpo, pescoço e cabeça
    for (let i = 0; i <= 30; i++) p.disc(x + 4 + i * 1.2, y + 3 + Math.sin(i * 0.22 + (f / n) * 6.28) * 2.4, 0.6 + i * 0.09, color);
    for (let i = 0; i <= 18; i++) p.disc(x + 38 + i, y + 2 - i * 0.12, 3.2 + Math.sin((i / 18) * Math.PI) * 1.6, color);
    for (let i = 0; i <= 18; i++) p.disc(x + 55 + i, y - Math.sin(i * 0.16) * 4.5, 2.6 - i * 0.06, color);
    put([72, y - 3, 83, y + 1, 82, y + 3, 72, y + 2], color); p.line(x + 72, y - 3, x + 67, y - 7, color); p.line(x + 73, y - 2, x + 69, y - 4, color);
    for (const lx of [42, 50]) { p.line(x + lx, y + 5, x + lx - 4, y + 9, color, 2); p.line(x + lx - 4, y + 9, x + lx - 7, y + 9, color); }
    wing(50, 21, color);
  }
  return { canvas: p.flush(), w, h, n, ox: w / 2, oy: h / 2 };
}
