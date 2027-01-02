// Cenários: céu, serra, prédios sorteados e pista, em camadas que correm em velocidades diferentes.
import { Pix, bayer, mix, seeded, type Color } from './pix';
import type { PlaceId, Sky } from '../data';

export const H = 240, GROUND = 176;
export interface Mood { sky: Color[]; haze: Color; light: Color; shade: Color; sun: [number, number, number, Color] | null; lamps: boolean; tint: number }
export const MOODS: Record<Sky, Mood> = {
  limpo: { sky: [0x3f7f8c, 0x7fb3a6, 0xd9d6a4, 0xf3e3b0], haze: 0xb9cfae, light: 0xfff0c0, shade: 0x2b3a45, sun: [0.7, 62, 15, 0xfff8dc], lamps: false, tint: 0 },
  poente: { sky: [0x43305a, 0x9c4a5c, 0xe8804e, 0xfacb78], haze: 0xd98a62, light: 0xffc47a, shade: 0x35223c, sun: [0.66, 112, 23, 0xfff0b0], lamps: false, tint: 0.16 },
  chuva: { sky: [0x26343d, 0x3c5058, 0x5d7474, 0x82958a], haze: 0x6d8480, light: 0xb8ccc4, shade: 0x1b262e, sun: null, lamps: true, tint: 0.28 },
  neblina: { sky: [0x93a695, 0xa9b9a2, 0xc2cbae, 0xd5d8ba], haze: 0xc0caae, light: 0xe8ead0, shade: 0x53645f, sun: [0.6, 70, 12, 0xeef0d6], lamps: false, tint: 0.2 },
  noite: { sky: [0x0c1526, 0x152a3e, 0x21455a, 0x3c6a70], haze: 0x27495a, light: 0x8fb8c4, shade: 0x0a111c, sun: [0.74, 44, 11, 0xe6f0e0], lamps: true, tint: 0.5 },
};

const GLYPH: Record<string, string> = { A: '69f99', B: 'e9e9e', C: '78887', D: 'e999e', E: 'f8e8f', F: 'f8e88', G: '78b97', H: '99f99', I: '72227', J: '11196', L: '8888f', M: '9ff99', N: '9db99', O: '69996', P: 'e9e88', Q: '699a5', R: 'e9ea9', S: '78617', T: '72222', U: '99996', V: '99966', X: '96669', Z: 'f124f', '0': '69996', '1': '26227', '2': 'e168f', '5': 'f8e1e', K: '9aca9', ' ': '00000' };
export function text(p: Pix, s: string, x: number, y: number, c: Color, k = 1) {
  for (const raw of s) {
    const ch = raw.normalize('NFD')[0], mark = raw.normalize('NFD')[1], g = GLYPH[ch];
    if (mark === '\u0301') { p.rect(x + 2 * k, y - 2 * k, k, k, c); p.rect(x + k, y - k, k, k, c); } else if (mark) { p.rect(x, y - k, k, k, c); p.rect(x + k, y - 2 * k, k, k, c); p.rect(x + 2 * k, y - k, k, k, c); }
    if (g) for (let j = 0; j < 5; j++) { const row = parseInt(g[j], 16) || 0; for (let i = 0; i < 4; i++) if (row & (8 >> i)) p.rect(x + i * k, y + j * k, k, k, c); }
    x += 5 * k;
  }
}
const textW = (s: string, k: number) => s.length * 5 * k - k;

export function sky(w: number, kind: Sky, seed: number): HTMLCanvasElement {
  const p = new Pix(w, H), m = MOODS[kind], r = seeded(seed);
  p.gradient(0, GROUND + 4, m.sky, 9);
  if (kind === 'noite') for (let i = 0; i < 90; i++) p.set(r() * w, r() * 100, r() < 0.2 ? 0xf2f6e6 : 0x7fa3ad);
  if (m.sun) {
    const [sx, sy, sr, c] = m.sun, x = w * sx;
    p.disc(x, sy, sr * 3, (i, j, d) => (bayer(i, j) > d * 1.05 ? mix(m.sky[Math.min(3, 2)], c, 0.35) : null));
    p.disc(x, sy, sr, (i, j) => (kind === 'noite' && Math.hypot(i - x + 4, j - sy + 2) > sr + 1 ? mix(c, m.sky[1], 0.5) : c));
  }
  // Nuvens em camadas chatas, com a barriga mais escura.
  for (let i = 0; i < (kind === 'neblina' ? 3 : kind === 'chuva' ? 16 : 8); i++) {
    const x = r() * w, y = 14 + r() * (kind === 'chuva' ? 80 : 88), n = 3 + Math.floor(r() * 5), t = y / GROUND, base = mix(m.sky[Math.min(2, Math.floor(t * 4))], kind === 'chuva' ? 0x1a242b : m.light, kind === 'chuva' ? 0.35 : 0.28);
    for (let j = 0; j < n; j++) { const cx = x + (j - n / 2) * 13, cr = 5 + r() * 7; for (let dy = -cr; dy < 3; dy++) { const half = Math.sqrt(Math.max(0, cr * cr - dy * dy)) * 1.7; for (let dx = -half; dx < half; dx++) p.set(cx + dx, y + dy, dy > 0 ? mix(base, m.shade, 0.25) : dy < -cr * 0.5 ? mix(base, m.light, 0.35) : base); } }
  }
  return p.flush();
}

