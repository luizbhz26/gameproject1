// Fundos parados dos retratos: de onde vem cada herói e onde espreita cada inimigo.
import type { HeroId, Scenery } from '../data';
import { angel, arch, archtree, at, basalt, citadel, facade, fall, fbm, fill, flame, grain, hash, kneeler, lancet, ledge, limb, mist, mountains, noise, orb, spire, stone, toneOf, tower, tree, viaduct, type Strip, type Tone } from './pieces';
import { bigSword, carve, deadhead, foliage, leaning, skullwall, snowcap } from './depths';
import { Pix, bayer, mix, seeded, type Color } from './pix';
import { PALETTES } from './scenery';

const W = 69, H = 78, FLOOR = 66;
const FIRE = [0xfff6d0, 0xffd468, 0xff9a30, 0xd8501a, 0x7a2210];

const paste = (p: Pix, s: { canvas: HTMLCanvasElement; w: number; h: number }, x: number, y: number) => {
  const { data } = s.canvas.getContext('2d')!.getImageData(0, 0, s.w, s.h);
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const k = (j * s.w + i) * 4; if (data[k + 3] > 90) p.set(x + i, y + j, (data[k] << 16) | (data[k + 1] << 8) | data[k + 2]); }
};
const put = (p: Pix, s: Strip, x: number, y: number) => paste(p, s, Math.round(x - s.ox), Math.round(y - s.oy));

function blend(p: Pix, x: number, y: number, color: Color, t: number) {
  const v = p.data[y * W + x];
  p.set(x, y, mix(((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255), color, t));
}

/** Soma um clarão redondo por cima do que já foi pintado. */
function shine(p: Pix, x: number, y: number, r: number, color: Color, power: number) {
  for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(H, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(W, x + r); i++) {
    const d = 1 - Math.hypot(i - x, j - y) / r;
    if (d <= 0) continue;
    blend(p, i, j, color, Math.floor(d * d * power * 12 + bayer(i, j)) / 12);
  }
}

function floor(p: Pix, tone: Tone, y = FLOOR) {
  for (let j = y; j < H; j++) for (let i = 0; i < W; i++) {
    const row = j - y < 2 ? 0 : j - y < 6 ? 1 : 2, w = [9, 14, 20][row], edge = j === y || j === y + 2 || j === y + 6 || (i + row * 7) % w === 0;
    p.set(i, j, at(tone, edge ? 0.12 : 0.42 + (hash(Math.floor((i + row * 7) / w), row) - 0.5) * 0.24 + (hash(i, j) < 0.06 ? 0.12 : 0)));
  }
  p.rect(0, y, W, 1, at(tone, 0.7));
}

/** Escurece o miolo e as bordas: a figura fica recortada, sem disputar com o fundo. */
function finish(p: Pix, veil: Color): HTMLCanvasElement {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = p.data[y * W + x], c = ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
    const mid = Math.max(0, 1 - Math.hypot((x - 34) / 27, (y - 44) / 38)), rim = Math.max(0, Math.hypot((x - 34) / 34, (y - 38) / 39) - 0.86);
    p.set(x, y, mix(mix(c, veil, Math.floor((0.18 + mid * 0.55) * 16 + bayer(x, y)) / 16), 0x040308, Math.min(0.75, rim * 1.5)));
  }
  return p.flush();
}

const scene = (stops: Color[], paint: (p: Pix, rng: () => number) => void, veil: Color, seed: number) => {
  const p = new Pix(W, H);
  p.gradient(0, H, stops, 10);
  paint(p, seeded(seed));
  return finish(p, veil);
};

