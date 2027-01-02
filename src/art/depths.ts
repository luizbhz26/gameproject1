// As quatro zonas abaixo do Abismo: o ermo nevado, o bosque dos rostos, o ossário e o primeiro altar.
import {
  angel, arch, archtree, at, basalt, cage, chain, citadel, clouds, fbm, fill, flame, hash, kneeler, ledge, limb, mist, mountains, noise, orb, rib, shaft, spire,
  stone, swing, toneOf, tower, tree, viaduct, type Prop, type Rng, type Strip, type Tone,
} from './pieces';
import { Pix, bayer, mix, type Color } from './pix';
import { GROUND_Y, TILE, VIEW_H, along, bonfire, context, crowsOf, fire, layer, pool, reflect, relics, sky, slabs, tile, type Scene } from './scenery';

// ---------- Peças ----------

/** Neve acumulada em tudo que tem topo, na espessura `depth`. Galho fino só segura um fio. */
export function snowcap(p: Pix, color: Color, depth: number) {
  const shade = mix(color, 0x5c84ac, 0.3), deep = mix(color, 0x3c5c90, 0.55), { w, h, data } = p, src = data.slice();
  for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
    if (!(src[y * w + x] >>> 24) || src[(y - 1) * w + x] >>> 24) continue;
    let run = 1;
    while (run < depth * 2 && y + run < h && src[(y + run) * w + x] >>> 24) run++;
    const d = Math.max(1, Math.min(Math.ceil(run * 0.45), Math.round(depth * (0.5 + noise(x / 4, y / 9) * 0.9))));
    for (let j = run > 3 ? -1 : 0; j < d; j++) p.set(x, y + j, d < 2 ? (run < 3 ? shade : color) : j >= d - 1 ? deep : j >= d - 2 && d > 2 ? shade : color);
  }
}

/** Copa densa: tufos redondos que se sobrepõem, cada um com topo claro e barriga escura. */
export function foliage(p: Pix, cx: number, cy: number, rx: number, ry: number, tone: Tone) {
  const gx = Math.max(5, Math.min(11, rx * 0.13)), gy = gx * 0.62, seed = Math.round(cx * 7 + cy * 13);
  // De cima para baixo: o tufo de baixo cobre a barriga do de cima
  for (let row = Math.floor(-ry / gy); row * gy < ry; row++) for (let col = Math.floor(-rx / gx); col * gx < rx; col++) {
    const px = (col + (row & 1) * 0.5 + (hash(col + seed, row) - 0.5) * 0.7) * gx, py = (row + (hash(col, row + seed) - 0.5) * 0.7) * gy;
    if (Math.hypot(px / rx, py / ry) + (hash(col + 90, row + seed) - 0.5) * 0.44 > 0.84) continue;
    const r = gx * (0.68 + hash(col + seed, row + 50) * 0.5), flat = 0.68, base = 0.42 - (py / ry) * 0.16 + (hash(row + seed, col) - 0.5) * 0.2;
    for (let j = -Math.ceil(r * flat); j <= r * flat + 2; j++) for (let i = -Math.ceil(r) - 1; i <= r + 1; i++) {
      // Borda recortada em folhas de dois pixels
      const d = Math.hypot(i / r, j / (r * flat)) + (hash((cx + px + i) >> 1, cy + py + j) - 0.5) * 0.42;
      if (d < 1) p.set(cx + px + i, cy + py + j, at(tone, base + ((i * tone.side * 0.4 - j * 1.3) / r) * 0.3 - (d > 0.8 && j > 0 ? 0.16 : 0) + (hash((cx + px + i) >> 1, (cy + py + j) | 0) > 0.86 ? 0.13 : 0)));
    }
  }
}

/** Rosto entalhado num tronco; `glow` acende os olhos. */
export function carve(p: Pix, x: number, y: number, r: number, tone: Tone, glow?: Color) {
  for (let j = -r * 1.5; j <= r * 1.6; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i / r, j / (r * 1.55)); if (d < 1) p.set(x + i, y + j, at(tone, d > 0.84 ? 0.06 : 0.62 - d * 0.16 - (i / r) * tone.side * -0.12 + (hash(x + i, (y + j) >> 2) - 0.5) * 0.12)); }
  for (const s of [-1, 1]) { const ex = x + s * r * 0.42, ey = y - r * 0.25; p.poly([ex - r * 0.3, ey + s * r * 0.08, ex + r * 0.3, ey - s * r * 0.08, ex + r * 0.1, ey + r * 0.38], glow ?? at(tone, 0.02)); }
  p.poly([x - r * 0.1, y, x + r * 0.16, y + r * 0.5, x - r * 0.16, y + r * 0.5], at(tone, 0.2));
  p.poly([x - r * 0.5, y + r * 0.78, x + r * 0.5, y + r * 0.72, x + r * 0.22, y + r * 1.16, x - r * 0.24, y + r * 1.16], at(tone, 0.02));
}