export function far(w: number, kind: Sky, seed: number): HTMLCanvasElement {
  const p = new Pix(w, H, true), m = MOODS[kind], r = seeded(seed + 1);
  const wave = (x: number, a: number, f: number, o: number) => Math.sin((x / w) * Math.PI * 2 * f + o) * a;
  const o = r() * 6, c1 = mix(m.haze, m.sky[2], 0.45), c2 = mix(m.haze, m.shade, 0.24);
  for (let x = 0; x < w; x++) {
    const y1 = 112 + wave(x, 15, 2, o) + wave(x, 6, 5, o * 2) + wave(x, 2, 13, o), y2 = 136 + wave(x, 8, 3, o + 2) + wave(x, 3, 9, o);
    for (let y = Math.round(y1); y < GROUND + 4; y++) p.set(x, y, mix(c1, m.haze, Math.min(1, Math.floor(((y - y1) / 40) * 5 + bayer(x, y)) / 5)));
    for (let y = Math.round(y2); y < GROUND + 4; y++) p.set(x, y, mix(c2, m.haze, Math.min(0.75, Math.floor(((y - y2) / 46) * 5 + bayer(x, y)) / 5)));
  }
  // Cidade ao longe e torres de transmissão.
  for (let x = r() * 30; x < w - 16; x += 9 + r() * 24) {
    if (r() < 0.25) continue;
    const bw = 7 + r() * 13, bh = 16 + r() * 42, c = mix(m.haze, m.shade, 0.34 + r() * 0.12), top = GROUND - 22 - bh;
    p.rect(x, top, bw, bh + 26, c);
    p.rect(x + bw - 2, top, 2, bh + 26, mix(c, m.light, 0.22));
    if (r() < 0.4) p.rect(x, top, bw * r(), 4 + r() * 6, c1);
    for (let j = top + 4; j < GROUND - 14; j += 4) for (let i = x + 2; i < x + bw - 3; i += 3) if (r() < 0.5) p.set(i, j, kind === 'noite' && r() < 0.07 ? 0xf5c766 : mix(c, m.shade, 0.35));
  }
  return p.flush();
}

/** Quarteirão do fundo: telhados e copas, entre a cidade distante e as fachadas. */
export function mid(w: number, kind: Sky, seed: number): HTMLCanvasElement {
  const p = new Pix(w, H, true), m = MOODS[kind], r = seeded(seed + 6), base = mix(m.haze, m.shade, 0.5);
  for (let x = -10; x < w;) {
    if (r() < 0.34) { // copas
      const n = 3 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const cx = x + i * 11, cy = GROUND - 26 - r() * 22, cr = 10 + r() * 8; p.disc(cx, cy, cr, (i2, j) => mix(mix(base, 0x2f5a38, 0.4), m.light, (j < cy - cr * 0.35 && i2 > cx - 2 ? 0.2 : 0) + bayer(i2, j) * 0.08)); p.rect(cx - 8, cy, 17, GROUND - cy + 2, mix(mix(base, 0x2f5a38, 0.4), m.shade, 0.18)); }
      x += n * 11 + 6; continue;
    }
    const bw = 30 + r() * 34, bh = 30 + r() * 52, top = GROUND - bh, c = mix(base, [0xa8705a, 0x8f9a8a, 0xb09a78, 0x6f8590][Math.floor(r() * 4)], 0.3);
    for (let y = Math.round(top); y < GROUND + 2; y++) for (let i = 0; i < bw; i++) p.set(x + i, y, mix(c, m.haze, Math.min(0.5, Math.floor(((y - top) / bh) * 4 + bayer(x + i, y)) / 9)));
    p.rect(x + bw - 3, top, 3, bh, mix(c, m.light, 0.25)); p.rect(x, top, 2, bh, mix(c, m.shade, 0.35));
    if (r() < 0.5) p.poly([x - 3, top, x + bw * 0.5, top - 11, x + bw + 3, top], (_a, _b, u) => mix(mix(base, 0x9a4a38, 0.4), m.light, Math.max(0, u) * 0.25)); else { p.rect(x - 1, top - 2, bw + 2, 3, mix(c, m.light, 0.18)); if (r() < 0.5) { p.rect(x + bw * 0.3, top - 15, 1, 13, mix(c, m.shade, 0.5)); p.rect(x + bw * 0.3 - 4, top - 13, 9, 1, mix(c, m.shade, 0.5)); } }
    for (let y = top + 7; y < GROUND - 12; y += 11) for (let i = 5; i < bw - 7; i += 9) p.rect(x + i, y, 4, 5, m.lamps && r() < 0.06 ? 0xe8a850 : mix(c, m.shade, 0.42));
    x += bw + r() * 12;
  }
  return p.flush();
}

