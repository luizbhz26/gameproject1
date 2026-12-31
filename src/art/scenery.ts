// Cenários em camadas. Cada camada é uma textura que se repete na horizontal e anda em velocidade própria.
import type { Scenery } from '../data';
import { Pix, bayer, mix, seeded, type Color } from './pix';

export const VIEW_W = 480;
export const VIEW_H = 260;
export const GROUND_Y = 204;
const TILE = 720;

export interface Layer {
  canvas: HTMLCanvasElement;
  /** Fração do movimento da câmera. 0 fica parada, 1 acompanha o chão, acima de 1 passa na frente. */
  depth: number;
  /** Deslocamento próprio, em pixels por segundo. */
  drift?: number;
}

export interface Scene {
  sky: HTMLCanvasElement;
  /** Do mais distante ao mais próximo, todas atrás dos personagens. */
  back: Layer[];
  front: Layer[];
  /** Astro: posição e cor do brilho. */
  light: { x: number; y: number; radius: number; color: Color; strength: number };
  fog: { color: Color; density: number };
  particles: 'ash' | 'spores' | 'petals' | 'embers';
  /** Luz ambiente sobre os personagens. */
  tint: Color;
  /** Distorção de calor. */
  heat: number;
}

type Rng = () => number;
interface Tone { body: Color; lit: Color; dark: Color; window: Color | null }

// ---------- Peças de arquitetura ----------

/** Preenche com pedra: borda iluminada à esquerda, fiadas de blocos e sombra à direita. */
function wall(p: Pix, x: number, y: number, w: number, h: number, tone: Tone, rng: Rng, courses = 6) {
  p.rect(x, y, w, h, tone.body);
  p.rect(x, y, Math.max(1, w * 0.12), h, tone.lit);
  p.rect(x + w * 0.72, y, w * 0.28, h, tone.dark);
  for (let j = courses; j < h; j += courses) for (let i = 2; i < w - 2; i += 1) {
    if (rng() < 0.32) p.set(x + i, y + j, rng() < 0.3 ? tone.lit : tone.dark);
  }
}

function lancet(p: Pix, x: number, y: number, w: number, h: number, tone: Tone) {
  const c = tone.window ?? tone.dark;
  p.rect(x, y, w, h, c);
  if (w > 2) p.poly([x, y, x + w - 1, y, x + (w - 1) / 2, y - w], c);
  else p.rect(x, y - 1, 1, 1, c);
  if (w > 3) p.rect(x + w / 2, y - 1, 1, h + 1, tone.dark);
}

function spire(p: Pix, x: number, y: number, w: number, h: number, tone: Tone) {
  p.poly([x - 1, y, x + w, y, x + w / 2, y - h], tone.dark);
  p.poly([x - 1, y, x + w * 0.45, y, x + w / 2, y - h], tone.body);
  p.line(x - 1, y, x + w / 2 - 0.5, y - h, tone.lit);
  p.line(x + w / 2, y - h, x + w / 2, y - h - 4 - w * 0.2, tone.body);
  // Ganchos góticos nas arestas
  for (let i = 1; i < h / 6; i++) {
    const u = (i * 6) / h;
    p.set(x - 2 + (w / 2) * u, y - h * u, tone.body);
    p.set(x + w + 1 - (w / 2) * u, y - h * u, tone.dark);
  }
}

function tower(p: Pix, x: number, base: number, w: number, h: number, tone: Tone, rng: Rng, ruined = false) {
  const top = base - h;
  wall(p, x, top, w, h, tone, rng);
  for (const k of [0.35, 0.68]) p.rect(x - 1, top + h * k, w + 2, 2, tone.lit);
  const slim = Math.max(1, Math.round(w / 7));
  for (let row = 0; row < Math.floor(h / 26); row++) {
    if (rng() < 0.75) lancet(p, x + w * 0.42, top + 10 + row * 26, slim, 6 + slim * 2, tone);
  }
  if (ruined) {
    for (let i = 0; i < w; i++) p.rect(x + i, top - Math.abs(Math.sin(i * 1.3 + x) * 7 + Math.sin(i * 0.4) * 9), 1, 17, i < w * 0.2 ? tone.lit : i > w * 0.7 ? tone.dark : tone.body);
    return;
  }
  p.rect(x - 2, top - 3, w + 4, 4, tone.body);
  p.rect(x - 2, top - 3, w + 4, 1, tone.lit);
  spire(p, x, top - 3, w, w * (1.6 + rng() * 1.2), tone);
  if (w > 9) for (const side of [x - 2, x + w - 1]) spire(p, side, top - 3, 3, w * 0.7, tone);
}