const HOMES: Record<HeroId, () => HTMLCanvasElement> = {
  // Salão do trono em ruínas
  knight: () => scene([0x1c1a26, 0x4a4048, 0x9a7c62, 0x6a5650], (p, rng) => {
    const far = toneOf(0x5e5050, 0xffd8a0, 0.6), t = toneOf(0x2c262e, 0xffd49a, 1);
    for (const x of [20, 34]) arch(p, x, FLOOR, 15, 52, 3, far);
    // Trono alto e vazio entre os arcos
    fill(p, 26, 22, 17, 46, stone(toneOf(0x3c3238, 0xffd49a, 0.9), 6, 5)); spire(p, 25, 22, 4, 12, t); spire(p, 40, 22, 4, 12, t); spire(p, 31, 22, 7, 17, t);
    fill(p, 29, 27, 11, 26, grain(toneOf(0x5c1a20, 0xffb080, 0.9), 2, 12));
    for (const x of [0, 58]) { fill(p, x, 0, 11, H, stone(t, 7, 6, 0.4)); ledge(p, x - 2, 12, 15, 3, t); ledge(p, x - 2, 60, 15, 4, t); }
    for (const x of [12, 50]) { const cloth = toneOf(0x7a1f22, 0xffc890, 0.9); for (let i = 0; i < 7; i++) p.rect(x + i, 6, 1, 28 + hash(i, x) * 9, at(cloth, 0.42 + Math.sin(i * 1.4) * 0.2)); p.disc(x + 3, 17, 1.5, 0xd8a850); }
    for (let y = 0; y < 60; y++) for (let i = 0; i < 12; i++) blend(p, 42 - (y * 0.4 | 0) + i, y, 0xffd8a0, 0.34 * Math.sin((i + 0.5) / 12 * Math.PI) * (1 - y / 70));
    floor(p, t);
    for (let i = 0; i < 7; i++) limb(p, 12 + i * 3 + rng() * 26, FLOOR + 1, 2, 14 + i * 3, FLOOR + 1, 1.4, t);
  }, 0x1a1620, 3),
  // Capela profana, só velas
  priestess: () => scene([0x120e18, 0x241a2a, 0x3c2830, 0x2a1c24], (p) => {
    const t = toneOf(0x2e2430, 0xffc880, 1, 1, 0xd8a048);
    fill(p, 0, 0, W, FLOOR, stone(toneOf(0x261e2a, 0xffc880, 0.7), 9, 6, 0));
    for (const x of [15, 47]) lancet(p, x, 14, 8, 30, t); lancet(p, 29, 12, 11, 34, { ...t, window: 0xc85040 });
    for (const x of [6, 57]) { fill(p, x, 0, 6, H, stone(t, 4, 8, 0.4)); }
    fill(p, 16, 52, 37, 14, stone(t, 8, 5)); ledge(p, 14, 51, 41, 2, t); for (let i = 0; i < 37; i++) p.rect(16 + i, 53, 1, 5 + hash(i >> 1, 4) * 5, i % 5 ? 0x6c6068 : 0x4c4048);
    floor(p, t);
    const c = flame(4, FIRE, 1);
    for (const [x, y, h] of [[17, 51, 7], [21, 51, 4], [48, 51, 8], [52, 51, 5], [2, 66, 11], [7, 68, 7], [12, 69, 4], [66, 67, 12], [61, 69, 8], [56, 70, 5]]) { shine(p, x, y - h, 9, 0xffa850, 0.6); p.rect(x, y - h, 2, h, 0xe0d0b0); p.rect(x, y - 2, 2, 2, 0xa08c78); put(p, c, x + 0.5, y - h); }
  }, 0x181018, 5),
  // Cidade em chamas
  pyromancer: () => scene([0x180a10, 0x4a1618, 0xb0481c, 0xf09038], (p, rng) => {
    const far = toneOf(0x8a3418, 0xffc060, 0.6, 1, 0xffe090), t = toneOf(0x34161a, 0xffa048, 1, 1, 0xffb040);
    for (let i = 0; i < 4; i++) for (let y = 0; y < 40; y++) for (let x = -7; x < 8; x++) { const n = fbm((x + i * 19) / 5, y / 7, 3); if (n > 0.5 + Math.abs(x) / 30) p.set(6 + i * 18 + x + (40 - y) * 0.25, y, mix(0x1c0c10, 0x8c3018, y / 50 + (n - 0.5))); }
    for (const [x, w, h] of [[14, 7, 38], [25, 9, 28], [36, 6, 44], [46, 9, 30]]) tower(p, x, FLOOR, w, h, far, rng, 'ruin', 1);
    for (const [x, w, h] of [[-3, 14, 44], [56, 16, 50]]) tower(p, x, FLOOR + 2, w, h, t, rng, 'ruin', 1);
    // Telhados caídos
    p.poly([10, FLOOR, 12, 54, 20, 47, 28, 55, 28, FLOOR], stone(t, 4, 3)); p.poly([42, FLOOR, 43, 56, 50, 49, 57, 56, 57, FLOOR], stone(t, 4, 3));
    floor(p, t);
    for (const [x, y, s] of [[4, 24, 12], [62, 19, 14], [20, 49, 9], [50, 51, 10], [12, 67, 9], [58, 68, 11], [36, 30, 6]]) { shine(p, x, y - 4, s * 1.5, 0xff8020, 0.55); put(p, flame(s, FIRE, x), x, y); }
    for (let i = 0; i < 26; i++) p.set(rng() * W, rng() * 60, 0xffc060);
  }, 0x280e10, 7),
  // Floresta sob a lua
  huntress: () => scene([0x0a1220, 0x1a3040, 0x3c6064, 0x2c4a48], (p, rng) => {
    const o = orb('moon', 11, 0xd8ecff); shine(p, 48, 17, 30, 0xa8d0e0, 0.6); paste(p, { canvas: o, w: o.width, h: o.height }, 37, 6);
    for (let i = 0; i < 8; i++) tree(p, 4 + i * 9, FLOOR, 60 + rng() * 26, 2.6, toneOf(0x35585c, 0xc0e8f0, 0.4), rng, { spread: 1 });
    for (let x = 0; x < W; x++) p.rect(x, 58 - noise(x / 9, 3) * 9, 1, 30, 0x2a4848);
    const t = toneOf(0x101c22, 0xa8d8e8, 1);
    tree(p, 6, FLOOR + 4, 130, 11, t, rng, { moss: 0x1c3434, gen: 1 }); tree(p, 65, FLOOR + 4, 140, 9, t, rng, { moss: 0x1c3434, gen: 1 });
    floor(p, toneOf(0x18282a, 0xa8d8e8, 0.7));
    for (let i = 0; i < 50; i++) { const x = rng() * W; p.line(x, FLOOR + 2, x + rng() * 4 - 2, FLOOR - 3 - rng() * 5, rng() < 0.3 ? 0x3c5c54 : 0x16262a); }
    for (const [x, y] of [[13, 52], [17, 52], [55, 47], [59, 47]]) p.set(x, y, 0xf0e070);
  }, 0x0e1a22, 9),
  // Ossuário
  necromancer: () => scene([0x0e0c16, 0x1c1828, 0x2a2438, 0x1c1828], (p) => {
    const t = toneOf(0x2c283a, 0xb8a0f0, 1), bone = toneOf(0x82786e, 0xf0e8d0, 1);
    fill(p, 0, 0, W, FLOOR, stone(toneOf(0x242032, 0xb8a0f0, 0.7), 9, 6, 0));
    // Nichos cheios de crânios
    for (const [x, w] of [[2, 18], [49, 18]]) for (const y of [8, 26, 44]) {
      p.rect(x, y, w, 13, 0x0a0810); ledge(p, x - 1, y + 13, w + 2, 2, t);
      for (let i = 0; i < 3; i++) { const sx = x + 3 + i * 6, sy = y + 8 + (i & 1); p.disc(sx, sy, 2.7, (a, b) => at(bone, 0.5 + (a - sx - b + sy) * 0.07)); p.rect(sx - 1, sy + 2, 3, 2, at(bone, 0.36)); for (const e of [-1, 1]) p.set(sx + e, sy + 0.5, 0x0a0810); }
    }
    arch(p, 20, FLOOR, 29, 60, 4, t);
    for (let y = 26; y < FLOOR; y++) for (let x = 25; x < 45; x++) if (fbm(x / 7, y / 9, 3) > 0.52) p.set(x, y, mix(0x1c1828, 0x5c3c9c, (y - 20) / 60));
    floor(p, t);
    const c = flame(5, [0xffffff, 0xd8b8ff, 0x9860f0, 0x4c2c98], 2);
    for (const [x, y] of [[17, 62], [52, 62], [34, 24]]) { shine(p, x, y - 3, 13, 0x9860f0, 0.7); p.rect(x - 0.5, y, 2, FLOOR - 62 + (y < 30 ? 0 : 4), 0xd0c4b0); put(p, c, x, y); }
    for (let i = 0; i < 9; i++) { const x = i * 8 + 1, r = 1.6 + hash(i, 2); p.disc(x, H - 3 - (i % 2) * 2, r, at(bone, 0.4)); p.set(x, H - 3 - (i % 2) * 2, 0x0a0810); }
  }, 0x12101c, 11),
  // Cadafalso ao anoitecer
  executioner: () => scene([0x1a1422, 0x4c2a34, 0xa4543c, 0xd88c54], (p, rng) => {
    shine(p, 18, 44, 26, 0xffa060, 0.6); p.disc(18, 44, 9, (_, y) => mix(0xffc070, 0xe05030, (y - 35) / 18));
    for (const [x, w, h] of [[2, 6, 22], [28, 5, 17], [38, 7, 26], [58, 8, 20]]) tower(p, x, FLOOR, w, h, toneOf(0x74443c, 0xffb070, 0.5), rng, 'spire', 0);
    p.rect(0, 58, W, 10, 0x4c2c30);
    const t = toneOf(0x2c1c20, 0xffa868, 1), wood = grain(t, 9, 2, 0.1);
    // Forca de dois braços e o estrado
    fill(p, 55, 4, 5, 62, grain(t, 2, 9)); fill(p, 7, 6, 4, 60, grain(t, 2, 9)); fill(p, 2, 6, 64, 4, wood); for (let i = 0; i < 11; i++) { p.rect(54 - i, 20 - i, 2, 2, at(t, 0.5)); p.rect(11 + i, 20 - i, 2, 2, at(t, 0.5)); }
    for (const [x, l] of [[18, 12], [47, 17]]) { p.line(x, 10, x, 10 + l, 0xa88868); for (let a = 0; a < 6.3; a += 0.3) p.set(x + Math.cos(a) * 2.4, 13 + l + Math.sin(a) * 3.2, 0xb89470); }
    fill(p, 0, FLOOR, W, 12, wood); for (let x = 0; x < W; x += 10) p.rect(x, FLOOR, 1, 12, at(t, 0.05)); p.rect(0, FLOOR, W, 1, at(t, 0.85));
    for (const [x, y] of [[28, 17], [36, 22], [62, 27]]) { p.line(x - 2, y - 1, x, y, 0x1c1018); p.line(x, y, x + 2, y - 1, 0x1c1018); }
  }, 0x20141a, 13),
};