export function deadhead(p: Pix, x: number, y: number, r: number, tone: Tone) {
  p.disc(x, y, r, (i, j) => at(tone, 0.56 + (((i - x) * tone.side - (j - y)) / r) * 0.24));
  p.rect(Math.round(x - r * 0.5), Math.round(y + r * 0.7), Math.max(2, Math.round(r)), Math.max(1, Math.round(r * 0.55)), at(tone, 0.44));
  for (const s of [-1, 1]) p.rect(Math.round(x + s * r * 0.42 - r * 0.2), Math.round(y - r * 0.1), Math.max(1, Math.round(r * 0.42)), Math.max(1, Math.round(r * 0.5)), at(tone, 0.02));
  if (r > 2.5) p.set(x, y + r * 0.5, at(tone, 0.05));
}
/** Parede de crânios empilhados, com ossos longos entre as fiadas. */
export function skullwall(p: Pix, x: number, y: number, w: number, h: number, size: number, tone: Tone) {
  p.rect(x, y, w, h, at(tone, 0.03));
  for (let j = 0, row = 0; j < h; j += size + 0.5, row++) {
    const bones = row % 4 === 3;
    for (let i = (row & 1) * size * 0.5; i < w; i += size) {
      const a = x + i, b = y + j + size * 0.5;
      if (bones) { p.disc(a + size / 2, b - 1, size * 0.28, at(tone, 0.5 + hash(a, b) * 0.25)); p.disc(a + size / 2, b + 1, size * 0.28, at(tone, 0.34 + hash(a, b) * 0.2)); }
      else if (hash(a | 0, b | 0) > 0.05) deadhead(p, a + size / 2, b, size * 0.47, { ...tone, ramp: tone.ramp.map((c) => mix(c, tone.ramp[0], hash(a | 0, row) * 0.34)) });
    }
  }
}

/** Torre que cedeu para o lado: `slant` é quanto anda por pixel de altura. */
export function leaning(p: Pix, x: number, base: number, w: number, h: number, slant: number, tone: Tone, rng: Rng) {
  const own = new Pix(w * 5, h + 60), cx = Math.floor(w * 2);
  tower(own, cx, h + 58, w, h, tone, rng, rng() < 0.5 ? 'ruin' : 'spire', 0.6);
  for (let j = 0; j < own.h; j++) { const up = own.h - 2 - j, dx = Math.round(up * slant); for (let i = 0; i < own.w; i++) { const v = own.data[j * own.w + i]; if (v >>> 24) p.set(x - cx + i + dx, base - up, ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255)); } }
}

/** Espada colossal fincada no chão: lâmina chanfrada com canaleta, guarda, punho enrolado e pomo. */
export function bigSword(p: Pix, x: number, base: number, h: number, lean: number, tone: Tone) {
  const w = Math.max(2, h * 0.07), a = Math.atan(lean * 0.24), sin = Math.sin(a), cos = Math.cos(a), id = Math.round(x + h), reach = w * 4 + Math.abs(sin) * h;
  const GUARD = h * 0.68, GRIP = h * 0.73, POMMEL = h * 0.95;
  for (let y = Math.max(0, Math.floor(base - h * 1.04)); y <= base + 3; y++) for (let i = Math.floor(x - reach); i <= x + reach; i++) {
    const dx = i - x, up = base - y, s = dx * cos - up * sin, t = dx * sin + up * cos, lit = s * tone.side, side = Math.abs(s);
    let v = -1;
    if (t < GUARD) {
      // O fio é mordido em poucos lugares, com lascas largas
      const bite = noise(t / 5 + id, s > 0 ? 3 : 9), edge = w - Math.max(0, bite - 0.72) * w * 2.2, wear = noise(s / 2.2 + id, t / 24) - 0.5;
      if (side > edge) continue;
      if (side < w * 0.17) v = lit > 0 ? 0.3 : 0.1;
      else if (side > edge - Math.max(1, w * 0.17)) v = lit > 0 ? 0.96 : 0.5;
      else v = (lit > 0 ? 0.66 : 0.3) + wear * 0.26;
      v -= Math.max(0, 1 - (GUARD - t) / (w * 1.6)) * 0.26;
      if (t < h * 0.1) v -= 0.1;
    } else if (t < GRIP) {
      const span = w * 3.5, droop = (side / span) ** 2 * w * 0.5, top = GRIP - droop * 0.4, low = GUARD - droop;
      if (side > span || t > top || t < low) continue;
      v = t > top - 1.2 ? 0.95 : t < low + 1.2 ? 0.14 : 0.5 + (lit / span) * 0.16;
      if (side > span - w * 0.55) v += 0.1; else if (side < w * 0.8) v = t > top - 1.2 ? 1 : 0.68 - (Math.abs(s) / w) * 0.3;
    } else if (t < POMMEL) {
      const r = w * 0.46;
      if (side > r) continue;
      v = 0.42 + (lit / r) * 0.3 - (Math.floor((t + s * 0.7) / Math.max(2, w * 0.42)) & 1 ? 0.2 : 0);
    }
    const q = Math.hypot(s, t - POMMEL - w * 0.3) / (w * 0.78);
    if (q < 1) v = q < 0.34 ? 0.16 : 0.5 + ((lit + t - POMMEL - w * 0.3) / w) * 0.36;
    if (v >= 0) p.set(i, y, at(tone, v));
  }
}

/** Rosto de madeira pendurado por um fio. */
function mask(rope: number, k: number, wood: Tone, tone: Tone): Strip {
  const p = new Pix(Math.ceil(22 * k), Math.ceil(rope + 26 * k)), x = Math.floor(p.w / 2);
  p.rect(x, 0, 1, rope, at(tone, 0.4));
  carve(p, x, Math.round(rope + 9 * k), Math.round(6 * k), wood);
  return swing(p, x, 3.4, 0.5);
}

/** Monte suave de neve ou cinza na linha do chão, emendado na horizontal. */
const dune = (x: number, seed: number, period = 12) => fbm((x / TILE) * period, seed, 3, period);

// ---------- Cenas ----------