type Paint = { p: Pix; m: Mood; r: () => number; dark: (c: Color, k?: number) => Color };
/** Mato que tomou conta: tufos com pontas claras. */
function weeds(q: Paint, x: number, y: number, w: number, h: number, c = 0x55703a) {
  for (let i = 0; i < w; i++) if (q.r() < 0.75) { const t = h * (0.3 + q.r() * 0.7), b = (q.r() - 0.4) * 2; for (let j = 0; j < t; j++) q.p.set(x + i + (b * j) / h, y - j, q.dark(j > t * 0.7 ? mix(c, 0xd8cf72, 0.4) : j < t * 0.3 ? mix(c, 0x10201c, 0.45) : c)); }
}
function tree(q: Paint, x: number, y: number, s: number) {
  const { p, r, dark } = q, c = [0x24402f, 0x3a5c35, 0x5a7c3c, 0x8a9c4a];
  p.line(x, y, x + 2, y - 30 * s, dark(0x3a2a22), 4); p.line(x + 1, y - 22 * s, x + 10 * s, y - 36 * s, dark(0x4a362a), 2); p.line(x + 1, y - 20 * s, x - 9 * s, y - 34 * s, dark(0x33251f), 2);
  const blobs = Array.from({ length: 9 }, () => [x + (r() - 0.5) * 34 * s, y - (32 + r() * 22) * s, (6 + r() * 6) * s]);
  for (const [bx, by, br] of blobs) p.disc(bx, by, br, (i, j, d) => (d > 0.85 && bayer(i, j) > 0.5 ? null : dark(c[Math.max(0, Math.min(3, Math.floor(1.6 + ((i - bx) - (j - by) * 1.2) / br + (bayer(i, j) - 0.5))))])));
}
function wall(q: Paint, x: number, y: number, w: number, h: number, c: Color, brick = true) {
  const { p, r, dark } = q, patches = Array.from({ length: Math.floor((w * h) / 900) + 1 }, () => [x + r() * w, y + r() * h, 3 + r() * 9]);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const v = (j - y) / h, open = brick && patches.some(([a, b, s]) => Math.abs(i - a) + Math.abs(j - b) * 1.4 < s + ((i * 7 + j * 3) % 4));
    let col = open ? ((j % 4 === 0 || (i + (Math.floor(j / 4) % 2) * 4) % 8 === 0) ? 0x6b4a3c : 0xa05c40) : mix(c, 0x3a3a30, Math.max(0, v - 0.55) * 0.8 * (bayer(i, j) > 0.4 ? 1 : 0.5));
    if (!open && (Math.sin(i * 1.7 + Math.floor(i / 5) * 3) > 0.93) && v < 0.5) col = mix(col, 0x2a2a28, 0.28);
    if (i >= x + w - 3) col = mix(col, 0xffe8b8, 0.22); else if (i < x + 3) col = mix(col, 0x1a1a28, 0.3);
    p.set(i, j, dark(col));
  }
}
function windowAt(q: Paint, x: number, y: number, w: number, h: number) {
  const { p, r, dark, m } = q, lit = m.lamps && r() < 0.1;
  p.rect(x - 1, y - 1, w + 2, h + 2, dark(0xb9ab8c));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, lit ? mix(0xf7b84e, 0x8a4a20, j / h) : dark((i + j) % 9 < 2 ? 0x5a7478 : 0x1e2a33));
  const k = r();
  if (k < 0.3) { p.line(x - 1, y + 2, x + w, y + h - 2, dark(0x9a744a), 3); p.line(x - 1, y + h - 3, x + w, y + 2, dark(0x7a5836), 3); }
  else if (k < 0.5) { p.poly([x, y, x + w * 0.6, y, x + w * 0.3, y + h * 0.5, x, y + h * 0.7], dark(0x0e141b)); } else if (!lit) p.rect(x + w / 2, y, 1, h, dark(0xb9ab8c));
  p.rect(x - 2, y + h + 1, w + 4, 2, dark(0xcfc2a0));
}
const PAINT = [0xc9a77a, 0x9fb3a0, 0xb97a5a, 0xd6c9a2, 0x7f9aa0, 0xc88f86, 0xa9a58f];
const SIGNS: Partial<Record<PlaceId, [Color, Color]>> = { mercado: [0xc8402f, 0xfff0c8], farmacia: [0xe8e4d0, 0xc8302a], hospital: [0xe8e4d0, 0x2c6c8c], delegacia: [0x2c4260, 0xe8e4d0], escola: [0x2f6f9a, 0xf5e6a8], ferro: [0xe0a82c, 0x2a2420], oficina: [0x5a646a, 0xe0dcc8], sitio: [0x7a5230, 0xf5e6c0], bairro: [0x2f6b50, 0xf0ead0], bloqueio: [0xc8302a, 0xfff4e0], vizinho: [0x6a4a30, 0xf5e6c0] };