function cathedral(p: Pix, x: number, base: number, k: number, tone: Tone, rng: Rng) {
  const nave = 74 * k, high = 62 * k;
  wall(p, x, base - high, nave, high, tone, rng);
  p.poly([x - 3, base - high, x + nave + 3, base - high, x + nave - 6 * k, base - high - 20 * k, x + 6 * k, base - high - 20 * k], tone.dark);
  for (let i = 0; i < 5; i++) {
    const bx = x + 4 * k + i * 14.5 * k;
    lancet(p, bx + 4 * k, base - high + 16 * k, Math.max(2, 4 * k), 24 * k, tone);
    p.rect(bx - 2 * k, base - high - 4, 2.6 * k, high + 4, tone.lit);
    spire(p, bx - 2 * k, base - high - 4, Math.max(2, 3 * k), 13 * k, tone);
    // Arcobotante
    p.line(bx - 1, base - high + 6 * k, bx - 7 * k, base - high + 30 * k, tone.lit);
  }
  const fx = x + nave - 2;
  tower(p, fx, base, 17 * k, 104 * k, tone, rng);
  tower(p, fx + 31 * k, base, 17 * k, 112 * k, tone, rng);
  wall(p, fx + 16 * k, base - 82 * k, 16 * k, 82 * k, tone, rng);
  p.poly([fx + 16 * k, base - 82 * k, fx + 32 * k, base - 82 * k, fx + 24 * k, base - 98 * k], tone.body);
  const [rx, ry, r] = [fx + 24 * k, base - 64 * k, 6.5 * k];
  p.disc(rx, ry, r + 1, tone.lit);
  p.disc(rx, ry, r, (px, py, d) => (Math.abs(Math.sin(Math.atan2(py - ry, px - rx) * 4)) < 0.3 || Math.abs(d - 0.5) < 0.12 ? tone.dark : tone.window ?? tone.body));
  lancet(p, fx + 20 * k, base - 26 * k, 8 * k, 26 * k, { ...tone, window: tone.dark });
}

function arches(p: Pix, x: number, base: number, count: number, w: number, h: number, tone: Tone, rng: Rng) {
  for (let i = 0; i < count; i++) {
    const ax = x + i * w, broken = rng() < 0.28;
    wall(p, ax, base - h, w * 0.3, h, tone, rng);
    if (broken) { p.rect(ax + w * 0.3, base - h, w * 0.18, 5 + rng() * 6, tone.body); continue; }
    for (let j = 0; j < w * 0.7; j++) {
      const u = (j / (w * 0.7)) * 2 - 1;
      const drop = h * 0.2 + (1 - Math.sqrt(1 - u * u)) * h * 0.4;
      p.rect(ax + w * 0.3 + j, base - h, 1, drop, j % 7 === 0 ? tone.dark : tone.body);
    }
    p.rect(ax, base - h - 3, w + 1, 3, tone.lit);
  }
}