/** Ermo da Última Neve: cidadela soterrada sob a aurora e um gigante que congelou de joelhos. */
export function frost(mood: number): Scene {
  const x = context('frost', mood, 71, 1), { c, rng, tone, haze } = x, snow = mix(c.light, c.haze, 0.3);
  const cap = (p: Pix, k: number, depth: number) => snowcap(p, mix(snow, c.haze, k), depth);

  const high = tile();
  clouds(high, 10, 130, 5, 4, 0.56, c.cloud[0], c.cloud[1], 11 + mood);
  // Cortina de aurora: luz somada, que pulsa devagar
  const aurora = tile(), hues = [[0x38e0a0, 0x3060d0], [0x9060ff, 0x3040a0], [0xff6080, 0x702060], [0x80c0e0, 0x405080]][mood];
  for (let i = 0; i < TILE; i++) for (const [s, y0, h] of [[3, 86, 70], [8, 60, 50]]) {
    const base = y0 + (dune(i, s, 4) - 0.5) * 78, ray = 0.3 + fbm((i / TILE) * 72, s, 2, 72) * 0.9, gap = Math.max(0, dune(i, s + 5, 5) - 0.36) * 2.4;
    for (let j = 0; j < h; j++) { const u = j / h, v = ray * gap * (1 - u) ** 1.4 * Math.min(1, j / 5); if (v * 7 > bayer(i, j) * 0.5 + 0.3) aurora.set(i, base - j, mix(mix(hues[0], hues[1], u), 0, Math.max(0, 1 - Math.floor(v * 7 + bayer(i, j)) / 7))); }
  }

  const giant = tile();
  mountains(giant, (i) => 150 - Math.abs(((i + 130) % 360) / 180 - 1) * -64 - dune(i, 3, 9) * 62, tone(0.72, 0.6), 26);
  citadel(giant, 330, 200, 0.94, tone(0.62, 0.62, true), rng); cap(giant, 0.3, 3);
  mist(giant, 110, 200, c.sky[4], 0, 0.9);

  const far = tile();
  viaduct(far, 420, 204, 7, 34, 46, tone(0.52, 0.6), 4);
  for (const [px, w, h] of [[40, 15, 78], [84, 11, 52], [250, 13, 66], [700, 12, 60]]) tower(far, px, 204, w, h, tone(0.5, 0.6, true), rng, 'ruin', 0.5);
  along(9, rng, (i) => tree(far, i, 205, 50 + rng() * 26, 4, tone(0.48, 0.6), rng, { spread: 1.1 }));
  cap(far, 0.24, 3); mist(far, 142, 204, c.sky[3], 0, 0.72);

  const mid = tile(), m = tone(0.32, 0.9);
  kneeler(mid, 150, 208, 1.14, m, 1); arch(mid, 352, 208, 74, 88, 12, m, 0.5); arch(mid, 560, 208, 60, 74, 10, m);
  for (const px of [480, 690]) tree(mid, px, 208, 92, 8, m, rng, { spread: 1.5 });
  cap(mid, 0.14, 5);
  // Pingentes sob os arcos e os braços
  for (let i = 0; i < TILE; i++) if (hash(i, 7) < 0.3) for (let y = 110; y < 190; y++) if (mid.data[y * TILE + i] >>> 24 && !(mid.data[(y + 1) * TILE + i] >>> 24)) { const l = 2 + hash(i, y) * 8; for (let j = 1; j < l; j++) mid.set(i, y + j, mix(c.light, 0x6ca8d4, j / l)); break; }
  for (let i = 0; i < TILE; i++) { const y0 = 200 - dune(i, 14, 8) * 22; for (let y = Math.round(y0); y < 212; y++) mid.set(i, y, mix(snow, c.haze, 0.24 + (y - y0) / 40)); }
  mist(mid, 152, 210, mix(c.haze, c.sky[4], 0.5), 0, 0.5);

  const near = tile(), n = tone(0.14, 1, true), nearProps: Prop[] = [], ice = toneOf(mix(0x3c6c9c, c.dark, 0.2), 0xe8fcff, 1);
  for (const [px, w, h] of [[64, 54, 96], [610, 70, 118]]) basalt(near, px, 212, w, h, ice, rng);
  tree(near, 190, 212, 176, 15, n, rng, { gen: 1, lean: -0.12 });
  tower(near, 506, 212, 34, 118, n, rng, 'ruin', 0.5);
  cap(near, 0, 5);
  for (let i = 0; i < TILE; i++) { const y0 = 205 - dune(i, 21, 10) * 26 + 8; for (let y = Math.round(y0); y < 214; y++) near.set(i, y, mix(snow, c.haze, 0.1 + (y - y0) / 50 + (fbm(i / 9, y / 3, 2, 80) - 0.5) * 0.3)); }
  nearProps.push(...fire(c, 360, 205, 13, flame(13, c.fire, 2), 48, 0.45), { x: 523, y: 150, glow: { radius: 34, color: c.window, alpha: 0.4 }, breathe: 0.3 });
  mist(near, 176, 212, mix(c.haze, c.light, 0.3), 0, 0.3);

  // Neve funda com placas de gelo que espelham o céu
  const play = tile(), g = toneOf(mix(c.haze, c.dark, 0.16), c.light, 0.72), frozen = (i: number, y: number) => fbm(i / 60, y / 12 + 40, 3, 12);
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) for (let i = 0; i < TILE; i++) {
    const d = dune(i + y * 1.6, 30 + y / 24, 24), v = 0.56 + (d - 0.5) * 0.8 + (noise(i / 3, y / 1.6, 240) - 0.5) * 0.12 - (y / 56) * 0.18;
    play.set(i, GROUND_Y + y, hash(i, y + 90) < 0.008 ? 0xffffff : frozen(i, y) > 0.6 ? mix(0x34607e, c.haze, 0.3 + hash(i >> 3, y) * 0.1) : frozen(i, y) > 0.585 ? mix(c.light, c.haze, 0.2) : mix(at(g, v), 0x4c6c90, Math.max(0, 0.5 - d) * 0.9));
  }
  for (let i = 0; i < TILE; i++) { const h = Math.round(dune(i, 50, 30) * 5); for (let j = 1; j <= h; j++) play.set(i, GROUND_Y - j, at(g, 0.86 - (h - j) * 0.06)); }
  reflect(play, [near, mid], c, (i, y) => (frozen(i, y - GROUND_Y) > 0.6 ? 0.42 : 0));
  const wet = pool(play, (i, y) => (frozen(i, y - GROUND_Y) - 0.6) * 14 + 0.1);
  relics(play, toneOf(haze(0.2), c.light, 1), [60, 170, 320, 470, 590, 680], rng);
  bonfire(play, 268, GROUND_Y + 3, toneOf(haze(0.2), c.light, 1), c);
  const playProps = fire(c, 268, GROUND_Y - 1, 15, flame(15, c.fire, 4), 58, 0.5);

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.5), c.light, 0.6);
  tree(front, 60, 276, 170, 14, f, rng, { gen: 1, lean: -0.1 }); tree(front, 560, 276, 120, 9, f, rng, { gen: 1, lean: 0.2 });
  cap(front, 0.3, 4);

  return {
    water: { mask: wet(), deep: mix(0x34607e, c.haze, 0.3), wave: 0, stretch: 1.7 },
    sky: sky(c, mood === 3 ? 0 : 120, rng),
    back: [layer(high, 0.015, { drift: 4 }), layer(giant, 0.03), layer(aurora, 0.02, { pulse: 0.5, drift: 1 }), layer(far, 0.12), layer(mid, 0.27, { fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9)],
    light: { x: 356, y: 46, radius: 15, color: c.light, strength: c.strength * 0.75, rays: 0.2 }, orb: orb(c.orb, 15, c.light),
    fog: { color: mix(c.haze, c.sky[2], 0.3), density: 0.34 }, particles: 'snow', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x103060, 0.4), light: c.light }, flyers: { crows: crowsOf(x, 0.3) },
  };
}