function house(q: Paint, x: number, w: number, floors: number, sign?: [string, Color, Color], flat = false) {
  const { p, r, dark } = q, h = floors * 29 + 9, y = GROUND - h, c = PAINT[Math.floor(r() * PAINT.length)];
  if (!flat && floors < 3) { p.poly([x - 5, y + 2, x + w * 0.3, y - 15, x + w * 0.72, y - 15, x + w + 5, y + 2], (i, j, u) => dark(mix((j + Math.floor(i / 4)) % 4 === 0 ? 0x6b2f26 : 0xa8503a, 0xffd8a0, Math.max(0, u) * 0.25))); }
  else { p.rect(x - 2, y - 5, w + 4, 6, dark(mix(c, 0x2a2a30, 0.35))); p.rect(x - 2, y - 5, w + 4, 1, dark(mix(c, 0xffe8c0, 0.4))); if (r() < 0.6) { const tx = x + 6 + r() * (w - 26); p.rect(tx, y - 17, 15, 12, dark(0x4f86a0)); p.rect(tx + 11, y - 17, 4, 12, dark(0x7fb4c4)); p.rect(tx - 1, y - 18, 17, 2, dark(0x3a6478)); } }
  wall(q, x, y, w, h, c);
  for (let f = 0; f < floors - 1; f++) for (let i = 7; i < w - 14; i += 21) windowAt(q, x + i, y + 8 + f * 29, 12, 14);
  const gy = GROUND - 29;
  if (sign) {
    const k = textW(sign[0], 2) < w - 10 ? 2 : 1, tw = textW(sign[0], k), sw = Math.min(w - 2, tw + 12), tall = /[^A-Z0-9 ]/.test(sign[0]) ? k : 0, sh = 5 * k + 7 + tall, sx = x + (w - sw) / 2, sy = gy - sh + 3;
    p.rect(sx - 1, sy + 1, sw + 2, sh + 1, dark(0x1a1a20)); p.rect(sx, sy, sw, sh, dark(sign[1])); p.rect(sx, sy, sw, 1, dark(mix(sign[1], 0xffffff, 0.4)));
    text(p, sign[0], sx + (sw - tw) / 2, sy + 3.5 + tall, dark(sign[2], 0.5), k);
    // Porta de aço meio aberta e toldo rasgado.
    const dw = w * 0.56, dx = x + 6; p.rect(dx, gy + 6, dw, 23, dark(0x12161c)); for (let j = 0; j < 9 + r() * 8; j++) p.rect(dx, gy + 6 + j, dw, 1, dark(j % 3 ? 0x8a9090 : 0x565e62));
    for (let i = 0; i < dw; i += 11) { p.rect(dx + i + 2, GROUND - 8 - (i % 3) * 2, 6, 8 + (i % 3) * 2, dark(0x3a3a3c)); }
    for (let i = 0; i < w - 4; i++) { const t = 5 + (i % 8 < 4 ? 1 : 0) - (r() < 0.06 ? 3 : 0); for (let j = 0; j < t; j++) p.set(x + 2 + i + j * 0.3, gy + 4 + j, dark(Math.floor(i / 8) % 2 ? sign[1] : 0xe6dcc0)); }
    windowAt(q, x + dw + 12, gy + 11, Math.max(6, w - dw - 20), 11);
  } else {
    const dx = x + 8 + r() * (w - 34); p.rect(dx, gy + 5, 13, 24, dark(0x3a2a22)); p.rect(dx + 1, gy + 6, 11, 23, dark([0x6a4430, 0x3f6a70, 0x7a3a30][Math.floor(r() * 3)])); p.set(dx + 10, gy + 18, dark(0xe8c860));
    windowAt(q, dx > x + w / 2 ? x + 8 : x + w - 22, gy + 8, 13, 11);
  }
  if (r() < 0.5) for (let i = 0; i < 26; i++) { const ix = x + w - 2 - r() * 12, iy = y + r() * h * 0.8; p.rect(ix, iy, 2, 1 + r() * 3, dark(r() < 0.4 ? 0x7f9a44 : 0x3f5f34)); }
  weeds(q, x - 4, GROUND + 1, w + 8, 7);
}
export function car(q: Paint, x: number, y: number, kind: number, c: Color) {
  const { p, dark, r } = q, s = (i: number, j: number, u: number, base: Color) => dark(mix(base, j < y - 15 ? 0xffe8c0 : 0x1a1420, j < y - 15 ? 0.25 : Math.max(0, (j - y + 14) / 26) + (bayer(i, j) > 0.86 ? 0.15 : 0) - u * 0.05));
  const rust = (i: number, j: number, u: number) => s(i, j, u, Math.sin(i * 0.23 + x) + Math.sin(j * 0.6 + i * 0.11) * 0.7 + (j - y + 12) * 0.09 > 1.25 + bayer(i, j) * 0.5 ? 0x8a4a2a : c);
  for (let i = -3; i < (kind ? 62 : 54); i++) p.set(x + i, y + 1, dark(0x14161a));
  if (kind) { // Kombi
    p.poly([x, y - 4, x, y - 17, x + 3, y - 30, x + 8, y - 33, x + 52, y - 33, x + 57, y - 28, x + 59, y - 16, x + 59, y - 4], (i, j, u) => (j < y - 18 ? s(i, j, u, 0xe2dcc4) : rust(i, j, u)));
    for (let i = 0; i < 4; i++) { p.rect(x + 7 + i * 11, y - 28, 9, 9, dark(0x1c2a32)); if (i % 2) p.line(x + 8 + i * 11, y - 21, x + 14 + i * 11, y - 27, dark(0x6f9095)); }
    p.poly([x + 51, y - 28, x + 55, y - 27, x + 57, y - 19, x + 51, y - 19], dark(0x24343c)); p.rect(x, y - 18, 59, 1, dark(0xf0ead4)); p.rect(x + 57, y - 12, 3, 4, dark(0xf0e4a8));
  } else { // Fusca
    p.poly([x, y - 5, x + 2, y - 12, x + 10, y - 17, x + 17, y - 27, x + 31, y - 28, x + 39, y - 17, x + 48, y - 14, x + 51, y - 5], rust);
    p.poly([x + 15, y - 18, x + 19, y - 25, x + 25, y - 26, x + 25, y - 18], dark(0x1c2a32)); p.poly([x + 27, y - 18, x + 27, y - 26, x + 31, y - 25, x + 36, y - 18], dark(0x26363e)); p.line(x + 29, y - 19, x + 32, y - 24, dark(0x7fa0a4)); p.rect(x + 48, y - 12, 3, 3, dark(0xf0e4a8));
  }
  for (const wx of kind ? [13, 47] : [11, 41]) { p.disc(x + wx, y - 4, 6, dark(0x17171b)); p.disc(x + wx, y - 4, 2.6, dark(0x8d9190)); }
  if (r() < 0.6) weeds(q, x + 18, y + 2, 16, 8);
}
function pole(q: Paint, x: number) {
  const { p, dark } = q;
  p.rect(x, 46, 4, GROUND - 46, dark(0x6a5a4a)); p.rect(x + 3, 46, 1, GROUND - 46, dark(0xa8927a)); p.rect(x - 12, 54, 28, 3, dark(0x4f4238)); p.rect(x - 9, 64, 22, 2, dark(0x4f4238));
  for (const i of [-11, -4, 7, 14]) p.rect(x + i, 50, 2, 4, dark(0xb8c8b8)); p.rect(x - 7, 70, 7, 13, dark(0x7d8480));
}