/** Rei ajoelhado sobre a espada, do tamanho de uma torre. */
function colossus(p: Pix, x: number, base: number, k: number, tone: Tone) {
  const poly = (pts: number[], c: Color) => p.poly(pts.map((v, i) => (i % 2 ? base - v * k : x + v * k)), c);
  // Manto e joelho dobrado
  poly([-20, 0, 26, 0, 28, 8, 27, 30, 22, 34, 12, 34, 14, 60, -14, 60, -16, 30], tone.body);
  poly([14, 0, 26, 0, 28, 8, 27, 30, 22, 34, 14, 33], tone.dark);
  for (const [a, b] of [[-13, -9], [-6, -3], [2, 3], [9, 8]]) poly([a, 0, a + 1.5, 0, b + 1.5, 50, b, 50], tone.dark);
  poly([-20, 0, -16, 30, -14, 60, -12, 60, -13.5, 30, -16, 0], tone.lit);
  // Ombreiras e peito
  poly([-19, 58, -20, 66, -13, 73, 10, 73, 19, 67, 20, 58, 12, 54, -12, 54], tone.body);
  poly([10, 73, 19, 67, 20, 58, 12, 56, 8, 64], tone.dark);
  poly([-20, 66, -13, 73, 10, 73, 10, 71.5, -12, 71.5, -18.5, 65.5], tone.lit);
  // Cabeça baixa, coroada
  poly([-4, 70, 8, 70, 11, 78, 9, 87, 1, 90, -5, 86, -6, 77], tone.body);
  poly([4, 72, 10, 77, 9.5, 82, 4, 81], tone.dark);
  poly([-6, 77, -5, 86, 1, 90, 1, 88, -3.5, 85, -4.5, 77], tone.lit);
  for (let i = 0; i < 5; i++) poly([-5.5 + i * 3.1, 86, -3 + i * 3.1, 86.5, -5 + i * 3.4, 95 + (i % 2) * 5], tone.lit);
  // Braços sobre o punho da espada fincada
  poly([-14, 64, -8, 66, 22, 50, 20, 45], tone.body);
  poly([14, 66, 20, 62, 27, 50, 22, 48], tone.body);
  poly([-14, 64, -8, 66, 22, 50, 21, 48.5, -9, 64], tone.lit);
  poly([21, 46, 28, 46, 25.5, 0, 23.5, 0], tone.lit);
  poly([24.5, 46, 28, 46, 25.5, 0, 24.5, 0], tone.dark);
  poly([14, 46, 35, 46, 35, 43, 14, 43], tone.lit);
  poly([22.5, 58, 26.5, 58, 26.5, 46, 22.5, 46], tone.body);
}

function deadTree(p: Pix, x: number, base: number, h: number, thick: number, c: Color, lit: Color, rng: Rng, moss?: Color) {
  const grow = (x1: number, y1: number, angle: number, len: number, w: number) => {
    if (len < 4) return;
    let [cx, cy, a] = [x1, y1, angle];
    const steps = Math.ceil(len / 4);
    for (let i = 0; i < steps; i++) {
      a += (rng() - 0.5) * 0.42;
      const nx = cx + Math.cos(a) * 4, ny = cy - Math.sin(a) * 4, tw = Math.max(1, w * (1 - (i / steps) * 0.45));
      p.line(cx, cy, nx, ny, c, tw);
      if (tw > 2) p.line(cx - tw / 2, cy, nx - tw / 2, ny, lit);
      if (moss && tw < 4 && rng() < 0.28) p.line(nx, ny, nx, ny + 5 + rng() * 14, moss);
      [cx, cy] = [nx, ny];
    }
    const forks = w > 2 ? 3 : 2;
    for (let i = 0; i < forks; i++) grow(cx, cy, a + (rng() - 0.5) * 1.9, len * (0.5 + rng() * 0.25), w * 0.52);
  };
  for (const s of [-1, -0.4, 0.5, 1]) p.line(x, base - thick * 1.2, x + s * thick * 1.6, base + 2, c, Math.max(1, thick * 0.4));
  grow(x, base, Math.PI / 2 + (rng() - 0.5) * 0.25, h * 0.45, thick);
}

function chain(p: Pix, x: number, y: number, length: number, c: Color, lit: Color, size = 2) {
  for (let i = 0; i < length; i += size * 2) {
    p.rect(x, y + i, size, size * 1.6, i % (size * 4) ? c : lit);
    if (i % (size * 4)) p.rect(x - size / 2, y + i, size * 2, size, c);
  }
}

function cage(p: Pix, x: number, y: number, k: number, c: Color, lit: Color) {
  p.poly([x - 6 * k, y, x + 6 * k, y, x, y - 6 * k], c);
  for (let i = -2; i <= 2; i++) p.rect(x + i * 2.8 * k, y, Math.max(1, k * 0.8), 17 * k, i < 0 ? lit : c);
  for (const j of [0, 8, 16]) p.rect(x - 6 * k, y + j * k, 12 * k, Math.max(1, k), c);
  // Quem ficou
  p.disc(x + k, y + 9 * k, 1.8 * k, lit);
  p.rect(x - k, y + 11 * k, 3 * k, 5 * k, c);
}