/** Bosque dos Rostos: troncos entalhados, copas vermelhas e máscaras que balançam sob uma lua enorme. */
export function grove(mood: number): Scene {
  const x = context('grove', mood, 83, -1), { c, rng, tone, haze } = x, leaf = (k: number) => toneOf(mix(c.cloth, c.haze, k), mix(c.light, 0xff9070, 0.5), 0.95 - k * 0.5, -1), wood = toneOf(0xa89070, c.light, 0.9, -1);

  const high = tile();
  clouds(high, 20, 140, 6, 4, 0.6, c.cloud[0], c.cloud[1], 21 + mood);
  const giant = tile();
  for (const [px, w, top] of [[70, 20, 44], [180, 13, 74], [430, 24, 34], [566, 14, 70], [660, 17, 56]]) archtree(giant, px, 204, w, tone(0.74, 0.5), rng, top);
  for (const [px, py, rx, ry] of [[70, 36, 78, 22], [440, 24, 74, 20], [660, 50, 62, 17], [566, 66, 46, 13], [180, 70, 40, 12]]) foliage(giant, px, py, rx, ry, leaf(0.58));
  mist(giant, 110, 202, c.sky[4], 0, 0.9);

  const far = tile();
  along(13, rng, (i) => tree(far, i, 206, 110 + rng() * 50, 5 + rng() * 3, tone(0.52, 0.6), rng, { spread: 0.9, gen: 1 }));
  along(13, rng, (i) => foliage(far, i, 26 + rng() * 22, 40, 12, leaf(0.44)));
  mist(far, 120, 206, c.sky[3], 0, 0.78);

  const mid = tile(), m = tone(0.3, 0.9), midProps: Prop[] = [], eye = mix(c.window, 0xffe0a0, 0.3);
  for (const [i, px] of [50, 190, 330, 462, 620].entries()) {
    const thick = 22 + (i % 3) * 5;
    tree(mid, px, 208, 230, thick, m, rng, { gen: 1, roots: 1.2 });
    carve(mid, px, 122 + (i % 2) * 22, 8 + (i % 3) * 2, m, eye);
    midProps.push({ x: px, y: 122 + (i % 2) * 22, breathe: 0.7, glow: { radius: 26, color: c.window, alpha: 0.42 } });
  }
  along(9, rng, (i) => foliage(mid, i, 22 + rng() * 26, 52, 17, leaf(0.24)));
  mist(mid, 150, 208, mix(c.haze, c.sky[3], 0.4), 0, 0.6);

  const near = tile(), n = tone(0.1, 1), nearProps: Prop[] = [];
  for (const [px, thick] of [[24, 40], [392, 46]]) { tree(near, px, 212, 280, thick, n, rng, { gen: 1, roots: 1.5 }); carve(near, px, 112, thick * 0.34, n, eye); nearProps.push({ x: px, y: 112, breathe: 0.8, glow: { radius: 46, color: c.window, alpha: 0.5 } }); }
  tree(near, 200, 212, 210, 15, n, rng, { gen: 1, lean: 0.1 }); tree(near, 596, 212, 210, 18, n, rng, { gen: 1, lean: -0.12 });
  for (const [px, py, rx, ry] of [[30, 4, 120, 26], [250, 10, 74, 18], [400, 0, 130, 28], [600, 8, 84, 20]]) foliage(near, px, py, rx, ry, leaf(0.06));
  for (const [px, rope, k] of [[96, 54, 1.5], [140, 78, 1.15], [288, 48, 1.3], [326, 84, 1.7], [486, 62, 1.35], [520, 92, 1.1], [660, 70, 1.6]]) nearProps.push({ x: px, y: -4, strip: mask(rope, k, wood, n), fps: 6 });
  // Cogumelos de luz nas raízes
  for (let i = 0; i < 22; i++) { const px = rng() * TILE, h = 3 + rng() * 7, py = 208; near.rect(px, py - h, 1, h, 0xd8d0b8); near.rect(px - 2, py - h - 1, 5, 2, c.fire[1]); near.rect(px - 1, py - h - 2, 3, 1, c.fire[0]); if (i % 3 === 0) nearProps.push({ x: px, y: py - h, breathe: 0.5, glow: { radius: 18, color: c.fire[2], alpha: 0.45 } }); }
  mist(near, 168, 212, mix(c.haze, c.dark, 0.3), 0, 0.34);

  // Tapete de folhas sobre terra e raízes
  const play = tile(), g = toneOf(mix(c.dark, c.haze, 0.22), c.light, 0.85, -1), red = leaf(0.1), drift = (i: number, y: number) => fbm(i / 48, y / 12 + 8, 3, 15);
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) for (let i = 0; i < TILE; i++) {
    const cover = drift(i, y), root = Math.abs(fbm(i / 72, y / 18 + 60, 3, 10) - 0.5);
    let color = at(g, 0.36 + (noise(i / 4, y / 2, 180) - 0.5) * 0.34 - y / 300);
    if (root < 0.016 + y * 0.0002) color = at(g, root < 0.006 ? 0.78 : 0.5); else if (cover > 0.52) color = at(red, 0.06 + (cover - 0.52) * 0.8);
    play.set(i, GROUND_Y + y, color);
  }
  // Folha a folha, do fundo para a frente: crescem com a proximidade e cada uma deixa a sua sombra
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) for (let n = 0; n < 150 - y * 1.9; n++) {
    const i = rng() * TILE, cover = drift(i, y);
    if (rng() > (cover - 0.3) * 3.4) continue;
    const long = 2 + Math.floor(y / 15 + rng() * 1.6), tall = y > 26 && rng() < 0.6 ? 2 : 1, v = 0.2 + rng() * 0.52 + (cover - 0.5) * 0.5 - y / 380, lean = rng() < 0.5 ? 1 : -1;
    play.rect(i + 1, GROUND_Y + y + tall, long - 1, 1, at(red, 0.03));
    for (let j = 0; j < tall; j++) play.rect(i + j * lean, GROUND_Y + y + j, long - j, 1, at(red, v - j * 0.2));
    if (long > 3) play.set(i + (lean > 0 ? 0 : long - 1), GROUND_Y + y, at(red, v + 0.24));
  }
  for (let i = 0; i < TILE; i++) { const h = Math.round(hash(i >> 1, 8) * 4); for (let j = 1; j <= h; j++) play.set(i, GROUND_Y - j, hash(i, j) < 0.5 ? at(red, 0.5) : at(g, 0.5)); }
  // Um córrego entre as raízes, com folhas boiando
  const brook = (i: number, y: number) => 0.53 - fbm(i / 72, (y - GROUND_Y) / 15 + 26, 3, 10) - Math.max(0, 5 - (y - GROUND_Y)) * 0.03, leafy = (i: number, y: number) => hash(i >> 1, y + 300) < 0.022;
  reflect(play, [near, mid], c, (i, y) => (brook(i, y) > 0 && !leafy(i, y) ? 0.5 : 0), 2.4);
  const wet = pool(play, (i, y) => (leafy(i, y) ? 0 : brook(i, y) * 12));
  relics(play, toneOf(haze(0.16), c.light, 1, -1), [40, 180, 340, 450, 560, 690], rng);
  bonfire(play, 268, GROUND_Y + 3, toneOf(haze(0.18), c.light, 1, -1), c);
  const playProps = fire(c, 268, GROUND_Y - 1, 15, flame(15, c.fire, 4), 58, 0.5);
  for (const [px, sl] of [[140, 0.5], [400, 0.5], [610, 0.5]]) playProps.push({ x: px, y: 60, strip: shaft(16, 150, sl, c.light, 0.16), add: true, breathe: 0.5 });

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.6), c.light, 0.4, -1), dim = toneOf(mix(c.cloth, 0x000000, 0.66), c.light, 0.3, -1);
  tree(front, 60, 280, 320, 34, f, rng, { gen: 1 });
  for (const [px, py, rx, ry] of [[60, -4, 130, 24], [330, -6, 90, 18], [600, -4, 120, 22]]) foliage(front, px, py, rx, ry, dim);
  const frontProps: Prop[] = [{ x: 330, y: -4, strip: mask(36, 3, toneOf(0x3c3028, c.light, 0.5, -1), f), fps: 6 }, { x: 590, y: -4, strip: mask(50, 2.4, toneOf(0x3c3028, c.light, 0.5, -1), f), fps: 6 }];

  return {
    water: { mask: wet(), deep: mix(c.dark, c.haze, 0.22), wave: 0.9, stretch: 3 },
    sky: sky(c, mood === 3 ? 0 : 90, rng),
    back: [layer(high, 0.015, { drift: 2 }), layer(giant, 0.03), layer(far, 0.12), layer(mid, 0.27, { props: midProps, fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9, { props: frontProps })],
    light: { x: 296, y: 74, radius: 44, color: c.light, strength: c.strength, rays: 0.34 }, orb: orb(c.orb, 44, c.light),
    fog: { color: mix(c.haze, c.light, 0.1), density: 0.6 }, particles: 'leaves', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x082838, 0.45), light: c.light }, flyers: { crows: crowsOf(x, 0.14) },
  };
}