/** Trecho da zona para o retrato dos inimigos. */
const LAIRS: Record<Scenery, (p: Pix, rng: () => number) => void> = {
  ramparts: (p, rng) => {
    const c = PALETTES.ramparts[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, 1, c.window);
    archtree(p, 62, H, 7, t(0.85), rng, 16); citadel(p, 30, 60, 0.36, t(0.7), rng); mist(p, 34, 62, c.sky[4], 0, 0.8);
    kneeler(p, 58, 64, 0.42, t(0.42), -1); viaduct(p, 0, 66, 2, 17, 24, t(0.4));
    for (let i = 0; i < W; i += 14) { fill(p, i, 56, 9, 6, stone(t(0.18), 6, 4)); ledge(p, i, 55, 9, 2, t(0.18)); } fill(p, 0, 61, W, 8, stone(t(0.18), 9, 4)); floor(p, t(0.2));
  },
  swamp: (p, rng) => {
    const c = PALETTES.swamp[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, -1, c.window);
    for (let i = 0; i < 5; i++) tree(p, 8 + i * 14, 64, 70, 3.5, t(0.62), rng, { spread: 1 });
    tower(p, 38, 64, 11, 36, t(0.42), rng, 'ruin', 1); mist(p, 30, 64, c.sky[3], 0, 0.6);
    tree(p, 5, 69, 150, 14, t(0.12), rng, { moss: t(0.2).ramp[4], gen: 1 }); tree(p, 66, 69, 130, 8, t(0.12), rng, { moss: t(0.2).ramp[4], gen: 1 });
    for (let y = 64; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, fbm(x / 13, y / 4, 3) > 0.52 ? mix(c.sky[2], c.dark, 0.45) : at(t(0.18), 0.3 + noise(x / 3, y) * 0.3));
    for (let i = 0; i < 40; i++) { const x = rng() * W; p.line(x, 66, x + rng() * 3 - 1.5, 62 - rng() * 6, t(0.2).ramp[3 + Math.floor(rng() * 3)]); }
  },
  cathedral: (p, rng) => {
    const c = PALETTES.cathedral[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, -1, c.window);
    const o = orb('moon', 9, c.light); paste(p, { canvas: o, w: 19, h: 19 }, 7, 8);
    facade(p, 36, 64, 0.46, t(0.62), [c.window, 0xd87858, 0x90b0e8, 0xf0dc90], rng); mist(p, 36, 64, c.sky[4], 0, 0.7);
    angel(p, 57, 65, 0.42, t(0.34)); floor(p, t(0.28));
    for (const x of [-2, 63]) { fill(p, x, 0, 9, H, (_, y, u) => at(t(0.12), 0.45 + Math.cos(u * 6) * 0.25 - (y % 14 ? 0 : 0.2))); ledge(p, x - 2, 14, 13, 3, t(0.12)); ledge(p, x - 2, 64, 13, 4, t(0.12)); }
  },
  abyss: (p, rng) => {
    const c = PALETTES.abyss[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.4, 1, c.window);
    mountains(p, (x) => 56 - Math.max(0, 1 - Math.abs(x - 34) / 40) ** 1.6 * 28 - noise(x / 6, 1) * 5, t(0.62));
    const o = orb('sign', 8, c.fire[1]); shine(p, 34, 15, 26, c.fire[2], 0.6); paste(p, { canvas: o, w: o.width, h: o.height }, 34 - (o.width >> 1), 15 - (o.height >> 1));
    put(p, fall(4, 34, c.fire.slice(0, 4), 1), 33, 30); mist(p, 40, 66, c.sky[4], 0, 0.6);
    basalt(p, -6, 68, 26, 46, t(0.16), rng, c.fire[2]); basalt(p, 50, 68, 26, 54, t(0.14), rng, c.fire[2]);
    for (let y = 65; y < H; y++) for (let x = 0; x < W; x++) { const n = Math.abs(fbm(x / 13, y / 5, 3) - 0.5); p.set(x, y, n < 0.018 ? c.fire[1] : n < 0.04 ? c.fire[3] : at(t(0.12), 0.34 + noise(x / 3, y) * 0.24)); }
  },
  frost: (p, rng) => {
    const c = PALETTES.frost[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, 1, c.window);
    mountains(p, (x) => 46 - Math.max(0, 1 - Math.abs(x - 46) / 34) * 24 - noise(x / 6, 1) * 7, t(0.66), 9); citadel(p, 16, 62, 0.3, t(0.56), rng); mist(p, 36, 62, c.sky[4], 0, 0.8);
    kneeler(p, 50, 66, 0.44, t(0.4), -1); snowcap(p, c.light, 2); tree(p, 5, 68, 110, 7, t(0.16), rng, { gen: 1 });
    for (let x = 0; x < W; x++) { const y0 = 62 + Math.round(noise(x / 12, 4) * 5); for (let y = y0; y < H; y++) p.set(x, y, at(t(0.72), 0.66 - (y - y0) * 0.03 + (noise(x / 4, y / 2) - 0.5) * 0.3)); }
  },
  grove: (p, rng) => {
    const c = PALETTES.grove[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, -1), red = toneOf(c.cloth, 0xffa080, 0.8, -1);
    const o = orb('moon', 12, c.light); paste(p, { canvas: o, w: o.width, h: o.height }, 22, 5);
    for (let i = 0; i < 6; i++) tree(p, 4 + i * 12, 66, 90, 4, t(0.55), rng, { spread: 1 }); mist(p, 34, 66, c.sky[3], 0, 0.6);
    tree(p, 6, 69, 150, 15, t(0.14), rng, { gen: 1 }); tree(p, 64, 69, 150, 13, t(0.14), rng, { gen: 1 }); carve(p, 7, 40, 5, t(0.14), 0xffb070); carve(p, 64, 46, 4, t(0.14), 0xffb070);
    foliage(p, 6, 6, 26, 11, red); foliage(p, 62, 4, 26, 12, red);
    for (let y = 65; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, hash(x >> 1, y) < 0.3 ? at(red, 0.25 + hash(x, y) * 0.4) : at(t(0.14), 0.3 + noise(x / 3, y) * 0.3));
  },
  crypt: (p) => {
    const c = PALETTES.crypt[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.5, 1), bone = toneOf(0x9c8c70, c.light, 1);
    fill(p, 0, 0, W, 68, stone(t(0.3), 9, 6, 0)); skullwall(p, 0, 12, W, 34, 5, toneOf(mix(0x9c8c70, c.dark, 0.45), c.light, 0.9)); ledge(p, 0, 46, W, 3, t(0.4));
    arch(p, 17, 67, 35, 62, 5, t(0.5)); for (let y = 14; y < 66; y++) for (let x = 23; x < 46; x++) if (Math.abs(x - 34) < 11) p.set(x, y, mix(0x0c0808, 0x6c4820, Math.max(0, (y - 24) / 70)));
    floor(p, t(0.34)); const f = flame(6, c.fire, 2);
    for (const [x, y] of [[8, 58], [13, 61], [56, 60], [62, 57], [34, 63]]) { shine(p, x, y - 3, 14, 0xffa040, 0.7); p.rect(x - 1, y, 2, 68 - y, 0xe0d4b8); put(p, f, x, y); }
    for (let i = 0; i < 8; i++) deadhead(p, i * 9 + 4, H - 4 - (i % 2) * 2, 3, bone);
  },
  altar: (p, rng) => {
    const c = PALETTES.altar[0], t = (k: number) => toneOf(mix(c.dark, c.haze, k), c.light, 1 - k * 0.6, 1, c.window);
    const o = orb('eclipse', 10, c.fire[1]); shine(p, 35, 18, 30, 0xffe0a0, 0.7); paste(p, { canvas: o, w: o.width, h: o.height }, 35 - (o.width >> 1), 18 - (o.height >> 1));
    for (const [x, h, k] of [[6, 46, 0.35], [18, 36, 0.24], [52, 36, -0.24], [64, 46, -0.35]]) leaning(p, x, 66, 9, h, k, t(0.6), rng); mist(p, 36, 66, c.sky[4], 0, 0.7);
    for (const [x, h] of [[10, 34], [60, 40], [46, 24]]) bigSword(p, x, 68, h, (x - 35) * 0.05, t(0.24));
    for (let x = 0; x < W; x++) { const y0 = 63 + Math.round(noise(x / 14, 8) * 4); for (let y = y0; y < H; y++) p.set(x, y, hash(x, y) < 0.012 ? c.fire[2] : at(t(0.5), 0.6 - (y - y0) * 0.025 + Math.sin(x * 0.3 + y * 1.3) * 0.08)); }
  },
};

const cache = new Map<string, HTMLCanvasElement>();
const once = (key: string, make: () => HTMLCanvasElement) => { let c = cache.get(key); if (!c) cache.set(key, (c = make())); return c; };

/** Terra natal do herói, 69x78, escura no miolo para a figura se destacar. Não alterar: é compartilhada. */
export const portraitScene = (hero: HeroId): HTMLCanvasElement => once(hero, HOMES[hero]);
/** Trecho da zona, no mesmo formato, para os inimigos. */
export const zoneBackdrop = (id: Scenery): HTMLCanvasElement => once(id, () => scene(PALETTES[id][0].sky, LAIRS[id], PALETTES[id][0].dark, 17));