function hanged(p: Pix, x: number, y: number, rope: number, k: number, c: Color, lit: Color) {
  p.line(x, y, x, y + rope, lit);
  p.disc(x + k * 0.8, y + rope + 2 * k, 2 * k, c);
  p.poly([x - 2 * k, y + rope + 4 * k, x + 2.4 * k, y + rope + 4 * k, x + 3 * k, y + rope + 14 * k, x - 2.4 * k, y + rope + 15 * k], c);
  p.line(x - 1 * k, y + rope + 14 * k, x - 1 * k, y + rope + 20 * k, c, k);
  p.line(x + 1.4 * k, y + rope + 14 * k, x + 1.8 * k, y + rope + 19 * k, c, k);
}

function rib(p: Pix, x: number, base: number, h: number, lean: number, c: Color, lit: Color, thick: number) {
  let [px, py] = [x, base + 4];
  for (let i = 1; i <= 24; i++) {
    const u = i / 24, nx = x + Math.sin(u * 2.3) * h * 0.42 * lean, ny = base - h * Math.sin(u * 1.75) * 1.01;
    const w = Math.max(1, thick * (1.1 - u));
    p.line(px, py, nx, ny, c, w);
    p.line(px - w / 2, py, nx - w / 2, ny, lit);
    [px, py] = [nx, ny];
  }
}

function ridge(p: Pix, y: number, amp: number, c: Color, lit: Color, rng: Rng, jagged = 0) {
  // Só harmônicos inteiros da largura, para emendar.
  const waves = Array.from({ length: 6 }, (_, i) => [i + 1 + Math.floor(rng() * 3), rng() * 6.3, 1 / (i + 1)]);
  for (let x = 0; x < p.w; x++) {
    let v = 0;
    for (const [f, ph, a] of waves) v += Math.sin((x / p.w) * Math.PI * 2 * f + ph) * a;
    const top = Math.round(y - v * amp * 0.5 - (jagged ? Math.abs((x % 34) - 17) * jagged + rng() * 1.5 : 0));
    p.rect(x, top, 1, p.h - top, c);
    p.rect(x, top, 1, 1, lit);
  }
}

function clouds(color: Color, y0: number, y1: number, density: number, rng: Rng): Pix {
  const p = new Pix(TILE, VIEW_H, true);
  for (let i = 0; i < 26 * density; i++) {
    const cx = rng() * TILE, cy = y0 + rng() * (y1 - y0), w = 40 + rng() * 90, h = 3 + rng() * 8;
    for (let y = -h; y <= h; y++) for (let x = -w; x <= w; x++) {
      const d = 1 - Math.hypot(x / w, y / h) + Math.sin(x * 0.13 + cy) * 0.12;
      if (d * 0.75 > bayer(Math.round(cx + x), Math.round(cy + y))) p.set(cx + x, cy + y, color, 150);
    }
  }
  return p;
}

// ---------- Chão ----------

function ground(base: Color, lit: Color, dark: Color, accent: Color | null, style: 'slabs' | 'mud' | 'tiles' | 'cracks', rng: Rng): Pix {
  const p = new Pix(TILE, VIEW_H, true);
  const H = VIEW_H - GROUND_Y;
  for (let y = 0; y < H; y++) for (let x = 0; x < TILE; x++) {
    const v = y / H;
    let c = v * 1.1 > bayer(x, y) + 0.12 ? mix(base, dark, 0.55) : base;
    if (rng() < 0.05) c = rng() < 0.4 ? lit : dark;
    p.set(x, GROUND_Y + y, c);
  }
  for (let x = 0; x < TILE; x++) {
    const jut = Math.round(Math.sin((x / TILE) * Math.PI * 2 * 23) + Math.sin((x / TILE) * Math.PI * 2 * 9));
    p.rect(x, GROUND_Y - 1 + jut * 0.5, 1, 2, lit);
  }
  if (style === 'slabs' || style === 'tiles') {
    // Fiadas que engrossam conforme se aproximam da câmera
    let y = GROUND_Y + 3, row = 0, h = 5;
    while (y < VIEW_H) {
      const w = style === 'tiles' ? 24 : 36;
      for (let x = 0; x < TILE; x++) if (style === 'tiles' || rng() < 0.85) p.set(x, y, dark);
      for (let x = (row % 2) * (w / 2); x < TILE; x += w) {
        const j = style === 'slabs' ? Math.round((rng() - 0.5) * 10) : 0;
        p.rect(x + j, y, 1, h, dark);
        p.rect(x + j + 1, y + 1, w * (0.4 + rng() * 0.4), 1, lit);
        if (style === 'tiles' && (x / w + row) % 2 < 1) p.rect(x + 2, y + 2, w - 3, h - 2, mix(base, lit, 0.35));
      }
      y += h; h += 3; row++;
    }
  }
  if (style === 'mud') for (let i = 0; i < 16; i++) {
    const cx = rng() * TILE, cy = GROUND_Y + 10 + rng() * (H - 14), w = 18 + rng() * 46, h = 2 + rng() * 5;
    p.poly(Array.from({ length: 16 }, (_, k) => [cx + Math.cos(k * 0.393) * w, cy + Math.sin(k * 0.393) * h]).flat(), (x, y) => ((y - cy) / h < -0.6 ? dark : bayer(x, y) > 0.86 ? accent ?? lit : mix(accent ?? lit, dark, 0.55)));
  }
  if (style === 'cracks' && accent) for (let i = 0; i < 20; i++) {
    let x = rng() * TILE, y = GROUND_Y + 3 + rng() * 10;
    let a = rng() < 0.5 ? 0.5 : 2.4;
    while (y < VIEW_H) {
      a += (rng() - 0.5) * 0.9;
      a = Math.max(0.15, Math.min(2.95, a));
      const nx = x + Math.cos(a) * 6, ny = y + Math.sin(a) * 3.4, w = 1 + (y - GROUND_Y) / 24;
      p.line(x, y + 1, nx, ny + 1, dark, w + 2);
      p.line(x, y, nx, ny, accent, w);
      if (w > 1.8) p.line(x, y, nx, ny, mix(accent, 0xfff2b0, 0.6));
      [x, y] = [nx, ny];
    }
  }
  return p;
}