/** Ossário Real: paredes de crânios, mil velas e o rei de pedra que ninguém enterrou. */
export function crypt(mood: number): Scene {
  const x = context('crypt', mood, 97, 1), { c, rng, tone, haze } = x, bone = (k: number, d = 0.9) => toneOf(mix(0xa08c68, haze(0.1), k), c.light, d), candle = flame(5, c.fire, 1);

  const high = tile();
  // Abóbada: nervuras que se perdem no escuro
  for (let b = 0; b < 4; b++) for (const s of [-1, 1]) for (let i = 0; i < 90; i++) { const px = b * 180 + 90 + s * i, y = 8 + (i / 90) ** 2 * 84; for (let j = 0; j < 5; j++) high.set(px, y + j, at(tone(0.42, 0.6), j === 0 ? 0.7 : 0.4 - j * 0.06)); }
  const giant = tile(), gt = tone(0.72, 0.7), giantProps: Prop[] = [];
  fill(giant, 0, 96, TILE, 108, stone(tone(0.5, 0.5), 16, 9, 0));
  for (let b = 0; b < 8; b++) { arch(giant, b * 90 + 6, 204, 78, 116, 12, gt); for (let y = 100; y < 204; y++) for (let i = 0; i < 52; i++) { const d = Math.abs(i - 26) / 26; if (y > 104 + d * d * 40) giant.set(b * 90 + 19 + i, y, mix(haze(0.14), haze(0.6), Math.max(0, (y - 130) / 130) + bayer(i, y) * 0.04)); } }
  kneeler(giant, 285, 204, 1.5, tone(0.86, 0.8), -1);
  giantProps.push({ x: 285, y: 120, breathe: 0.3, glow: { radius: 90, color: c.window, alpha: 0.4 } });
  for (let i = 0; i < 46; i++) { const px = 200 + rng() * 170, py = 196 + rng() * 6; giant.rect(px, py - 4, 1, 4, 0xf0e0b8); giant.set(px, py - 5, c.fire[0]); giant.set(px, py - 6, c.fire[1]); }
  mist(giant, 150, 206, mix(c.haze, c.window, 0.3), 0, 0.5);

  const far = tile(), farProps: Prop[] = [];
  for (let b = 0; b < 6; b++) {
    const bx = b * 120;
    skullwall(far, bx, 112, 46, 92, 5, bone(0.62, 0.7)); ledge(far, bx - 2, 108, 50, 4, tone(0.5, 0.8)); ledge(far, bx - 2, 158, 50, 3, tone(0.5, 0.8));
    angel(far, bx + 83, 206, 0.62, tone(0.46, 0.8));
    for (let k = 0; k < 6; k++) { const px = bx + 54 + rng() * 58; far.rect(px, 200, 1, 5, 0xe8d8b0); farProps.push({ x: px + 0.5, y: 200, strip: candle, fps: 7 + k }); }
    farProps.push({ x: bx + 84, y: 196, breathe: 0.3, glow: { radius: 40, color: c.fire[2], alpha: 0.34 } });
  }
  mist(far, 168, 206, mix(c.haze, c.window, 0.2), 0, 0.4);

  const mid = tile(), m = tone(0.24, 0.95), midProps: Prop[] = [];
  for (let b = 0; b < 4; b++) {
    const bx = b * 180;
    fill(mid, bx, 0, 44, 210, stone(m, 12, 7, 0.2)); skullwall(mid, bx + 7, 60, 30, 122, 6, bone(0.34));
    for (const y of [52, 120, 184]) ledge(mid, bx - 4, y, 52, 7, m);
    // Arco baixo que liga os pilares
    for (let i = 0; i < 136; i++) { const d = Math.abs(i - 68) / 68, edge = 40 + d ** 2.2 * 58; for (let y = 0; y < edge; y++) mid.set(bx + 44 + i, y, edge - y < 2 ? at(m, 0.08) : edge - y < 5 ? at(m, 0.76) : edge - y < 7 ? at(m, 0.14) : stone(m, 12, 7, 0)(bx + 44 + i, y, 0)); }
    midProps.push({ x: bx + 112, y: 36, strip: b % 2 ? cage(64, 1.1, m) : chain(70, m), fps: 6 });
    for (let k = 0; k < 9; k++) { const px = bx + 50 + rng() * 122, h = 4 + rng() * 9; mid.rect(px, 206 - h, 2, h, mix(0xe8dcb8, c.haze, 0.2)); midProps.push({ x: px + 1, y: 206 - h, strip: candle, fps: 7 + (k % 4), ...(k % 3 === 0 && { glow: { radius: 26, color: c.fire[2], alpha: 0.34 } }) }); }
  }
  mist(mid, 176, 208, mix(c.haze, c.dark, 0.2), 0, 0.34);

  // Pilhas de ossos, caixões e costelas de algo grande demais para a cripta
  const near = tile(), n = tone(0.1, 1), b1 = bone(0.16, 1), nearProps: Prop[] = [];
  for (const [px, w] of [[96, 90], [470, 120]]) for (let i = 0; i < w * 1.7; i++) { const u = rng() * 2 - 1, h = (1 - u * u) * w * 0.3 * (1 - i / (w * 1.9)); const qx = px + u * w * 0.6, qy = 210 - h; if (rng() < 0.55) deadhead(near, qx, qy, 3 + rng() * 1.6, b1); else { const a = rng() * 3; limb(near, qx, qy, 1.3, qx + Math.cos(a) * 11, qy + Math.sin(a) * 4, 1.3, b1, 0.1); } }
  for (let i = 0; i < 4; i++) rib(near, 262 + i * 27, 212, 126 - i * 12, 0.8, b1, 10);
  for (const px of [214, 620]) { fill(near, px, 120, 30, 92, stone(n, 9, 6, 0.3)); for (const y of [116, 200]) ledge(near, px - 4, y, 38, 6, n); deadhead(near, px + 15, 106, 11, b1); for (const [dx, h] of [[2, 8], [7, 12], [22, 11], [27, 7]]) { near.rect(px + dx, 116 - h, 2, h, 0xe8dcb8); nearProps.push({ x: px + dx + 1, y: 116 - h, strip: candle, fps: 8 + dx % 3 }); } nearProps.push({ x: px + 15, y: 104, breathe: 0.3, glow: { radius: 44, color: c.fire[2], alpha: 0.42 } }); }
  nearProps.push({ x: 420, y: -4, strip: cage(66, 1.5, n), fps: 6 }, { x: 40, y: -4, strip: chain(104, n), fps: 6 }, { x: 560, y: -4, strip: chain(80, n), fps: 6 });
  mist(near, 178, 212, haze(0.4), 0, 0.24);

  const play = tile(), g = toneOf(mix(c.dark, c.haze, 0.3), c.light, 0.9);
  slabs(play, g, 0, haze(0.05));
  // Infiltração: a água empoça nas lajes gastas
  const seep = (i: number, y: number) => fbm(i / 60, y / 9 + 21, 3, 12) - 0.5;
  reflect(play, [near, mid], c, (i, y) => Math.min(0.4, Math.max(0, seep(i, y) * 8)), 2.2);
  const wet = pool(play, (i, y) => seep(i, y) * 11);
  const playProps: Prop[] = [];
  for (let i = 0; i < 34; i++) { const px = rng() * TILE, py = GROUND_Y + 4 + rng() * 48, r = 2 + (py - GROUND_Y) / 22; if (rng() < 0.4) deadhead(play, px, py, r, bone(0.12, 1)); else { const a = rng() * 3; limb(play, px, py, r * 0.45, px + Math.cos(a) * r * 4, py + Math.sin(a) * r, r * 0.45, bone(0.16, 1), 0.1); } }
  relics(play, toneOf(haze(0.16), c.light, 1), [50, 200, 350, 520, 640], rng);
  for (const px of [110, 318, 470, 600]) for (const [dx, h] of [[0, 6], [4, 10], [9, 5], [13, 8], [-5, 4]]) { play.rect(px + dx, GROUND_Y + 3 - h, 2, h, 0xe8dcb8); play.rect(px + dx + 1, GROUND_Y + 3 - h, 1, h, 0xa08c6c); playProps.push({ x: px + dx + 1, y: GROUND_Y + 3 - h, strip: candle, fps: 8 + Math.abs(dx % 4), glow: { radius: dx === 4 ? 36 : 10, color: c.fire[2], alpha: 0.36 } }); }
  playProps.push({ x: 330, y: 0, strip: shaft(20, 206, -0.12, c.light, 0.26), add: true, breathe: 0.35 });

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.66), c.light, 0.4);
  for (const px of [70, 450]) { fill(front, px, 0, 26, VIEW_H, stone(f, 13, 8, 0.3)); skullwall(front, px + 4, 40, 18, 180, 6, toneOf(0x2c2620, c.light, 0.3)); }
  const frontProps: Prop[] = [{ x: 280, y: -2, strip: chain(110, f), fps: 6 }, { x: 620, y: -2, strip: cage(70, 2.2, f), fps: 6 }];

  return {
    water: { mask: wet(), deep: mix(c.dark, 0x1c2420, 0.4), wave: 0.7, stretch: 2.2 },
    sky: sky(c, 0, rng),
    back: [layer(high, 0.02), layer(giant, 0.05, { props: giantProps }), layer(far, 0.14, { props: farProps }), layer(mid, 0.3, { props: midProps, fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9, { props: frontProps })],
    light: { x: 330, y: 2, radius: 12, color: c.light, strength: c.strength, rays: 0.3 }, orb: orb(c.orb, 8, c.light),
    fog: { color: mix(c.haze, c.window, 0.15), density: 0.4 }, particles: 'dust', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x201030, 0.35), light: c.light }, flyers: { crows: crowsOf(x, 0.05) },
  };
}