const PLAIN: Record<PlaceId, number> = { mercado: 2, farmacia: 3, bairro: 1, ferro: 1, sitio: 0, escola: 2, delegacia: 2, hospital: 4, oficina: 2, bloqueio: 0, vizinho: 0 };
export function town(w: number, place: PlaceId, sign: string, kind: Sky, seed: number): HTMLCanvasElement {
  const p = new Pix(w, H, true), m = MOODS[kind], r = seeded(seed + 2), dark = (c: Color, k = 1) => mix(mix(c, m.haze, 0.13 * k), m.shade, m.tint * k);
  const q: Paint = { p, m, r, dark }, rural = place === 'sitio' || place === 'bloqueio' || place === 'vizinho';
  let n = 0;
  for (let x = 4; x < w - 90;) {
    const main = n % 3 === 1; n++;
    if (rural && !main) {
      if (r() < 0.65) { tree(q, x + 20, GROUND, 0.9 + r() * 0.6); x += 40 + r() * 20; }
      else { for (let i = 0; i < 5; i++) { p.rect(x + i * 13, GROUND - 17, 3, 18, dark(0x6a4a32)); } p.rect(x, GROUND - 14, 55, 2, dark(0x8a6a48)); p.rect(x, GROUND - 7, 55, 2, dark(0x7a5a3c)); x += 62; }
      weeds(q, x - 50, GROUND + 1, 60, 10); continue;
    }
    if (place === 'ferro' && main) { // Pilha de carros
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2 - (j > 1 ? 1 : 0); i++) car(q, x + 6 + i * 54 + j * 9, GROUND - j * 25, 0, [0xa8402f, 0x4f86a0, 0xc9a03a, 0x6a7a5a][Math.floor(r() * 4)]);
      const s = SIGNS.ferro!; p.rect(x + 108, GROUND - 46, 3, 46, dark(0x4a4a4a)); p.rect(x + 84, GROUND - 58, 50, 15, dark(s[0])); text(p, sign, x + 94, GROUND - 53, dark(s[1], 0.5)); x += 142; continue;
    }
    if (main) { const bw = place === 'hospital' || place === 'escola' ? 128 : 92, s = SIGNS[place] ?? [0x888888, 0xffffff]; house(q, x, bw, Math.max(1, PLAIN[place] || 1), [sign, s[0], s[1]], place !== 'sitio'); x += bw + 10 + r() * 12; continue; }
    if (r() < 0.2) { tree(q, x + 20, GROUND, 1 + r() * 0.5); weeds(q, x, GROUND + 1, 44, 12); x += 46; continue; }
    if (r() < 0.22) { const bw = 50 + r() * 20; wall(q, x, GROUND - 24, Math.round(bw), 24, 0xb5ae98); const tag = ['FUJA', 'DEUS VÊ', 'SEM ÁGUA', 'MORTOS', 'VOLTE'][Math.floor(r() * 5)]; text(p, tag, x + 8, GROUND - 16, dark(0xa8302a, 0.6), 1); weeds(q, x, GROUND + 1, bw, 10); x += bw + 6; continue; }
    const bw = 48 + Math.floor(r() * 4) * 9; house(q, x, bw, 1 + Math.floor(r() * (place === 'hospital' || place === 'oficina' ? 4 : 2.6))); x += bw + 4 + r() * 12;
  }
  for (let x = 40; x < w - 20; x += 170) pole(q, x);
  for (let x = 0; x < w; x++) { const u = ((x - 40) % 170 + 170) % 170 / 170, sag = 4 * 11 * u * (1 - u); p.set(x, 50 + sag, dark(0x1c2024)); p.set(x, 52 + sag * 1.25, dark(0x1c2024)); }
  return p.flush();
}

export function road(w: number, kind: Sky, seed: number, cars = true): HTMLCanvasElement {
  const p = new Pix(w, H, true), m = MOODS[kind], r = seeded(seed + 3), dark = (c: Color, k = 1) => mix(mix(c, m.haze, 0.06 * k), m.shade, m.tint * k), q: Paint = { p, m, r, dark };
  const wet = kind === 'chuva';
  for (let y = GROUND; y < H; y++) for (let x = 0; x < w; x++) {
    const d = (y - GROUND) / (H - GROUND), b = bayer(x, y);
    let c: Color;
    if (y < GROUND + 7) c = y === GROUND + 6 ? 0x5a5a54 : y === GROUND + 5 ? 0xc9c3a8 : (x + y * 3) % 23 === 0 ? 0x77756a : 0xa39d88;
    else { c = mix(0x565a60, 0x363a44, Math.floor(d * 5 + b) / 5); const g = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, n = g - Math.floor(g); if (n > 0.93) c = mix(c, 0xa8a898, 0.25); else if (n < 0.06) c = mix(c, 0x14161c, 0.35); }
    if (wet && y > GROUND + 7 && Math.sin(x * 0.045 + y * 0.2) + Math.sin(x * 0.013 - y * 0.31) > 0.75) c = mix(c, m.sky[3], 0.35 + 0.2 * b);
    p.set(x, y, dark(c));
  }
  for (let x = 0; x < w; x += 64) for (let j = 0; j < 4; j++) for (let i = 0; i < 34; i++) if (r() > 0.13) p.set(x + i - j, GROUND + 26 + j, dark(j ? 0xd8a838 : 0xf0cc68));
  for (let i = 0; i < w / 42; i++) { let x = r() * w, y = GROUND + 12 + r() * 46; for (let j = 0; j < 26; j++) { p.set(x, y, dark(0x1c1e24)); x += 1; y += Math.round((r() - 0.5) * 2.4); y = Math.max(GROUND + 9, y); } if (r() < 0.5) weeds(q, x - 6, y, 9, 6); }
  for (let i = 0; i < w / 60; i++) { const x = r() * w, y = GROUND + 12 + r() * 44, k = r(); if (k < 0.35) { for (let j = 0; j < 14; j++) p.rect(x + r() * 13 - 6, y + r() * 4 - 2, 1 + r() * 4, 1, dark(0x5f1c1c)); } else if (k < 0.7) { p.rect(x, y, 5, 3, dark(0xd8d0b8)); p.rect(x + 1, y + 1, 3, 1, dark(0x8a8a80)); } else { p.rect(x, y - 2, 3, 4, dark(0xb8452e)); p.rect(x, y - 2, 3, 1, dark(0xe8e0c8)); } }
  if (cars) for (let x = 20 + r() * 50; x < w - 30; x += 70 + r() * 90) litter(q, Math.round(x), GROUND + 5);
  if (cars) for (let x = 60 + r() * 80; x < w - 80; x += 190 + r() * 150) car(q, Math.round(x), GROUND + 15, r() < 0.45 ? 1 : 0, [0x4f8a8c, 0xc9a03a, 0xa8402f, 0xd6cba8, 0x5a7a4a][Math.floor(r() * 5)]);
  return p.flush();
}
/** O que sobrou na calçada: lixeiras, pneus, cones, carrinhos e placas. */
function litter(q: Paint, x: number, y: number) {
  const { p, r, dark } = q, k = Math.floor(r() * 6);
  if (k === 0) { p.rect(x, y - 15, 11, 15, dark(0x2f6f5a)); p.rect(x + 8, y - 15, 3, 15, dark(0x5fa888)); p.rect(x - 1, y - 17, 13, 3, dark(0x234a3e)); p.disc(x - 4, y - 3, 4, dark(0x1f2226)); p.set(x - 3, y - 5, dark(0x6a7074)); }
  if (k === 1) for (let i = 0; i < 3; i++) { p.rect(x - i % 2, y - 5 - i * 5, 15, 5, dark(0x1c1d22)); p.rect(x + 1 - i % 2, y - 5 - i * 5, 13, 1, dark(0x565b62)); p.rect(x + 11, y - 4 - i * 5, 3, 3, dark(0x3a3e45)); }
  if (k === 2) for (const i of [0, 13]) { p.poly([x + i, y, x + 3 + i, y - 12, x + 5 + i, y - 12, x + 8 + i, y], (_a, b) => dark((b - y + 12) % 7 < 3 ? 0xe8662c : 0xf0ead8)); p.rect(x - 1 + i, y - 1, 11, 2, dark(0xb84a1e)); }
  if (k === 3) { p.line(x, y - 15, x + 3, y - 6, dark(0xa8b4b4)); p.rect(x + 2, y - 14, 15, 8, dark(0x6f7c80)); for (let i = 0; i < 15; i += 3) p.rect(x + 2 + i, y - 14, 1, 8, dark(0xc3cfd0)); p.rect(x + 2, y - 14, 15, 1, dark(0xd8402c)); p.rect(x + 3, y - 5, 13, 1, dark(0xa8b4b4)); for (const i of [4, 14]) p.disc(x + i, y - 2, 1.6, dark(0x1c1d22)); }
  if (k === 4) { p.rect(x + 4, y - 38, 2, 38, dark(0x8d9690)); p.poly([x - 4, y - 42, x + 5, y - 51, x + 14, y - 42, x + 5, y - 33], dark(0x1f1c14)); p.poly([x - 2, y - 42, x + 5, y - 49, x + 12, y - 42, x + 5, y - 35], dark(0xf2c230)); p.rect(x + 4, y - 46, 2, 5, dark(0x1f1c14)); p.rect(x + 4, y - 39, 2, 2, dark(0x1f1c14)); }
  if (k === 5) { p.rect(x, y - 9, 7, 9, dark(0xc43d2c)); p.rect(x + 5, y - 9, 2, 9, dark(0xf07a5a)); p.disc(x + 3, y - 10, 3, dark(0xc43d2c)); p.rect(x - 2, y - 7, 11, 2, dark(0x8a2418)); }
  weeds(q, x - 3, y + 1, 18, 5);
}
/** Primeiro plano em silhueta, para dar profundidade. */
export function front(w: number, kind: Sky, seed: number): HTMLCanvasElement {
  const p = new Pix(w, H, true), m = MOODS[kind], r = seeded(seed + 4), c = mix(m.shade, 0x07090e, 0.5), q: Paint = { p, m, r, dark: (x) => mix(x, c, 0.86) };
  for (let x = r() * 60; x < w; x += 90 + r() * 170) {
    weeds(q, x, H, 30 + r() * 40, 16 + r() * 14);
  }
  return p.flush();
}