const stoneTone = (body: Color, light: Color, window: Color | null, k = 0.3): Tone => ({ body, lit: mix(body, light, k), dark: mix(body, 0x000000, 0.32), window });

/** Pedras, espadas fincadas e túmulos na linha do chão. */
function graves(p: Pix, tone: Tone, count: number, rng: Rng, swords: boolean) {
  for (let i = 0; i < count; i++) {
    const x = (i + rng() * 0.8) * (TILE / count), y = GROUND_Y + 1, roll = rng();
    if (swords && roll < 0.45) {
      const lean = (rng() - 0.5) * 8, h = 15 + rng() * 9;
      p.line(x, y, x + lean, y - h, tone.lit, 2);
      p.line(x + lean * 0.7 - 4, y - h * 0.72, x + lean * 0.7 + 4, y - h * 0.72 + lean * 0.2, tone.body, 2);
    } else if (roll < 0.75) {
      const w = 8 + rng() * 5, h = 10 + rng() * 8;
      wall(p, x, y - h, w, h, tone, rng, 4);
      p.disc(x + w / 2 - 0.5, y - h, w / 2, tone.body);
      p.rect(x + w / 2 - 1, y - h - 2, 1, 7, tone.dark);
      p.rect(x + w / 2 - 3, y - h, 5, 1, tone.dark);
    } else p.poly([x, y, x + 5, y - 6 - rng() * 5, x + 13, y - 4, x + 18, y], tone.body);
  }
}

// ---------- Cenas ----------

const layer = (p: Pix, depth: number, drift?: number): Layer => ({ canvas: p.flush(), depth, drift });
const tile = () => new Pix(TILE, VIEW_H, true);
/** Repete `draw` ao longo da textura com espaçamento irregular. */
function along(count: number, rng: Rng, draw: (x: number, i: number) => void) {
  for (let i = 0; i < count; i++) draw((i + rng() * 0.55) * (TILE / count), i);
}

function sky(stops: Color[], paint?: (p: Pix) => void): HTMLCanvasElement {
  const p = new Pix(VIEW_W + 40, VIEW_H);
  p.gradient(0, VIEW_H, stops);
  paint?.(p);
  return p.flush();
}