/** Altar do Primeiro Aceso: todas as torres do mundo caídas em direção a um sol apagado. */
export function altar(mood: number): Scene {
  const x = context('altar', mood, 109, 1), { c, rng, tone, haze } = x, hot = c.fire[2], CX = 250, ash = mix(c.haze, c.light, 0.3);

  const high = tile();
  clouds(high, 0, 120, 5, 3, 0.54, c.cloud[0], c.cloud[1], 31 + mood);
  const giant = tile(), giantProps: Prop[] = [], gt = tone(0.72, 0.62, true);
  mountains(giant, (i) => 192 - dune(i, 4, 8) * 34 - Math.max(0, 1 - Math.abs(i - CX) / 150) ** 1.5 * 30, tone(0.74, 0.5));
  // As torres se inclinam para o centro, como fiéis
  for (const [dx, w, h, k] of [[-190, 15, 96, 0.44], [-160, 12, 72, 0.36], [-134, 17, 104, 0.3], [-100, 11, 66, 0.22], [-74, 13, 82, 0.14], [84, 13, 84, -0.16], [112, 11, 62, -0.22], [142, 17, 102, -0.3], [176, 12, 76, -0.38], [206, 15, 94, -0.46], [300, 14, 70, -0.2], [360, 16, 90, 0.16], [410, 12, 64, 0.3]]) leaning(giant, CX + dx, 202, w, h, k, gt, rng);
  giantProps.push({ x: CX, y: 176, breathe: 0.25, glow: { radius: 96, color: hot, alpha: 0.5 }, sparks: { rate: 4, power: 70, colors: c.fire.slice(0, 4) } });
  mist(giant, 120, 200, c.sky[4], 0, 0.84);

  const far = tile();
  along(15, rng, (i, k) => bigSword(far, i, 206, 50 + rng() * 34, (rng() - 0.5) * 1.1, tone(0.5 + (k % 3) * 0.05, 0.7)));
  for (let i = 0; i < TILE; i++) for (let y = Math.round(198 - dune(i, 9, 10) * 22); y < 210; y++) far.set(i, y, mix(ash, c.haze, 0.5));
  mist(far, 140, 208, c.sky[3], 0, 0.72);

  const mid = tile(), m = tone(0.3, 0.95), midProps: Prop[] = [];
  kneeler(mid, 96, 208, 1.06, m, 1); kneeler(mid, 470, 208, 1.2, m, -1); angel(mid, 290, 208, 0.9, m); angel(mid, 640, 208, 1, m);
  for (const px of [180, 372, 566]) { bigSword(mid, px, 210, 96, (rng() - 0.5) * 0.9, m); }
  for (let i = 0; i < TILE; i++) { const y0 = 203 - dune(i, 15, 9) * 18; for (let y = Math.round(y0); y < 214; y++) mid.set(i, y, mix(ash, c.haze, 0.2 + (y - y0) / 40)); }
  for (const px of [230, 410, 700]) midProps.push(...fire(c, px, 202, 12, flame(12, c.fire, px), 44, 0.45));
  mist(mid, 156, 210, mix(c.haze, c.light, 0.2), 0, 0.5);

  const near = tile(), n = tone(0.12, 1), nearProps: Prop[] = [];
  bigSword(near, 60, 214, 168, 0.5, n); bigSword(near, 372, 214, 190, -0.4, n); bigSword(near, 590, 214, 150, 0.7, n);
  for (const [px, w, h] of [[150, 42, 74], [450, 56, 96], [668, 36, 60]]) basalt(near, px, 214, w, h, n, rng, hot);
  arch(near, 236, 214, 82, 112, 14, n, 0.6);
  for (let i = 0; i < 3; i++) spire(near, 500 + i * 15, 210, 13, 50 - i * 9, n);
  for (let i = 0; i < TILE; i++) { const y0 = 210 - dune(i, 24, 11) * 20; for (let y = Math.round(y0); y < 216; y++) near.set(i, y, mix(ash, c.dark, 0.16 + (y - y0) / 40 + (noise(i / 4, y / 2) - 0.5) * 0.16)); }
  nearProps.push(...fire(c, 346, 207, 18, flame(18, c.fire, 3), 58, 0.45), ...fire(c, 538, 206, 14, flame(14, c.fire, 6), 48, 0.4));
  mist(near, 176, 214, mix(c.haze, hot, 0.1), 0, 0.3);

  // Dunas de cinza, com brasa por baixo das cristas
  const play = tile(), lava = tile(), g = toneOf(mix(c.dark, c.haze, 0.72), c.light, 0.72);
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) for (let i = 0; i < TILE; i++) {
    const wave = Math.sin((i / TILE) * 62.83 * 4 + y * 0.9 + dune(i, 40 + y / 20, 20) * 9), d = dune(i + y, 44 + y / 20, 16), vein = Math.abs(fbm(i / 60, y / 14 + 20, 3, 12) - 0.5);
    let color = at(g, 0.5 + (d - 0.5) * 0.7 + wave * 0.07 + (hash(i, y) - 0.5) * 0.08 - y / 260);
    if (vein < 0.008 + y * 0.00016) { color = vein < 0.004 ? c.fire[1] : c.fire[2]; lava.set(i, GROUND_Y + y, color, 180); } else if (vein < 0.02) color = mix(color, c.fire[3], 0.5);
    play.set(i, GROUND_Y + y, color);
  }
  for (let i = 0; i < TILE; i++) { const h = Math.round(dune(i, 60, 26) * 4); for (let j = 1; j <= h; j++) play.set(i, GROUND_Y - j, at(g, 0.84)); }
  relics(play, toneOf(haze(0.14), c.light, 1), [26, 90, 150, 212, 330, 384, 440, 505, 570, 640, 700], rng);
  bonfire(play, 268, GROUND_Y + 3, toneOf(haze(0.16), c.light, 1), c);
  const playProps = fire(c, 268, GROUND_Y - 1, 20, flame(20, c.fire, 4), 72, 0.55);
  along(5, rng, (i) => playProps.push({ x: i, y: GROUND_Y + 14 + rng() * 34, sparks: { rate: 0.6, power: 34, colors: c.fire.slice(0, 4) }, breathe: 0.6, glow: { radius: 52, color: hot, alpha: 0.24, flat: 0.3 } }));

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.66), c.light, 0.45);
  bigSword(front, 40, 290, 170, -0.5, f); bigSword(front, 560, 290, 150, 0.7, f);

  return {
    sky: sky(c, 0, rng),
    back: [layer(high, 0.015, { drift: 2 }), layer(giant, 0.03, { props: giantProps }), layer(far, 0.12), layer(mid, 0.27, { props: midProps, fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps }), layer(lava, 1, { pulse: 0.9 })],
    front: [layer(front, 1.9)],
    light: { x: CX - 6, y: 62, radius: 30, color: mix(c.light, c.fire[1], 0.5), strength: c.strength, rays: 0.6 }, orb: orb(c.orb, 30, c.fire[1]),
    fog: { color: mix(c.haze, c.light, 0.25), density: 0.42 }, particles: mood === 0 || mood === 2 ? 'embers' : 'ash', embers: c.fire.slice(0, 3), tint: c.tint, heat: 0.5,
    grade: { shadow: mix(c.dark, 0x301808, 0.3), light: c.light }, flyers: { crows: crowsOf(x, 0.3) },
  };
}