// ---------- Acampamento ----------

export const CAMP_W = 560;
export interface CampArt { builds: Record<'cerca' | 'torre' | 'horta' | 'dormitorio' | 'deposito' | 'oficina' | 'enfermaria' | 'radio', number>; fence: number; kind: Sky }
/** O posto desenhado conforme as obras: cada nível deixa marca visível. */
export function camp({ builds: b, kind }: CampArt): HTMLCanvasElement {
  const p = new Pix(CAMP_W, H), m = MOODS[kind], r = seeded(7), dark = (c: Color, k = 1) => mix(mix(c, m.haze, 0.08 * k), m.shade, m.tint * k), q: Paint = { p, m, r, dark };
  tree(q, 128, GROUND, 1.5); tree(q, 372, GROUND - 2, 1.1); tree(q, 445, GROUND, 1.5); tree(q, 520, GROUND - 1, 1.3); weeds(q, 350, GROUND + 1, 210, 11); car(q, 462, GROUND + 4, 1, 0x6a7a5a);
  // Loja do posto (depósito)
  wall(q, 136, GROUND - 46, 82, 46, 0xd9d2b8); p.rect(133, GROUND - 53, 88, 9, dark(0x1f6b4c)); p.rect(133, GROUND - 53, 88, 1, dark(0x6fb890)); p.rect(133, GROUND - 46, 88, 2, dark(0xe8b92e));
  text(p, 'CONVENIÊNCIA', 148, GROUND - 50, dark(0xf4f0dc, 0.4));
  windowAt(q, 144, GROUND - 32, 20, 15); p.rect(172, GROUND - 32, 15, 32, dark(0x24343c)); p.rect(173, GROUND - 31, 6, 31, dark(0x4f747a)); windowAt(q, 194, GROUND - 32, 17, 15);
  for (let i = 0; i < Math.min(10, b.deposito * 2); i++) { const x = 190 + (i % 4) * 10 - Math.floor(i / 4) * -4, y = GROUND - 9 - Math.floor(i / 4) * 9; p.rect(x, y, 9, 9, dark(i % 3 ? 0xa8794a : 0x6b7f5a)); p.rect(x, y, 9, 1, dark(0xe0b880)); p.rect(x + 4, y + 1, 1, 8, dark(0x5f3f26)); }
  // Ônibus-dormitório
  const bx = 14, by = GROUND - 1, bus = 0xd8a030;
  p.poly([bx, by - 5, bx, by - 40, bx + 4, by - 44, bx + 98, by - 44, bx + 104, by - 38, bx + 106, by - 20, bx + 106, by - 5], (i, j) => dark(j > by - 21 && j < by - 16 ? 0x1f6b4c : Math.sin(i * 0.19) + Math.sin(j * 0.5 + i * 0.07) * 0.6 + (j - by + 16) * 0.07 > 1.3 + bayer(i, j) * 0.5 ? 0x8a4a2a : mix(bus, j < by - 40 ? 0xfff0c0 : 0x3a2020, j < by - 40 ? 0.4 : Math.max(0, (j - by + 22) / 40))));
  for (let i = 0; i < 7; i++) { const lit = m.lamps && i <= b.dormitorio; p.rect(bx + 5 + i * 13, by - 37, 11, 13, lit ? 0xf3b350 : dark(0x22323a)); if (i < b.dormitorio) p.rect(bx + 5 + i * 13, by - 37, 11, 4, lit ? 0xc8743a : dark([0xa8402f, 0x3f6f7a, 0x7a4a6a][i % 3])); else if (!lit) p.line(bx + 6 + i * 13, by - 26, bx + 12 + i * 13, by - 36, dark(0x6f9095)); }
  p.rect(bx + 96, by - 37, 7, 30, dark(0x2a3a40)); for (const x of [20, 82]) { p.disc(bx + x, by - 3, 8, dark(0x17171b)); p.disc(bx + x, by - 3, 3, dark(0x8d9190)); }
  if (b.dormitorio > 2) { p.poly([bx + 10, by - 45, bx + 30, by - 58, bx + 52, by - 45], (_i, _j, u) => dark(mix(0x5b6b3a, 0xfff0c0, Math.max(0, u) * 0.3))); p.rect(bx + 28, by - 52, 4, 7, dark(0x1c2418)); }
  if (b.dormitorio > 5) { p.rect(bx + 58, by - 58, 34, 14, dark(0x8a6a48)); for (let i = 0; i < 34; i += 5) p.rect(bx + 58 + i, by - 58, 1, 14, dark(0x5f452e)); p.rect(bx + 55, by - 61, 40, 3, dark(0x7d8480)); }
  // Cobertura das bombas
  for (const x of [226, 288]) { p.rect(x, GROUND - 66, 6, 70, dark(0xcfc8ae)); p.rect(x, GROUND - 66, 2, 70, dark(0x8a8674)); p.rect(x + 5, GROUND - 66, 1, 70, dark(0xf4ecd0)); }
  p.rect(208, GROUND - 80, 104, 15, dark(0x1f6b4c)); p.rect(208, GROUND - 80, 104, 2, dark(0x7fc8a0)); p.rect(208, GROUND - 68, 104, 3, dark(0xe8b92e)); p.rect(208, GROUND - 65, 104, 2, dark(0x143a2c));
  text(p, 'POSTO', 234, GROUND - 78, dark(0xf4f0dc, 0.4), 2);
  // Oficina sob a cobertura
  p.rect(238, GROUND - 24, 11, 25, dark(0xc43d2c)); p.rect(239, GROUND - 21, 9, 7, dark(0x1c2a32)); p.rect(238, GROUND - 24, 11, 1, dark(0xff9a80)); p.line(249, GROUND - 12, 253, GROUND - 3, dark(0x17171b), 2);
  if (b.oficina) {
    p.rect(256, GROUND - 13, 30, 3, dark(0xa8794a)); p.rect(258, GROUND - 10, 3, 11, dark(0x6a4a32)); p.rect(281, GROUND - 10, 3, 11, dark(0x6a4a32)); p.rect(260, GROUND - 18, 8, 5, dark(0x7d8480)); p.rect(272, GROUND - 16, 6, 3, dark(0xb8452e));
    p.rect(254, GROUND - 44, 32, 19, dark(0x6a4a32)); for (let i = 0; i < Math.min(6, b.oficina + 1); i++) { p.rect(257 + i * 5, GROUND - 42, 1, 9 + (i % 3) * 3, dark(0xc0c8c4)); p.rect(256 + i * 5, GROUND - 42, 3, 3, dark(i % 2 ? 0xc43d2c : 0x8d9190)); }
    if (b.oficina > 3) { p.disc(292 + 8, GROUND - 7, 7, dark(0x5a646a)); p.disc(300, GROUND - 7, 3, dark(0x2a2e34)); }
  }
  // Rádio no telhado
  if (b.radio) { const top = GROUND - 84 - 20 - b.radio * 3; p.line(296, GROUND - 80, 300, top, dark(0xa8b0ac)); p.line(304, GROUND - 80, 300, top, dark(0x7d8480)); for (let y = GROUND - 84; y > top + 4; y -= 6) p.line(297, y, 303, y - 3, dark(0x8d9690)); p.rect(300, top - 5, 1, 6, dark(0xd0d8d0)); p.rect(299, top - 6, 3, 2, 0xe0392b); if (b.radio > 2) { p.disc(292, top + 14, 6, (i, j, d) => dark(mix(0xd8dcd0, 0x6a7474, d * 0.8 - (i - 292) * 0.05 + (j - top) * 0))); p.rect(288, top + 9, 1, 3, dark(0x4a4a4a)); } }
  return p.flush();
}
/** O que fica na frente das pessoas: horta, barraca, cerca e torre. */
export function campFront({ builds: b, fence, kind }: CampArt): { back: HTMLCanvasElement; fence: HTMLCanvasElement } {
  const m = MOODS[kind], dark = (c: Color, k = 1) => mix(mix(c, m.haze, 0.05 * k), m.shade, m.tint * k);
  const p = new Pix(CAMP_W, H);
  if (b.horta) {
    const rows = Math.min(3, 1 + Math.floor(b.horta / 3));
    for (let j = 0; j < rows; j++) {
      const y = GROUND + 13 + j * 9, x0 = 28 - j * 6, w = 62 + Math.min(4, b.horta) * 6;
      p.rect(x0, y - 2, w, 6, dark(0x4a3424)); p.rect(x0, y - 2, w, 1, dark(0x7a5636)); p.rect(x0 - 1, y + 3, w + 2, 2, dark(0x8a6a48));
      for (let i = 3; i < w - 3; i += 7) { const k = (i + j) % 3, hgt = 5 + (i % 4); p.line(x0 + i, y, x0 + i, y - hgt, dark(0x3f6f34)); p.rect(x0 + i - 2, y - hgt, 2, 2, dark(0x6fa040)); p.rect(x0 + i + 1, y - hgt + 2, 2, 2, dark(0x88b848)); if (k === 0) p.rect(x0 + i - 1, y - 4, 2, 2, dark(0xd8402c)); if (k === 1 && b.horta > 3) p.rect(x0 + i, y - hgt - 1, 2, 2, dark(0xe8b92e)); }
    }
  }
  if (b.enfermaria) {
    const x = 112, y = GROUND + 6, w = 34 + Math.min(14, b.enfermaria * 3);
    p.poly([x - 4, y, x + w / 2, y - 32, x + w + 4, y], (i, j, u) => dark(mix(0xe6e0cc, u < -0.1 ? 0x6a7a7a : 0xffffff, Math.abs(u) * 0.4 + (i % 11 === 0 && j > 0 ? 0.1 : 0)))); p.poly([x + w / 2 - 7, y, x + w / 2, y - 21, x + w / 2 + 7, y], dark(0x2a3634));
    p.rect(x + w / 2 + 9, y - 13, 7, 3, dark(0xd0392b)); p.rect(x + w / 2 + 11, y - 15, 3, 7, dark(0xd0392b));
  }
  const f = new Pix(CAMP_W, H), qf: Paint = { p: f, m, r: seeded(3), dark }, X = 330;
  if (b.torre) {
    const t = GROUND - 62 - Math.min(18, b.torre * 3), x = 296;
    for (const [a, c] of [[x - 1, x + 3], [x + 27, x + 23]]) { f.line(a, GROUND + 10, c, t + 14, dark(0x5f452e), 3); f.line(a + 1, GROUND + 10, c + 1, t + 14, dark(0xa07a50)); }
    for (let y = GROUND - 4; y > t + 20; y -= 17) { f.line(x + 2, y, x + 24, y - 14, dark(0x7a5a3c)); f.line(x + 24, y, x + 2, y - 14, dark(0x6a4a32)); }
    f.rect(x - 4, t + 11, 34, 4, dark(0x8a6a48)); f.rect(x - 4, t + 2, 34, 9, dark(b.torre > 4 ? 0x6d787c : 0x7a5a3c)); for (let i = 0; i < 34; i += 6) f.rect(x - 4 + i, t + 2, 1, 9, dark(0x3f3024)); f.rect(x - 4, t + 2, 34, 1, dark(0xc8a878));
    f.rect(x - 2, t - 14, 2, 17, dark(0x5f452e)); f.rect(x + 26, t - 14, 2, 17, dark(0x5f452e)); f.poly([x - 8, t - 13, x + 4, t - 22, x + 24, t - 22, x + 34, t - 13], (i, _j, u) => dark(mix(i % 5 ? 0x8a5a3a : 0x5f3a28, 0xffe0b0, Math.max(0, u) * 0.3)));
    f.rect(x + 12, t - 3, 15, 2, dark(0x24282c)); f.rect(x + 27, t - 6, 5, 5, m.lamps ? 0xfff0b0 : dark(0xd8d8c0));
  }
  const lvl = b.cerca, hgt = 30 + Math.min(16, lvl * 2), hole = 1 - fence;
  for (let j = 0; j < 5; j++) {
    const x = X + 8 - j * 3, y = GROUND + 8 + j * 11, rr = qf.r, broken = rr() < hole * 1.15 - 0.1 * (j % 2), h = broken ? hgt * 0.35 : hgt - rr() * 4;
    if (lvl < 3) { for (let i = 0; i < 3; i++) { const ph = h - i * 3 - rr() * 5; f.rect(x + i * 4 - 3, y - ph, 4, ph, dark([0x8a6a48, 0x7a5a3c, 0x9a7a54][(i + j) % 3])); f.rect(x + i * 4, y - ph, 1, ph, dark(0xc8a878)); } f.rect(x - 5, y - h * 0.6, 15, 3, dark(0x5f452e)); }
    else if (lvl < 7) { for (let i = 0; i < 13; i++) f.rect(x - 4 + i, y - h + (i % 4 ? 0 : 1), 1, h, dark(i % 4 < 2 ? [0x7f8c90, 0x9a5a3a, 0x6f8f8a][j % 3] : 0x4a5558)); f.rect(x - 5, y - h, 15, 2, dark(0xb8c0b8)); f.rect(x - 3, y - h * 0.5, 2, 2, dark(0x2a2e34)); }
    else { f.rect(x - 5, y - h, 15, h, dark(0x9a9a8c)); f.rect(x + 7, y - h, 3, h, dark(0xc8c8b4)); f.rect(x - 5, y - h, 3, h, dark(0x6a6a62)); f.rect(x - 5, y - h, 15, 2, dark(0xd8d8c4)); if (j % 2) for (let i = 0; i < 4; i++) f.line(x - 5 + i * 5, y - h + 11, x - 1 + i * 5, y - h + 5, dark(0xe8b92e), 2); }
    if (lvl && !broken) { const wy = y - h - 4; for (let i = -5; i < 11; i++) { f.set(x + i, wy + Math.sin(i * 1.3) * 2, dark(0xb8c0b8)); f.set(x + i, wy + Math.cos(i * 1.3) * 2, dark(0x7d8480)); } }
    if (lvl > 4 && !broken) { f.line(x + 8, y - h * 0.45, x + 18, y - h * 0.7, dark(0x7a5a3c), 2); f.set(x + 18, y - h * 0.7 - 1, dark(0xe8d8b0)); }
  }
  return { back: p.flush(), fence: f.flush() };
}