function ramparts(): Scene {
  const rng = seeded(11);
  const haze = 0x8a7466, sun = 0xf0c890;
  const tone = (k: number, windows = false) => stoneTone(mix(0x16131a, haze, k), sun, windows ? 0xe09848 : null, 0.28);

  const far = tile();
  ridge(far, 176, 12, mix(0x2a2428, haze, 0.62), mix(0x2a2428, haze, 0.72), rng);
  along(11, rng, (x, i) => tower(far, x, 190, 7 + rng() * 7, 46 + rng() * 60, tone(0.58), rng, i % 4 === 3));
  cathedral(far, 300, 190, 0.85, tone(0.56), rng);

  const mid = tile();
  along(3, rng, (x, i) => { if (i === 1) colossus(mid, x + 60, 206, 1.35, tone(0.36)); });
  along(6, rng, (x, i) => { if (i < 2 || i > 3) tower(mid, x, 206, 15 + rng() * 10, 66 + rng() * 64, tone(0.34, true), rng, i % 3 === 1); });
  arches(mid, 20, 206, 5, 38, 42, tone(0.32), rng);

  const near = tile();
  arches(near, 380, 208, 4, 58, 74, tone(0.15), rng);
  tower(near, 60, 208, 34, 128, tone(0.14, true), rng, true);
  for (let x = 0; x < TILE; x += 18) wall(near, x, 184, 12, 24, tone(0.16), rng);
  near.rect(0, 191, TILE, 20, tone(0.13).body);

  const play = ground(0x2f2a2e, 0x5d5150, 0x18151a, null, 'slabs', rng);
  graves(play, stoneTone(0x2a262b, sun, null, 0.35), 15, rng, true);

  const front = tile();
  for (const x of [90, 460]) {
    front.rect(x, 0, 30, VIEW_H, 0x08070a);
    front.rect(x, 0, 3, VIEW_H, 0x1d181c);
    for (const y of [22, 214]) { front.rect(x - 5, y, 40, 8, 0x08070a); front.rect(x - 5, y, 40, 1, 0x1d181c); }
  }
  chain(front, 300, 0, 74, 0x0a090c, 0x1f1a1e, 3);
  chain(front, 640, 0, 46, 0x0a090c, 0x1f1a1e, 3);

  return {
    sky: sky([0x2a2630, 0x54464a, 0x96785f, 0xc79c70, 0xa07f68]),
    back: [layer(clouds(0x3a3038, 6, 90, 1.1, rng), 0.03, 2.2), layer(clouds(0xdcb080, 80, 150, 0.7, rng), 0.05, 3.5), layer(far, 0.1), layer(mid, 0.26), layer(near, 0.52), layer(play, 1)],
    front: [layer(front, 1.9)],
    light: { x: 334, y: 78, radius: 21, color: 0xffd090, strength: 1 },
    fog: { color: 0xb89478, density: 0.5 }, particles: 'ash', tint: 0xf3dcc8, heat: 0,
  };
}

function swamp(): Scene {
  const rng = seeded(23);
  const haze = 0x5d6f4e, glow = 0xc4d68a;
  const c = (k: number) => mix(0x0d120e, haze, k);

  const far = tile();
  along(22, rng, (x) => deadTree(far, x, 196, 96 + rng() * 60, 4, c(0.62), c(0.72), rng));
  ridge(far, 190, 4, c(0.58), c(0.68), rng);

  const mid = tile();
  tower(mid, 210, 204, 26, 104, stoneTone(c(0.4), glow, 0xb8d860, 0.22), rng, true);
  arches(mid, 236, 204, 3, 34, 46, stoneTone(c(0.4), glow, null, 0.22), rng);
  along(9, rng, (x, i) => {
    deadTree(mid, x, 204, 150 + rng() * 60, 8, c(0.36), c(0.5), rng, c(0.44));
    if (i % 2) hanged(mid, x + 18, 58 + rng() * 26, 16 + rng() * 14, 1, c(0.34), c(0.48));
  });
  ridge(mid, 200, 4, c(0.36), c(0.5), rng);

  const near = tile();
  along(4, rng, (x, i) => {
    deadTree(near, x, 210, 230, 19, c(0.14), c(0.32), rng, c(0.24));
    if (i % 2) cage(near, x + 62, 92 + rng() * 20, 1.5, c(0.12), c(0.3));
    else hanged(near, x + 54, 30, 50, 1.6, c(0.12), c(0.28));
    if (i % 2) chain(near, x + 61, 0, 84, c(0.12), c(0.28));
  });

  const play = ground(0x242b1f, 0x4e5c38, 0x121710, 0x6f8240, 'mud', rng);
  graves(play, stoneTone(0x232a20, glow, null, 0.28), 11, rng, false);
  along(70, rng, (x) => { for (let i = 0; i < 4; i++) play.line(x + i * 2, GROUND_Y + 1, x + i * 2 + (rng() - 0.5) * 6, GROUND_Y - 4 - rng() * 8, rng() < 0.4 ? 0x4e5c38 : 0x2c3724); });

  const front = tile();
  deadTree(front, 130, 268, 330, 30, 0x060806, 0x161d13, rng, 0x0c100b);
  along(9, rng, (x) => { for (let i = 0; i < 9; i++) front.line(x + i * 3, VIEW_H, x + i * 3 + (rng() - 0.5) * 22, VIEW_H - 14 - rng() * 26, 0x070a07, 2); });
  hanged(front, 480, -4, 26, 3, 0x060806, 0x141a12);

  return {
    sky: sky([0x1a241c, 0x35452f, 0x66784c, 0x93a066, 0x6d7d52]),
    back: [layer(clouds(0x26331f, 0, 90, 1.3, rng), 0.03, 1.6), layer(far, 0.12), layer(mid, 0.3), layer(near, 0.58), layer(play, 1)],
    front: [layer(front, 1.9)],
    light: { x: 150, y: 70, radius: 15, color: 0xd8e89a, strength: 0.75 },
    fog: { color: 0x8ea05c, density: 0.85 }, particles: 'spores', tint: 0xe0ead0, heat: 0,
  };
}

function cathedralScene(): Scene {
  const rng = seeded(37);
  const haze = 0x5a6c96, moon = 0xd4e2ff;
  const tone = (k: number, w: Color | null) => stoneTone(mix(0x0c0f1b, haze, k), moon, w, 0.3);

  const far = tile();
  along(17, rng, (x) => tower(far, x, 196, 6 + rng() * 7, 60 + rng() * 78, tone(0.52, null), rng));
  far.rect(0, 178, TILE, 30, tone(0.5, null).body);

  const mid = tile();
  cathedral(mid, 30, 206, 1.15, tone(0.3, 0xf0c070), rng);
  cathedral(mid, 400, 206, 1.35, tone(0.27, 0x9cc8ff), rng);
  along(5, rng, (x) => tower(mid, x + 40, 206, 12 + rng() * 6, 50 + rng() * 40, tone(0.29, 0xf0c070), rng));

  const near = tile();
  const t = tone(0.12, 0x8cb8f8);
  for (let x = 0; x < TILE; x += 120) {
    // Colunata com vitrais altos
    wall(near, x, 0, 20, 210, t, rng, 9);
    for (const [y, w] of [[176, 5], [194, 8], [56, 4]]) { near.rect(x - w, y, 20 + w * 2, 5, t.body); near.rect(x - w, y, 20 + w * 2, 1, t.lit); }
    for (let j = 0; j < 100; j++) {
      const u = (j / 100) * 2 - 1, drop = 18 + Math.pow(Math.abs(u), 1.7) * 38;
      near.rect(x + 20 + j, 0, 1, drop, t.body);
      near.rect(x + 20 + j, drop, 1, 2, t.lit);
    }
    near.rect(x + 66, 0, 9, 64, t.body);
    chain(near, x + 69, 40, 50, t.body, t.lit);
    near.rect(x + 58, 90, 25, 3, t.lit);
    for (const k of [0, 8, 16, 24]) { near.rect(x + 58 + k, 85, 2, 5, 0xc8c0a8); near.rect(x + 58 + k, 82, 2, 3, 0xffd890); }
  }

  const play = ground(0x262c42, 0x5c6a92, 0x141826, null, 'tiles', rng);
  graves(play, stoneTone(0x232940, moon, null, 0.3), 7, rng, false);

  const front = tile();
  for (const x of [40, 400]) {
    front.rect(x, 0, 38, VIEW_H, 0x05070d);
    front.rect(x + 3, 0, 2, VIEW_H, 0x18203a);
    front.rect(x + 32, 0, 1, VIEW_H, 0x10162a);
    front.rect(x - 7, 232, 52, VIEW_H, 0x05070d);
    front.rect(x - 7, 232, 52, 1, 0x18203a);
  }
  chain(front, 250, 0, 90, 0x06080f, 0x18203a, 3);
  cage(front, 251, 98, 2.4, 0x06080f, 0x141b30);

  return {
    sky: sky([0x0c1226, 0x1b2850, 0x3a4f86, 0x7288b8, 0x55689a], (p) => { for (let i = 0; i < 130; i++) p.set(rng() * p.w, rng() * 130, rng() < 0.2 ? 0xffffff : 0x7f93c8); }),
    back: [layer(clouds(0x24325c, 20, 130, 1, rng), 0.03, 2.6), layer(far, 0.1), layer(mid, 0.25), layer(near, 0.55), layer(play, 1)],
    front: [layer(front, 1.9)],
    light: { x: 236, y: 82, radius: 38, color: 0xc8dcff, strength: 0.9 },
    fog: { color: 0x7f98d0, density: 0.6 }, particles: 'petals', tint: 0xdce6ff, heat: 0,
  };
}

function abyss(): Scene {
  const rng = seeded(53);
  const haze = 0x8c3418, fire = 0xff9a48;
  const c = (k: number) => mix(0x0e080a, haze, k);

  const far = tile();
  ridge(far, 158, 26, c(0.6), c(0.85), rng, 1.7);
  along(5, rng, (x) => { for (let y = 120; y < 212; y++) far.rect(x + Math.sin(y * 0.1) * 3, y, 3 + (y - 120) * 0.05, 1, y % 5 ? 0xf07020 : 0xffc060); });
  along(6, rng, (x) => tower(far, x, 178, 7 + rng() * 5, 50 + rng() * 40, stoneTone(c(0.55), fire, null, 0.25), rng, true));

  const mid = tile();
  along(2, rng, (x, i) => {
    if (i) colossus(mid, x + 40, 208, 1.5, stoneTone(c(0.28), fire, null, 0.35));
    else for (let k = 0; k < 6; k++) rib(mid, x + k * 32, 206, 112 - Math.abs(k - 2.5) * 11, k < 3 ? 1 : 1, c(0.36), c(0.75), 8);
  });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 70; k++) {
    // Correntes colossais que atravessam o abismo
    const x = i * 240 + k * 3.6, y = 26 + i * 12 + Math.sin((k / 70) * Math.PI) * 46;
    mid.rect(x, y, 4, k % 2 ? 6 : 3, k % 2 ? c(0.3) : c(0.62));
  }
  ridge(mid, 200, 7, c(0.26), c(0.7), rng, 0.5);

  const near = tile();
  along(6, rng, (x) => {
    const h = 60 + rng() * 90, w = 18 + rng() * 20;
    near.poly([x - w, 212, x - w * 0.4, 212 - h * 0.6, x, 212 - h, x + w * 0.3, 212 - h * 0.7, x + w, 212], (px, py) => (px < x - w * 0.3 + (212 - py) * 0.12 ? c(0.42) : bayer(px, py) > 0.9 ? c(0.3) : c(0.1)));
  });
  for (const x of [250, 610]) { rib(near, x, 212, 150, 1, 0x2c1c18, 0x7a4a34, 11); rib(near, x + 120, 212, 150, -1, 0x2c1c18, 0x7a4a34, 11); }

  const play = ground(0x261819, 0x5e3227, 0x120b0d, 0xff7a1c, 'cracks', rng);
  graves(play, stoneTone(0x241719, fire, null, 0.4), 12, rng, true);

  const front = tile();
  for (const [x, h] of [[60, 74], [230, 40], [420, 88], [600, 50]]) {
    front.poly([x - 34, VIEW_H, x - 8, VIEW_H - h, x + 4, VIEW_H - h * 0.7, x + 40, VIEW_H], 0x070405);
    front.line(x - 34, VIEW_H, x - 8, VIEW_H - h, 0x42180c);
    front.poly([x + 90, 0, x + 130, 0, x + 112, h * 0.7], 0x070405);
  }

  return {
    sky: sky([0x120a10, 0x36121a, 0x7a2416, 0xc4501c, 0xe08030]),
    back: [layer(clouds(0x1a0d12, 0, 100, 1.5, rng), 0.03, 4), layer(clouds(0xe06a24, 90, 150, 0.5, rng), 0.05, 5), layer(far, 0.12), layer(mid, 0.28), layer(near, 0.56), layer(play, 1)],
    front: [layer(front, 1.9)],
    light: { x: 250, y: 150, radius: 0, color: 0xff7a28, strength: 1.1 },
    fog: { color: 0xc04a1c, density: 0.45 }, particles: 'embers', tint: 0xffd8bc, heat: 1,
  };
}

const BUILDERS: Record<Scenery, () => Scene> = { ramparts, swamp, cathedral: cathedralScene, abyss };
export const buildScene = (id: Scenery): Scene => BUILDERS[id]();
