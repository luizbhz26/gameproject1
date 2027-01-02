// Cenários em camadas. Cada camada é uma textura que se repete na horizontal e anda em velocidade própria.
import type { Scenery } from '../data';
import {
  angel, arch, archtree, at, banner, basalt, cage, chain, citadel, clouds, crow, dragon, facade, fall, fbm, fill, flame, glint, grain, hanged, hash, kneeler,
  lancet, ledge, limb, mist, moss, mountains, noise, orb, rib, shaft, spire, stone, toneOf, tower, tree, viaduct, type Orb, type Prop, type Rng, type Strip, type Tone,
} from './pieces';
import { altar, crypt, frost, grove } from './depths';
import { Pix, bayer, mix, seeded, type Color } from './pix';

export { portraitScene, zoneBackdrop } from './backdrops';
export type { Prop, Strip } from './pieces';

export const VIEW_W = 480;
export const VIEW_H = 260;
export const GROUND_Y = 204;
export const TILE = 720;

export interface Layer {
  canvas: HTMLCanvasElement;
  /** Fração do movimento da câmera. 0 fica parada, 1 acompanha o chão, acima de 1 passa na frente. */
  depth: number;
  /** Deslocamento próprio, em pixels por segundo. */
  drift?: number;
  /** Objetos animados presos a esta camada, em coordenadas da textura. */
  props?: Prop[];
  /** Camada de luz: soma em vez de cobrir e pulsa neste ritmo. */
  pulse?: number;
  /** Névoa logo à frente desta camada. */
  fog?: 0 | 1;
}

/** Água no chão: onde há e como se comporta. */
export interface Water {
  /** Uma linha por pixel abaixo do chão; o vermelho diz quanto falta para a margem. */
  mask: HTMLCanvasElement;
  /** Cor do fundo. */
  deep: Color;
  /** 0 é gelo: espelha sem ondular. */
  wave: number;
  /** Quanto o reflexo encolhe na vertical. */
  stretch: number;
  /** Chove na água. */
  rain?: boolean;
}

export interface Scene {
  water?: Water;
  sky: HTMLCanvasElement;
  /** Do mais distante ao mais próximo, todas atrás dos personagens. */
  back: Layer[];
  front: Layer[];
  /** Astro: posição e cor do brilho. */
  light: { x: number; y: number; radius: number; color: Color; strength: number; rays: number };
  orb: HTMLCanvasElement;
  fog: { color: Color; density: number };
  particles: 'ash' | 'spores' | 'petals' | 'embers' | 'snow' | 'leaves' | 'dust';
  /** Cores das brasas no ar, quando seguem o fogo da cena. */
  embers?: Color[];
  /** Luz ambiente sobre os personagens. */
  tint: Color;
  /** Distorção de calor. */
  heat: number;
  /** Cores que puxam as sombras e as luzes no acabamento. */
  grade: { shadow: Color; light: Color };
  /** O que cruza o céu de tempos em tempos. */
  flyers: { crows: Strip; dragon?: Strip };
  /** Cor dos relâmpagos distantes, quando há. */
  storm?: Color;
}

// ---------- Paletas ----------

/** Cada zona tem quatro humores: o da primeira visita, eclipse, lua de sangue e o das cinzas. */
export interface Palette {
  dark: Color; haze: Color; light: Color; window: Color;
  sky: Color[];
  cloud: [Color, Color];
  orb: Orb;
  strength: number;
  tint: Color;
  cloth: Color;
  fire: Color[];
}

const FIRE = [0xfff6d0, 0xffd468, 0xff9a30, 0xd8501a, 0x7a2210];
const SOUL = [0xf2fcff, 0xa8e4ff, 0x4aa8f0, 0x2458b8, 0x182a68];

export const PALETTES: Record<Scenery, Palette[]> = {
  ramparts: [
    { dark: 0x17131c, haze: 0xa17f68, light: 0xffd49a, window: 0xffb85c, sky: [0x231e30, 0x46384a, 0x84604f, 0xcb9462, 0xf0c284, 0xb98d6c], cloud: [0x4c3c4a, 0xe8a870], orb: 'sun', strength: 1, tint: 0xf3dcc8, cloth: 0x7a1f22, fire: FIRE },
    { dark: 0x0e0c18, haze: 0x6e5a72, light: 0xffc890, window: 0xffa850, sky: [0x0a0914, 0x1c1628, 0x3c2c44, 0x6f4a58, 0xb8745a, 0x705060], cloud: [0x1e1828, 0x9c6460], orb: 'eclipse', strength: 0.7, tint: 0xe2d0d8, cloth: 0x5c2440, fire: FIRE },
    { dark: 0x0f080f, haze: 0x74303a, light: 0xff9070, window: 0xffc070, sky: [0x0c0610, 0x260b18, 0x561622, 0x8c2a2c, 0xc04e3c, 0x702a32], cloud: [0x240c18, 0xb04038], orb: 'moon', strength: 0.85, tint: 0xf6ccc4, cloth: 0x2c2c34, fire: FIRE },
    { dark: 0x12161e, haze: 0x8796a6, light: 0xeef6ff, window: 0xffcc80, sky: [0x263040, 0x465466, 0x72828f, 0xa3afb6, 0xccd2d0, 0x8c9aa4], cloud: [0x4e5c6c, 0xc8d2d8], orb: 'sun', strength: 0.55, tint: 0xe0e8f0, cloth: 0x2c4468, fire: FIRE },
  ],
  swamp: [
    { dark: 0x0a1018, haze: 0x5f8060, light: 0xecec94, window: 0xffcc60, sky: [0x101c28, 0x1c3a3c, 0x3c6450, 0x7c9c60, 0xc4c87c, 0x6c8864], cloud: [0x182c34, 0x7c9860], orb: 'moon', strength: 0.75, tint: 0xe0ead0, cloth: 0x4c4a2c, fire: [0xfcffd0, 0xd8f470, 0x90c840, 0x487828, 0x203c18] },
    { dark: 0x060e14, haze: 0x3f6a70, light: 0xa8f0e0, window: 0x80ffe0, sky: [0x060c14, 0x0e2028, 0x1f4248, 0x3f6e6c, 0x74a08c, 0x35585c], cloud: [0x0c1a20, 0x3f7070], orb: 'eclipse', strength: 0.65, tint: 0xcce8e6, cloth: 0x244848, fire: [0xf0fff8, 0x90ffe0, 0x38c8a8, 0x187068, 0x0c3434] },
    { dark: 0x120a0a, haze: 0x7a4634, light: 0xffb078, window: 0xffa048, sky: [0x140a0c, 0x30141a, 0x5e2a22, 0x96502e, 0xc88048, 0x6e3e30], cloud: [0x240e10, 0x8c4430], orb: 'moon', strength: 0.8, tint: 0xf2d6c4, cloth: 0x5a2418, fire: FIRE },
    { dark: 0x100e18, haze: 0x776f8e, light: 0xe4dcff, window: 0xd0a8ff, sky: [0x1a1826, 0x322e44, 0x5a546e, 0x8b849c, 0xb6aebc, 0x6e6880], cloud: [0x2a263a, 0x9088a4], orb: 'moon', strength: 0.6, tint: 0xe2dcf0, cloth: 0x443058, fire: [0xffffff, 0xe0c0ff, 0xa878f0, 0x5838a0, 0x281c50] },
  ],
  cathedral: [
    { dark: 0x0c0f1d, haze: 0x5f76a8, light: 0xd8e6ff, window: 0xffcc7c, sky: [0x090e20, 0x14204a, 0x2c437c, 0x5a78b0, 0x9ab2d4, 0x4c6498], cloud: [0x1c2a54, 0x7e98cc], orb: 'moon', strength: 0.62, tint: 0xdce6ff, cloth: 0x2c3c84, fire: FIRE },
    { dark: 0x0d0a1a, haze: 0x5c4a86, light: 0xffd8a8, window: 0xffb860, sky: [0x08060f, 0x180f2e, 0x382558, 0x68447e, 0xb0789c, 0x503c74], cloud: [0x180f2c, 0x805090], orb: 'eclipse', strength: 0.7, tint: 0xe8dcf6, cloth: 0x54246c, fire: FIRE },
    { dark: 0x10070e, haze: 0x743244, light: 0xffa490, window: 0xffd088, sky: [0x0a050c, 0x260a1a, 0x541426, 0x8c2834, 0xc8584c, 0x6a2434], cloud: [0x240a18, 0xa03840], orb: 'moon', strength: 0.9, tint: 0xf8d4d0, cloth: 0x6c1420, fire: FIRE },
    { dark: 0x1a1518, haze: 0xb0967c, light: 0xfff0cc, window: 0xffe0a0, sky: [0x3a4258, 0x6a6c7c, 0xa09088, 0xd4b48c, 0xf4dcac, 0xb09880], cloud: [0x6e6874, 0xf4d4a4], orb: 'sun', strength: 0.8, tint: 0xfff0dc, cloth: 0x8c6c2c, fire: FIRE },
  ],
  abyss: [
    { dark: 0x100a0e, haze: 0x9a3e1e, light: 0xffaa58, window: 0xffb050, sky: [0x0e080e, 0x2c0f18, 0x68201a, 0xb0441c, 0xec8434, 0xa03c1c], cloud: [0x1c0c12, 0xb0441e], orb: 'sign', strength: 1, tint: 0xffd8bc, cloth: 0x301418, fire: FIRE },
    { dark: 0x090a10, haze: 0x6a5a34, light: 0xffe08c, window: 0xffd860, sky: [0x060608, 0x16130f, 0x3a2e18, 0x745a24, 0xc49c40, 0x5c4a24], cloud: [0x0e0c0c, 0x7c6028], orb: 'eclipse', strength: 0.9, tint: 0xf6e6c4, cloth: 0x2c2410, fire: [0xffffe8, 0xfff09c, 0xe8b838, 0x94681c, 0x44300c] },
    { dark: 0x0e060c, haze: 0x861c34, light: 0xff7c78, window: 0xff7060, sky: [0x0a0408, 0x280614, 0x5e0c20, 0xa01e2c, 0xe44c40, 0x861c2c], cloud: [0x1c0610, 0x9c1c2c], orb: 'sign', strength: 1, tint: 0xffccc8, cloth: 0x1c1018, fire: [0xffe8d0, 0xffa080, 0xf0403c, 0x9c1428, 0x480a18] },
    { dark: 0x070a14, haze: 0x2a5690, light: 0x9cd8ff, window: 0x90e0ff, sky: [0x05070e, 0x0a1428, 0x142e58, 0x285c98, 0x60a8d8, 0x244c80], cloud: [0x081020, 0x2c5c98], orb: 'sign', strength: 0.95, tint: 0xccE0ff, cloth: 0x141c38, fire: SOUL },
  ],
  frost: [
    { dark: 0x131c2c, haze: 0x8fb0c8, light: 0xf2fbff, window: 0xffc880, sky: [0x0c1428, 0x1c3454, 0x3f6c8c, 0x80b0c4, 0xc8e4e8, 0x94b8c8], cloud: [0x24405e, 0xa8d0dc], orb: 'moon', strength: 0.6, tint: 0xdcecfa, cloth: 0x3c5c84, fire: SOUL },
    { dark: 0x100f22, haze: 0x6e6ca0, light: 0xe0dcff, window: 0xffb870, sky: [0x08081a, 0x18183c, 0x38386c, 0x6c68a4, 0xb0a8d0, 0x706ca0], cloud: [0x18183a, 0x7c78b4], orb: 'eclipse', strength: 0.6, tint: 0xdedcf6, cloth: 0x4c3c7c, fire: SOUL },
    { dark: 0x1a0f18, haze: 0xa8707c, light: 0xffdcd4, window: 0xffe0a0, sky: [0x180c1c, 0x3c1c34, 0x743c50, 0xb87074, 0xecb4a0, 0xa4707c], cloud: [0x341c34, 0xd08c88], orb: 'moon', strength: 0.75, tint: 0xf8dcdc, cloth: 0x702c40, fire: FIRE },
    { dark: 0x1c242c, haze: 0xb4c0c4, light: 0xffffff, window: 0xffd8a0, sky: [0x5c6c7c, 0x8898a4, 0xacb8bc, 0xccd4d4, 0xe8ecea, 0xbcc6c8], cloud: [0x8c9ca8, 0xe8f0f0], orb: 'sun', strength: 0.5, tint: 0xeef4f8, cloth: 0x506878, fire: FIRE },
  ],
  grove: [
    { dark: 0x0a1018, haze: 0x3c6c74, light: 0xc4f0e8, window: 0xff6a5c, sky: [0x060c18, 0x0e2430, 0x1e4854, 0x3c7c80, 0x80b8a8, 0x386068], cloud: [0x0e2430, 0x508c8c], orb: 'moon', strength: 0.75, tint: 0xd4ecec, cloth: 0xa82838, fire: SOUL },
    { dark: 0x0e0a1a, haze: 0x5a4c84, light: 0xe4ccff, window: 0xffb0f0, sky: [0x080614, 0x1a1234, 0x3a2a60, 0x64508c, 0xa084b0, 0x4c3c70], cloud: [0x1a1234, 0x74609c], orb: 'eclipse', strength: 0.7, tint: 0xe4dcf6, cloth: 0x8c34a0, fire: [0xffffff, 0xf0c8ff, 0xc078f0, 0x6838a0, 0x301c50] },
    { dark: 0x140a0c, haze: 0x843c34, light: 0xffc090, window: 0xffe080, sky: [0x100608, 0x301014, 0x682420, 0xa8482c, 0xe48848, 0x783828], cloud: [0x2c1014, 0xb04c34], orb: 'moon', strength: 0.85, tint: 0xfadcc8, cloth: 0xc87820, fire: FIRE },
    { dark: 0x12161a, haze: 0x7c8c84, light: 0xf0f8e8, window: 0xffe8a0, sky: [0x283438, 0x485a58, 0x728880, 0xa4b4a0, 0xd0d8b8, 0x84948c], cloud: [0x445450, 0xc0ccb0], orb: 'sun', strength: 0.5, tint: 0xe8f0e4, cloth: 0xc8c0a0, fire: FIRE },
  ],
  crypt: [
    { dark: 0x120e1c, haze: 0x6c5a54, light: 0xffdc98, window: 0xffb84c, sky: [0x08060e, 0x15101c, 0x2b2230, 0x503e3c, 0x7c6044, 0x3c303c], cloud: [0x15101c, 0x54424a], orb: 'sun', strength: 0.7, tint: 0xf6e6cc, cloth: 0x5c1c24, fire: FIRE },
    { dark: 0x0a100e, haze: 0x40685c, light: 0xb8ffdc, window: 0x80ffc0, sky: [0x040807, 0x0a1613, 0x162e28, 0x2a5044, 0x447868, 0x204038], cloud: [0x0a1613, 0x2c5448], orb: 'sun', strength: 0.6, tint: 0xd6f0e4, cloth: 0x244c44, fire: [0xf4fff4, 0xa0ffcc, 0x3cd090, 0x187850, 0x0c3c2c] },
    { dark: 0x140a0e, haze: 0x74343c, light: 0xffb49c, window: 0xff9060, sky: [0x0a0406, 0x1e0a10, 0x401820, 0x6c2c30, 0x984c44, 0x502028], cloud: [0x1c0a10, 0x702c34], orb: 'sun', strength: 0.7, tint: 0xf8d8d0, cloth: 0x2c2430, fire: FIRE },
    { dark: 0x0e0e18, haze: 0x5c6088, light: 0xd8deff, window: 0xa8c0ff, sky: [0x06060c, 0x10101e, 0x242640, 0x40446c, 0x646a98, 0x343858], cloud: [0x10101e, 0x444870], orb: 'moon', strength: 0.6, tint: 0xdcE0f8, cloth: 0x3c3c70, fire: SOUL },
  ],
  altar: [
    { dark: 0x1c1816, haze: 0xb49c7c, light: 0xfff2cc, window: 0xffb040, sky: [0x1e1a2e, 0x443a4c, 0x84685c, 0xc8a074, 0xf8dca0, 0xb89c78], cloud: [0x463c4c, 0xe8c48c], orb: 'eclipse', strength: 1, tint: 0xfff0d8, cloth: 0x4c2018, fire: FIRE },
    { dark: 0x0c0c14, haze: 0x646880, light: 0xf0f0ff, window: 0xffd890, sky: [0x08080e, 0x181a26, 0x343848, 0x5c6274, 0x989cac, 0x50566a], cloud: [0x181a26, 0x747a90], orb: 'eclipse', strength: 0.9, tint: 0xe6e8f4, cloth: 0x282c48, fire: FIRE },
    { dark: 0x180a08, haze: 0xa04c30, light: 0xffd090, window: 0xffe080, sky: [0x160606, 0x3c100c, 0x7c2814, 0xc0501c, 0xf89c40, 0x983c1c], cloud: [0x340e0c, 0xd05c24], orb: 'sign', strength: 1, tint: 0xffe0c4, cloth: 0x280c0c, fire: FIRE },
    { dark: 0x0c1420, haze: 0x6090b0, light: 0xe0f8ff, window: 0xa0f0ff, sky: [0x0a1220, 0x1c3048, 0x3c6080, 0x74a0b8, 0xc0e0e4, 0x6890a8], cloud: [0x1c3048, 0x90bccc], orb: 'eclipse', strength: 0.9, tint: 0xe0f0fa, cloth: 0x1c3450, fire: SOUL },
  ],
};
/** Os três humores seguintes se alternam depois da primeira volta. */
export const moodOf = (cycle: number) => (cycle <= 1 ? 0 : 1 + ((cycle - 2) % 3));

// ---------- Ajudas ----------

export const layer = (p: Pix, depth: number, opt: Partial<Layer> = {}): Layer => ({ canvas: p.flush(), depth, ...opt });
export const tile = () => new Pix(TILE, VIEW_H, true);
/** Repete `draw` ao longo da textura com espaçamento irregular. */
export function along(count: number, rng: Rng, draw: (x: number, i: number) => void) {
  for (let i = 0; i < count; i++) draw((i + rng() * 0.55) * (TILE / count), i);
}

export interface Ctx { c: Palette; rng: Rng; tone: (k: number, contrast?: number, lit?: boolean) => Tone; haze: (k: number) => Color; side: number }

export function context(id: Scenery, mood: number, seed: number, side: number): Ctx {
  const c = PALETTES[id][mood], haze = (k: number) => mix(c.dark, c.haze, k);
  return { c, haze, side, rng: seeded(seed + mood * 101), tone: (k, contrast = 1 - k * 0.72, lit = false) => toneOf(haze(k), c.light, contrast, side, lit ? c.window : null) };
}

export function sky(c: Palette, stars: number, rng: Rng): HTMLCanvasElement {
  const p = new Pix(VIEW_W + 40, VIEW_H);
  p.gradient(0, 214, c.sky, 12);
  p.rect(0, 214, p.w, 46, c.sky[c.sky.length - 1]);
  for (let i = 0; i < stars; i++) p.set(rng() * p.w, rng() ** 1.5 * 130, mix(c.sky[1], 0xffffff, rng() < 0.16 ? 0.95 : 0.2 + rng() * 0.35));
  return p.flush();
}

export const fire = (c: Palette, x: number, y: number, size: number, strip: Strip, radius = size * 3.4, alpha = 0.55): Prop[] => [
  { x, y, strip, fps: 11, glow: { radius, color: c.fire[2], alpha }, sparks: { rate: size / 9, power: size * 1.6, colors: c.fire.slice(0, 4) } },
];

/** Restos do mundo antigo na linha do chão: lápides, espadas, elmos e escudos. */
export function relics(p: Pix, tone: Tone, spots: number[], rng: Rng) {
  for (const x of spots) {
    const y = GROUND_Y + 2, roll = rng();
    if (roll < 0.4) {
      const lean = (rng() - 0.5) * 10, h = 18 + rng() * 10;
      p.line(x, y, x + lean, y - h, at(tone, 0.72), 2);
      p.line(x + 1, y, x + 1 + lean, y - h, at(tone, 0.3));
      p.line(x + lean * 0.7 - 5, y - h * 0.72, x + lean * 0.7 + 5, y - h * 0.72 + lean * 0.2, at(tone, 0.6), 2);
      p.disc(x + lean, y - h, 1.6, at(tone, 0.8));
    } else if (roll < 0.8) {
      const w = 11 + rng() * 6, h = 12 + rng() * 10, sh = stone(tone, 7, 6, 0.3);
      p.poly([x, y, x + w, y, x + w + 1, y - h, x + w * 0.5, y - h - w * 0.5, x + 1, y - h], sh);
      p.rect(x + w / 2, y - h - 1, 1, 8, at(tone, 0.08)); p.rect(x + w / 2 - 2, y - h + 1, 5, 1, at(tone, 0.08));
      for (let i = 0; i < w; i += 2) p.set(x + i, y - 1 - rng() * 3, at(tone, 0.2));
    } else for (let i = 0; i < 6; i++) { const r = 2 + rng() * 4; limb(p, x + i * 5, y - r * 0.4, r, x + i * 5 + 2, y - r * 0.4, r * 0.8, tone, 0.2); }
  }
}

/** Fogueira com a espada em espiral. */
export function bonfire(p: Pix, x: number, y: number, tone: Tone, c: Palette) {
  for (let i = -17; i <= 17; i++) { const h = Math.sqrt(1 - (i / 18) ** 2) * 6 + hash(i, 4) * 2; for (let j = 0; j < h; j++) p.set(x + i, y - j, hash(i, j) < 0.12 ? c.fire[3] : at(tone, 0.2 + j / h * 0.5 + (hash(i, j + 9) - 0.5) * 0.2)); }
  for (const [a, b, r] of [[-13, 3, 0.4], [9, 4, -0.5], [-4, 5, 0.1], [13, 2, 0.2]]) { p.line(x + a, y - b, x + a + 6, y - b - r * 5, 0xc8bca0); p.set(x + a, y - b - 1, 0xe8dcc0); }
  p.disc(x - 9, y - 7, 2.4, 0xb8ac90); p.set(x - 10, y - 7, 0x201818); p.set(x - 8, y - 7, 0x201818);
  for (let j = 0; j < 38; j++) { const tw = Math.sin(j * 0.55) * 1.5; p.rect(x + tw - 1, y - 5 - j, 3, 1, mix(at(tone, 0.12), c.fire[3], Math.max(0, 0.7 - j / 24))); p.set(x + tw + (Math.cos(j * 0.55) > 0 ? 1 : -1), y - 5 - j, j < 18 ? c.fire[2] : at(tone, 0.95)); }
  p.rect(x - 6, y - 45, 13, 2, at(tone, 0.6)); p.rect(x - 6, y - 45, 13, 1, at(tone, 0.95));
  p.rect(x - 0, y - 53, 2, 8, at(tone, 0.35)); p.disc(x + 0.5, y - 54, 2, at(tone, 0.85));
}

/** Espelha as camadas de trás onde `mask` pede: poças, água e mármore polido. */
export function reflect(p: Pix, sources: Pix[], c: Palette, mask: (x: number, y: number) => number, stretch = 1.7) {
  const read = (x: number, y: number): Color => {
    for (const s of sources) { const v = s.data[y * TILE + x]; if (v >>> 24 > 200) return ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255); }
    const t = Math.max(0, Math.min(0.999, y / 214)) * (c.sky.length - 1), i = Math.floor(t);
    return mix(c.sky[i], c.sky[i + 1], t - i);
  };
  for (let y = GROUND_Y; y < VIEW_H; y++) for (let x = 0; x < TILE; x++) {
    const m = mask(x, y);
    if (m <= 0) continue;
    const ripple = Math.round(Math.sin(y * 1.9 + x * 0.05) * 1.4), sy = Math.max(0, Math.round(GROUND_Y - 3 - (y - GROUND_Y) * stretch));
    const i = y * TILE + x, g = p.data[i], under = ((g & 255) << 16) | (g & 0xff00) | ((g >> 16) & 255);
    p.set(x, y, mix(under, read((x + ripple + TILE) % TILE, sy), m));
  }
}

/** Guarda onde o chão é água. `done` tira o que foi desenhado por cima depois: lápides e fogueiras não ondulam. */
export function pool(p: Pix, mask: (x: number, y: number) => number) {
  const before = p.data.slice();
  return (): HTMLCanvasElement => {
    const out = new Pix(TILE, VIEW_H - GROUND_Y);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < TILE; x++) {
      const i = (y + GROUND_Y) * TILE + x, m = p.data[i] === before[i] ? Math.max(0, Math.min(1, mask(x, y + GROUND_Y))) : 0;
      out.set(x, y, Math.round(m * 255) << 16);
    }
    return out.flush();
  };
}

const ROWS = [0, 3, 8, 15, 25, 38, 56], WIDTHS = [24, 30, 36, 45, 60, 72];
/** Lajes que crescem em direção à câmera, cada uma com seu tom, borda e rachaduras. */
export function slabs(p: Pix, tone: Tone, polish: number, grime: Color, checker = false) {
  let row = 0;
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) {
    while (y >= ROWS[row + 1]) row++;
    const w = WIDTHS[row], jy = y - ROWS[row], h = ROWS[row + 1] - ROWS[row];
    for (let x = 0; x < TILE; x++) {
      const sx = x + (row & 1) * (w >> 1);
      let col = Math.floor(sx / w), jx = sx - col * w;
      const cols = TILE / w, jit = checker ? 0 : Math.floor(hash(col % cols, row + 60) * w * 0.3);
      if (jx < jit) { col--; jx += w - (checker ? 0 : Math.floor(hash((col + cols) % cols, row + 60) * w * 0.3)); } else jx -= jit;
      const id = ((col % cols) + cols) % cols, tint = hash(id, row + 9);
      let v = 0.4 + (tint - 0.5) * 0.22 + (noise(x / 5, y / 2.4 + 70, 144) - 0.5) * 0.16 - (y / 56) * 0.1;
      if (checker && (col + row) & 1) v += 0.17;
      if (jy === 0 || jx < 1 + (row > 3 ? 1 : 0)) v = 0.1;
      else if (jy === 1) v += 0.17; else if (jx <= 2 + (row > 3 ? 1 : 0)) v += 0.08; else if (jy === h - 1) v -= 0.08;
      const crack = Math.abs(fbm(x / 24, y / 9 + 31, 3, 30) - 0.5);
      if (crack < 0.007 + row * 0.0012 && tint > 0.35) v = 0.12;
      if (hash(x, y + 500) < 0.025) v += hash(y, x) < 0.5 ? 0.14 : -0.14;
      let color = at(tone, v);
      const dirt = fbm(x / 40, y / 11 + 12, 4, 18);
      if (dirt > 0.56 && !polish) color = mix(color, grime, Math.min(0.6, Math.floor((dirt - 0.56) * 30 + bayer(x, y)) * 0.17));
      p.set(x, GROUND_Y + y, color);
    }
  }
  for (let x = 0; x < TILE; x++) if (hash(x >> 2, 3) < 0.86) p.set(x, GROUND_Y - 1, at(tone, 0.7));
}

export const crowsOf = (c: Ctx, k = 0.3) => crow(c.haze(k));

// ---------- Cenas ----------

/** Muralhas ao entardecer: a cidadela colossal contra o sol, arquiárvores e o rei ajoelhado. */
function ramparts(mood: number): Scene {
  const x = context('ramparts', mood, 11, 1), { c, rng, tone, haze } = x;

  const high = tile();
  clouds(high, 2, 118, 6, 3.4, 0.5, c.cloud[0], c.cloud[1], 3 + mood);
  const giant = tile();
  archtree(giant, 66, 214, 17, tone(0.88), rng, 34);
  archtree(giant, 470, 214, 12, tone(0.93), rng, 58);
  archtree(giant, 610, 214, 20, tone(0.86), rng, 26);
  mountains(giant, (i) => 172 - fbm(i / 60, 4, 4, 12) * 44 - Math.max(0, 1 - Math.abs(i - 262) / 130) * 14, tone(0.86));
  citadel(giant, 262, 178, 0.98, tone(0.76, 0.52, true), rng);
  mist(giant, 104, 184, c.sky[4], 0, 0.92);
  const low = tile();
  clouds(low, 112, 186, 8, 4.4, 0.42, mix(c.sky[3], c.haze, 0.5), c.sky[4], 21 + mood, false, 215);

  const far = tile();
  mountains(far, (i) => 186 - fbm(i / 45, 9, 4, 16) * 26, tone(0.66));
  viaduct(far, 330, 200, 9, 30, 50, tone(0.62), 5);
  for (const [px, w, h, k] of [[20, 13, 62, 'spire'], [40, 9, 48, 'spire'], [58, 16, 76, 'ruin'], [150, 10, 44, 'spire'], [176, 14, 58, 'keep'], [298, 14, 78, 'spire'], [316, 9, 54, 'spire'], [604, 15, 70, 'spire'], [626, 11, 88, 'spire'], [646, 17, 52, 'keep']] as const) tower(far, px, 200, w, h, tone(0.62, undefined, true), rng, k, 0.5);
  mist(far, 128, 200, c.sky[3], 0, 0.75);

  const mid = tile();
  mountains(mid, (i) => 200 - fbm(i / 36, 2, 4, 20) * 16, tone(0.42));
  kneeler(mid, 118, 203, 1.32, tone(0.4), 1);
  viaduct(mid, 400, 206, 4, 46, 62, tone(0.4), 2);
  tower(mid, 356, 206, 27, 104, tone(0.4, undefined, true), rng, 'ruin');
  tower(mid, 596, 206, 22, 88, tone(0.4, undefined, true), rng, 'spire');
  tower(mid, 634, 206, 30, 66, tone(0.38, undefined, true), rng, 'keep');
  mist(mid, 134, 206, mix(c.haze, c.sky[3], 0.4), 0, 0.6);

  // Adarve: parapeito baixo atrás do combate, com poucos pilares altos
  const near = tile(), n = tone(0.17, 0.95, true), nearProps: Prop[] = [];
  for (let i = 0; i < TILE; i += 30) {
    fill(near, i, 178, 18, 14, stone(n, 9, 5, 0.14)); ledge(near, i - 1, 176, 20, 3, n);
    near.rect(i + 8, 183, 2, 7, at(n, 0.02));
  }
  fill(near, 0, 190, TILE, 20, stone(n, 12, 6, 0)); ledge(near, 0, 189, TILE, 2, n);
  const cloth = toneOf(c.cloth, c.light, 0.9), flag = banner(20, 62, cloth, mix(c.light, 0xb08030, 0.5), 2), flag2 = banner(15, 46, cloth, mix(c.light, 0xb08030, 0.5), 5);
  const torch = flame(12, c.fire, 1);
  for (const [px, h] of [[64, 150], [470, 168]]) {
    fill(near, px, 206 - h, 24, h, stone(n, 9, 6, 0.34));
    for (const o of [3, 19]) fill(near, px + o, 206 - h, 2, h, stone(n, 3, 9, 0, o > 9 ? 0.24 : -0.2));
    ledge(near, px - 4, 188, 32, 5, n); ledge(near, px - 3, 206 - h, 30, 5, n); ledge(near, px - 3, 150, 30, 2, n);
    spire(near, px + 2, 206 - h, 20, 40, n);
    near.rect(px + 2, 206 - h + 17, 20, 2, at(n, 0.05));
    nearProps.push({ x: px + 12, y: 206 - h + 18, strip: flag, fps: 7 });
  }
  arch(near, 300, 208, 96, 128, 17, n, 0.52);
  tower(near, 588, 208, 44, 112, n, rng, 'ruin');
  nearProps.push({ x: 610, y: 126, strip: flag2, fps: 7 });
  for (const px of [150, 262, 432, 552, 676]) {
    // Braseiros sobre o parapeito
    near.rect(px - 1, 164, 3, 13, at(n, 0.2)); near.poly([px - 7, 160, px + 7, 160, px + 4, 166, px - 4, 166], at(n, 0.3)); near.rect(px - 7, 160, 15, 1, c.fire[3]);
    nearProps.push(...fire(c, px, 161, 12, torch));
  }
  mist(near, 150, 208, haze(0.5), 0, 0.3);

  const play = tile(), g = toneOf(mix(c.dark, c.haze, 0.2), c.light, 0.95);
  slabs(play, g, 0, mix(c.haze, 0x908478, 0.4));
  const puddle = (i: number, y: number) => fbm(i / 48, y / 7 + 44, 3, 15) - 0.535;
  reflect(play, [near, mid], c, (i, y) => Math.min(0.4, Math.max(0, puddle(i, y) * 9)));
  const wet = pool(play, (i, y) => puddle(i, y) * 11);
  relics(play, toneOf(haze(0.12), c.light, 1), [18, 104, 156, 240, 296, 402, 444, 520, 574, 688], rng);
  bonfire(play, 344, GROUND_Y + 3, toneOf(haze(0.2), c.light, 1), c);
  const playProps: Prop[] = [...fire(c, 344, GROUND_Y - 1, 17, flame(17, c.fire, 4), 70, 0.6), { x: 344, y: GROUND_Y + 8, glow: { radius: 90, color: c.fire[2], alpha: 0.4, flat: 0.26 } }];

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.72), c.light, 0.4);
  for (const px of [90, 460]) { fill(front, px, 0, 30, VIEW_H, stone(f, 13, 9, 0.4)); for (const y of [22, 214]) { front.rect(px - 5, y, 40, 8, at(f, 0.4)); front.rect(px - 5, y, 40, 1, at(f, 0.9)); } }
  const frontProps: Prop[] = [{ x: 300, y: -2, strip: chain(84, f), fps: 6 }, { x: 640, y: -2, strip: cage(40, 1.8, f), fps: 6 }];

  return {
    water: { mask: wet(), deep: mix(c.dark, 0x2c3440, 0.4), wave: 0.8, stretch: 2.6 },
    sky: sky(c, mood === 1 || mood === 2 ? 70 : 0, rng),
    back: [layer(high, 0.015, { drift: 1.6 }), layer(giant, 0.03), layer(low, 0.05, { drift: 2.6 }), layer(far, 0.11), layer(mid, 0.25, { fog: 0 }), layer(near, 0.52, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9, { props: frontProps })],
    light: { x: 330, y: 84, radius: 23, color: c.light, strength: c.strength, rays: 0.4 }, orb: orb(c.orb, 23, mood === 2 ? 0xe04a38 : c.light),
    fog: { color: mix(c.haze, c.sky[4], 0.35), density: 0.5 }, particles: 'ash', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x201c40, 0.4), light: c.light }, flyers: { crows: crowsOf(x), dragon: dragon(haze(0.44), haze(0.74)) },
    storm: mood === 2 ? 0xff8070 : undefined,
  };
}

/** Brejo: a árvore-mãe ao fundo, capela afundada, enforcados e água parada. */
function swamp(mood: number): Scene {
  const x = context('swamp', mood, 23, -1), { c, rng, tone, haze } = x;

  const high = tile();
  clouds(high, 0, 112, 5, 3, 0.52, c.cloud[0], c.cloud[1], 9 + mood, false);
  const giant = tile();
  tree(giant, 330, 200, 270, 44, tone(0.7, 0.6), rng, { roots: 2.4, spread: 2.1 });
  tree(giant, 640, 200, 190, 26, tone(0.8, 0.5), rng, { roots: 2, spread: 2.2 });
  mountains(giant, (i) => 192 - fbm(i / 40, 6, 3, 18) * 14, tone(0.84, 0.3));
  mist(giant, 96, 190, c.sky[4], 0, 0.86);

  const far = tile();
  along(7, rng, (i) => { const w = 5 + rng() * 6; tree(far, i, 198, 130 + rng() * 50, w, tone(0.62, 0.5), rng, { spread: 1, gen: 1 }); });
  for (const px of [96, 420, 560]) { tower(far, px, 200, 13, 62, tone(0.6, 0.5, true), rng, 'ruin'); arch(far, px + 13, 200, 34, 40, 6, tone(0.6, 0.5), px === 420 ? 0.4 : 0); }
  mountains(far, (i) => 196 - fbm(i / 36, 14, 3, 20) * 10, tone(0.58, 0.4));
  mist(far, 118, 198, c.sky[3], 0, 0.72);

  // Capela afundada, com uma vela ainda acesa
  const mid = tile(), m = tone(0.36, 0.8, true), midProps: Prop[] = [];
  tower(mid, 226, 208, 30, 112, m, rng, 'spire', 1);
  fill(mid, 256, 150, 70, 58, stone(m, 9, 5, 0.1));
  for (let i = 0; i < 72; i++) { const hole = i > 40 && i < 58, t = Math.round(150 - 22 * (1 - Math.abs(i - 34) / 40) + (hole ? 12 + hash(i, 2) * 5 : 0)); for (let y = t; y < 152; y++) mid.set(255 + i, y, at(m, (y - t) % 4 === 0 ? 0.2 : 0.42 + (hash(i >> 2, y >> 2) - 0.5) * 0.24)); }
  for (const i of [266, 284, 302]) lancet(mid, i, 170, 6, 20, m, i !== 284);
  midProps.push({ x: 287, y: 178, glow: { radius: 60, color: c.window, alpha: 0.3 } }, { x: 241, y: 128, glow: { radius: 34, color: c.window, alpha: 0.34 } });
  for (const [px, w, h] of [[66, 17, 190], [440, 13, 170], [650, 17, 190]]) tree(mid, px, 205, h, w, tone(0.33, 0.8), rng, { moss: haze(0.42), roots: 1.3, gen: 1 });
  mountains(mid, (i) => 203 - fbm(i / 30, 3, 3, 24) * 9, tone(0.33, 0.6));
  const doom = tone(0.24, 0.9);
  for (const [px, y, r, k] of [[112, 64, 26, 1.1], [146, 74, 18, 1], [440, 70, 24, 1], [566, 60, 32, 1.2], [604, 78, 16, 1], [690, 66, 22, 1.1]]) midProps.push({ x: px, y: -4, strip: hanged(y + r, k, doom), fps: 5 + rng() * 2 });
  mist(mid, 134, 205, mix(c.haze, c.sky[3], 0.5), 0, 0.6);

  const near = tile(), n = tone(0.13, 1), nearProps: Prop[] = [], mossTone = toneOf(haze(0.2), c.haze, 0.8, -1);
  tree(near, 26, 212, 330, 34, n, rng, { roots: 1.5, spread: 1.7, moss: haze(0.17), gen: 1 });
  tree(near, 560, 212, 340, 42, n, rng, { roots: 1.6, spread: 1.7, moss: haze(0.17), gen: 1, lean: 0.06 });
  // Raiz arqueada por onde se passa
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI, b = (i + 1) / 26 * Math.PI, r = 6.5 + Math.sin(i * 1.7) * 1.2; limb(near, 300 - Math.cos(a) * 84, 210 - Math.sin(a) ** 0.8 * 124, r, 300 - Math.cos(b) * 84, 210 - Math.sin(b) ** 0.8 * 124, r, n, 0.2, 0, true); }
  for (const [px, y, w, h] of [[246, 124, 13, 38], [270, 96, 17, 46], [330, 94, 15, 52], [356, 128, 12, 34], [96, 40, 20, 60], [150, 22, 16, 56], [440, 18, 18, 64], [484, 40, 14, 48], [622, 30, 22, 62], [680, 16, 16, 58]]) nearProps.push({ x: px, y, strip: moss(w, h, mossTone, px), fps: 5 });
  nearProps.push({ x: 408, y: -4, strip: cage(78, 1.35, n), fps: 6 }, { x: 190, y: -4, strip: cage(54, 1.15, n), fps: 5 });
  mist(near, 160, 210, haze(0.55), 0, 0.42);

  // Água rasa entre ilhas de lama
  const play = tile(), g = toneOf(mix(c.dark, c.haze, 0.2), c.light, 0.9, -1), land = (i: number, y: number) => fbm(i / 60, (y - GROUND_Y) / 13 + 8, 4, 12) - 0.6 + Math.max(0, 7 - (y - GROUND_Y)) * 0.05;
  for (let y = GROUND_Y - 1; y < VIEW_H; y++) for (let i = 0; i < TILE; i++) play.set(i, y, at(g, 0.36 + (fbm(i / 6, y / 2.4, 3, 120) - 0.5) * 0.7 - (y - GROUND_Y) / 56 * 0.12));
  reflect(play, [near, mid], c, (i, y) => { const d = land(i, y); return d > 0 ? 0 : d > -0.012 ? 0.85 : 0.52; }, 2.6);
  for (let y = GROUND_Y + 1; y < VIEW_H; y++) for (let i = 0; i < TILE; i++) { const d = land(i, y); if (d > 0 && land(i, y + 1) <= 0) play.set(i, y, at(g, 0.04)); else if (d > 0 && land(i, y - 1) <= 0) play.set(i, y, at(g, 0.78)); }
  const wet = pool(play, (i, y) => 0.1 - land(i, y) * 12);
  relics(play, toneOf(haze(0.14), c.light, 0.9, -1), [30, 128, 214, 262, 390, 470, 566, 640], rng);
  const reed = [haze(0.1), haze(0.22), haze(0.36)];
  along(64, rng, (i) => { for (let j = 0; j < 5; j++) { const h = 5 + rng() * 12; play.line(i + j * 2, GROUND_Y + 2, i + j * 2 + (rng() - 0.5) * 8, GROUND_Y + 1 - h, reed[Math.floor(rng() * 3)]); } });
  const playProps: Prop[] = [], gl = glint(17, c.light), gl2 = glint(9, c.light);
  along(26, rng, (i, k) => { const y = GROUND_Y + 8 + rng() * 44; if (land(Math.round(i), Math.round(y)) < -0.02) playProps.push({ x: i, y, strip: k % 2 ? gl : gl2, fps: 3 + rng() * 3, add: true, alpha: 0.5 }); });
  // Fogos-fátuos em lanternas esquecidas
  const wisp = flame(7, c.fire, 2);
  for (const px of [84, 344, 600]) { play.line(px, GROUND_Y + 3, px + 1, GROUND_Y - 30, at(g, 0.12), 2); play.line(px, GROUND_Y - 30, px + 9, GROUND_Y - 32, at(g, 0.12)); play.rect(px + 6, GROUND_Y - 30, 7, 1, at(g, 0.1)); play.rect(px + 6, GROUND_Y - 21, 7, 2, at(g, 0.1)); for (const o of [6, 12]) play.rect(px + o, GROUND_Y - 30, 1, 10, at(g, 0.1)); playProps.push({ x: px + 9, y: GROUND_Y - 22, strip: wisp, fps: 8, glow: { radius: 38, color: c.fire[1], alpha: 0.5 } }, { x: px + 9, y: GROUND_Y + 8, glow: { radius: 46, color: c.fire[1], alpha: 0.26, flat: 0.25 } }); }

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.7), c.light, 0.35, -1);
  tree(front, 130, 272, 460, 32, f, rng, { moss: at(f, 0.3), gen: 1 });
  along(9, rng, (i) => { for (let j = 0; j < 10; j++) front.line(i + j * 3, VIEW_H, i + j * 3 + (rng() - 0.5) * 24, VIEW_H - 14 - rng() * 28, at(f, 0.3), 2); });
  const frontProps: Prop[] = [{ x: 480, y: -4, strip: hanged(36, 2.6, f), fps: 5 }, { x: 330, y: -2, strip: moss(34, 70, f, 3), fps: 5 }];

  return {
    water: { mask: wet(), deep: mix(c.dark, c.haze, 0.3), wave: 1, stretch: 3.3, rain: true },
    sky: sky(c, mood === 1 ? 60 : 0, rng),
    back: [layer(high, 0.015, { drift: 1.4 }), layer(giant, 0.03), layer(far, 0.12), layer(mid, 0.28, { props: midProps, fog: 0 }), layer(near, 0.56, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9, { props: frontProps })],
    light: { x: 150, y: 66, radius: 17, color: c.light, strength: c.strength, rays: 0.55 }, orb: orb(c.orb, 17, mood === 2 ? 0xe8603c : c.light),
    fog: { color: mix(c.haze, c.light, 0.18), density: 0.72 }, particles: 'spores', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x102830, 0.5), light: c.light }, flyers: { crows: crowsOf(x, 0.4) },
    storm: mood === 2 || mood === 1 ? c.light : undefined,
  };
}

/** Catedral do Véu: a grande rosácea acesa sob a lua, vista de dentro da colunata. */
function cathedralScene(mood: number): Scene {
  const x = context('cathedral', mood, 37, -1), { c, rng, tone, haze } = x;
  const glass = [c.window, mix(c.window, c.cloth, 0.5), mix(c.light, 0x4080ff, 0.4), mix(c.window, 0xd04030, 0.55), mix(c.light, c.window, 0.4)];

  const high = tile();
  clouds(high, 14, 140, 6, 3.6, 0.47, c.cloud[0], c.cloud[1], 5 + mood);
  const giant = tile(), gt = tone(0.68, 0.62, true), giantProps: Prop[] = [];
  for (const [px, w, h] of [[20, 14, 84], [46, 10, 112], [100, 12, 76], [128, 9, 96], [408, 13, 92], [436, 9, 120], [500, 16, 88], [560, 12, 130], [590, 9, 98], [660, 15, 110]]) tower(giant, px, 200, w, h, tone(0.8, 0.45, true), rng, 'spire', 0.5);
  facade(giant, 268, 202, 1.16, gt, glass, rng);
  mist(giant, 112, 200, c.sky[4], 0, 0.88);
  giantProps.push({ x: 268, y: 107, breathe: 0.25, glow: { radius: 74, color: c.window, alpha: 0.42 } });
  for (const [dx, sl, w] of [[-16, -0.62, 15], [2, -0.14, 18], [16, 0.42, 15]]) giantProps.push({ x: 268 + dx * 0.6, y: 106, strip: shaft(w, 98, sl, c.window, 0.34), add: true, breathe: 0.4 });

  const far = tile();
  viaduct(far, 10, 202, 24, 30, 34, tone(0.56, 0.5));
  for (const px of [10, 100, 190, 370, 460, 550, 640]) { tower(far, px - 4, 202, 11, 60 + rng() * 16, tone(0.55, 0.5, true), rng, 'spire', 0.8); }
  mist(far, 136, 200, c.sky[3], 0, 0.7);

  // Anjos velados do adro
  const mid = tile(), mt = tone(0.36, 0.85), midProps: Prop[] = [];
  for (const [px, k] of [[60, 1.02], [420, 1.02], [660, 0.92]]) angel(mid, px, 205, k, mt);
  for (let i = 0; i < TILE; i += 12) { mid.rect(i, 184, 2, 22, at(mt, 0.26)); mid.poly([i - 1, 184, i + 2, 184, i + 0.5, 179], at(mt, 0.6)); }
  for (const y of [187, 200]) { mid.rect(0, y, TILE, 1, at(mt, 0.56)); mid.rect(0, y + 1, TILE, 1, at(mt, 0.1)); }
  for (const px of [180, 300, 540]) { fill(mid, px - 5, 172, 11, 34, stone(mt, 6, 5)); ledge(mid, px - 7, 171, 15, 3, mt); spire(mid, px - 4, 171, 9, 15, mt); }
  mist(mid, 142, 206, mix(c.haze, c.sky[3], 0.4), 0, 0.55);

  // Colunata: feixes de colunas e arcos com rendilhado
  const near = tile(), n = tone(0.13, 0.95, true), nearProps: Prop[] = [], bay = 144;
  const cloth = toneOf(c.cloth, c.light, 0.9, -1), flag = banner(22, 74, cloth, mix(c.window, 0xffffff, 0.1), 3), candle = flame(5, c.fire, 1);
  for (let b = 0; b < 5; b++) {
    const bx = b * bay, open = 120, cx = bx + 22 + open / 2 + 1;
    for (let i = 0; i < open + 2; i++) {
      const px = bx + 22 + i, d = Math.abs(px - cx + 0.5), u = d / (open / 2), edge = 66 - Math.sqrt(Math.max(0, 4 - (u + 1) ** 2)) / 1.732 * 58;
      for (let y = 0; y < edge; y++) {
        const r = edge - y;
        near.set(px, y, r < 2 ? at(n, 0.1) : r < 4 ? at(n, 0.82) : r < 6 ? at(n, 0.14) : r < 8 ? at(n, 0.5) : stone(n, 11, 7, 0)(px, y, 0));
      }
    }
    // Rendilhado: um óculo no alto e duas lancetas pendentes
    for (let a = 0; a < 6.283; a += 0.02) for (const [r, v] of [[14, 0.74], [13, 0.3], [12, 0.1]]) near.set(cx + Math.cos(a) * r, 24 + Math.sin(a) * r, at(n, v));
    for (let a = 0; a < 4; a++) { const q = a * Math.PI / 2 + Math.PI / 4; for (let t = 0; t < 6.283; t += 0.1) near.set(cx + Math.cos(q) * 6 + Math.cos(t) * 5, 24 + Math.sin(q) * 6 + Math.sin(t) * 5, at(n, 0.2)); }
    const pier = grain(n, 3, 40, 0.1);
    fill(near, bx, 0, 22, 210, (px, y, u) => at(n, 0.4 + Math.cos((u + 1) * Math.PI * 1.5) * -0.26 - u * 0.1 + (hash(px, y) < 0.04 ? 0.12 : 0) - (y % 26 === 0 ? 0.14 : 0) + (pier(px, y, 0) === n.ramp[2] ? -0.08 : 0)));
    for (const [y, o, h] of [[62, 4, 6], [56, 6, 5], [180, 4, 5], [188, 6, 8], [198, 8, 12]]) ledge(near, bx - o, y, 22 + o * 2, h, n);
    for (let i = 0; i < 22; i += 5) near.disc(bx + i + 1, 66, 2, at(n, 0.6));
    if (b % 2 === 0) nearProps.push({ x: bx + 11, y: 74, strip: flag, fps: 6 });
    else for (const [dx, h] of [[-9, 7], [-5, 11], [0, 8], [26, 10], [31, 6]]) { near.rect(bx + dx, 198 - h, 2, h, mix(0xe8dcc0, c.haze, 0.3)); nearProps.push({ x: bx + dx + 0.5, y: 198 - h, strip: candle, fps: 9 + dx % 3, glow: { radius: 16, color: c.fire[2], alpha: 0.26 } }); }
    if (b !== 1) {
      // Lustre de velas
      const hang = new Pix(61, 92), L = 72;
      for (let y = 0; y < L; y++) hang.set(30, y, at(n, y % 4 < 2 ? 0.7 : 0.15));
      for (const s of [-1, 1]) { hang.line(30, L - 16, 30 + s * 25, L + 4, at(n, 0.4)); hang.line(30, L - 14, 30 + s * 12, L + 7, at(n, 0.3)); }
      for (let i = -26; i <= 26; i++) { const yy = L + 5 + Math.sqrt(1 - (i / 27) ** 2) * 4; hang.set(30 + i, yy, at(n, 0.75)); hang.set(30 + i, yy + 1, at(n, 0.2)); hang.set(30 + i, yy + 2, at(n, 0.1)); }
      for (const i of [-24, -14, -4, 6, 16, 24]) hang.rect(30 + i, L + 1, 2, 7, 0xd8ccb0);
      nearProps.push({ x: cx, y: 30, strip: { canvas: hang.flush(), w: 61, h: 92, n: 1, ox: 30, oy: 0 } }, { x: cx, y: 100, glow: { radius: 66, color: c.fire[2], alpha: 0.34 } });
      for (const i of [-24, -14, -4, 6, 16, 24]) nearProps.push({ x: cx + i + 0.5, y: 30 + L + 1, strip: candle, fps: 8 + (i & 3) });
    }
  }
  fill(near, 0, 196, TILE, 14, stone(n, 14, 6, 0)); ledge(near, 0, 195, TILE, 2, n);
  mist(near, 150, 210, haze(0.5), 0, 0.26);

  const play = tile(), g = toneOf(mix(c.dark, c.haze, 0.3), c.light, 0.85, -1);
  slabs(play, g, 1, c.haze, true);
  reflect(play, [near, giant], c, (i, y) => 0.24 + Math.min(0.34, Math.max(0, (fbm(i / 48, y / 8 + 90, 3, 15) - 0.52) * 5)) - (y - GROUND_Y) / 56 * 0.1, 2.9);
  // A nave alagou: a água cobre as lajes mais baixas
  const wet = pool(play, (i, y) => (fbm(i / 48, y / 8 + 90, 3, 15) - 0.47) * 10);
  relics(play, toneOf(haze(0.2), c.light, 0.95, -1), [70, 250, 420, 560, 690], rng);
  const playProps: Prop[] = [];
  // Luz colorida do vitral no piso
  along(5, rng, (i, k) => playProps.push({ x: i, y: GROUND_Y + 26, breathe: 0.4, glow: { radius: 60, color: glass[k % glass.length], alpha: 0.3, flat: 0.3 } }));
  for (const px of [150, 330, 620]) for (const [dx, h] of [[0, 6], [4, 9], [9, 5], [13, 8]]) { play.rect(px + dx, GROUND_Y + 3 - h, 2, h, 0xe0d4b8); play.rect(px + dx + 1, GROUND_Y + 3 - h, 1, h, 0x9c8c78); playProps.push({ x: px + dx + 0.5, y: GROUND_Y + 3 - h, strip: candle, fps: 8 + dx % 4, glow: { radius: dx === 4 ? 34 : 10, color: c.fire[2], alpha: 0.34 } }); }

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.66), c.light, 0.4, -1);
  for (const px of [40, 400]) { fill(front, px, 0, 38, VIEW_H, (i, y, u) => at(f, 0.34 + Math.cos((u + 1) * Math.PI * 2) * -0.3 - u * 0.16 + (hash(i, y) < 0.03 ? 0.1 : 0))); front.rect(px - 7, 232, 52, 40, at(f, 0.2)); front.rect(px - 7, 232, 52, 1, at(f, 0.9)); }
  const frontProps: Prop[] = [{ x: 250, y: -2, strip: cage(80, 2.2, f), fps: 6 }, { x: 610, y: -2, strip: chain(96, f), fps: 6 }];

  return {
    water: { mask: wet(), deep: mix(c.dark, c.haze, 0.25), wave: 0.9, stretch: 2.9 },
    sky: sky(c, mood === 3 ? 0 : 150, rng),
    back: [layer(high, 0.015, { drift: 2 }), layer(giant, 0.03, { props: giantProps }), layer(far, 0.12), layer(mid, 0.27, { props: midProps, fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps })],
    front: [layer(front, 1.9, { props: frontProps })],
    light: { x: 158, y: 84, radius: 34, color: c.light, strength: c.strength, rays: 0.3 }, orb: orb(c.orb, 34, mood === 2 ? 0xe04438 : c.light),
    fog: { color: mix(c.haze, c.light, 0.15), density: 0.5 }, particles: 'petals', tint: c.tint, heat: 0,
    grade: { shadow: mix(c.dark, 0x101848, 0.5), light: c.light }, flyers: { crows: crowsOf(x, 0.16) },
    storm: mood === 2 ? 0xff9080 : undefined,
  };
}

/** Abismo: a fornalha sob o sinal negro, ponte partida, quedas de lava e o titã acorrentado. */
function abyss(mood: number): Scene {
  const x = context('abyss', mood, 53, 1), { c, rng, tone, haze } = x, hot = c.fire[2];

  const high = tile();
  clouds(high, 0, 128, 6, 3, 0.55, c.cloud[0], c.cloud[1], 7 + mood);
  const giant = tile(), giantProps: Prop[] = [], gt = tone(0.66, 0.66, true), CX = 250;
  // Monte da fornalha, com a cidade derretida na encosta
  mountains(giant, (i) => { const d = Math.abs(i - CX), cone = Math.max(0, 1 - d / 190); return 184 - cone ** 1.7 * 98 - fbm(i / 40, 5, 4, 18) * 30 + (d < 17 ? (17 - d) * 0.5 : 0); }, tone(0.68, 0.62));
  for (const [dx, w, h] of [[-104, 12, 52], [-84, 15, 78], [-62, 11, 74], [-45, 9, 92], [46, 10, 90], [62, 15, 86], [88, 12, 62], [108, 15, 54]]) tower(giant, CX + dx, 200, w, h, gt, rng, rng() < 0.55 ? 'ruin' : 'spire', 0.8);
  for (const [dx, y, w, h, s] of [[-6, 100, 7, 96, 1], [22, 118, 4, 76, 2], [-34, 126, 5, 66, 3]]) giantProps.push({ x: CX + dx, y, strip: fall(w, h, c.fire.slice(0, 4), s), fps: 6 });
  giantProps.push({ x: CX, y: 98, glow: { radius: 80, color: hot, alpha: 0.6 }, breathe: 0.3, sparks: { rate: 5, power: 60, colors: c.fire.slice(0, 4) } });
  mist(giant, 122, 196, c.sky[4], 0, 0.8);

  const far = tile(), farProps: Prop[] = [];
  along(9, rng, (i, k) => basalt(far, i, 204, 34 + rng() * 26, k === 4 ? 40 : 52 + rng() * 58, tone(0.48, 0.7), rng, hot));
  for (const px of [112, 402, 560]) farProps.push({ x: px, y: 122, strip: fall(8, 84, c.fire.slice(0, 4), px), fps: 7, glow: { radius: 44, color: hot, alpha: 0.24 } });
  for (const px of [112, 402, 560]) basalt(far, px - 15, 206, 30, 84, tone(0.46, 0.7), rng, hot);
  mist(far, 136, 204, mix(c.sky[3], hot, 0.2), 0, 0.66);

  // Ponte partida e o titã preso
  const mid = tile(), m = tone(0.27, 0.95), midProps: Prop[] = [], chainTone = tone(0.24, 1);
  viaduct(mid, 246, 208, 5, 48, 68, m, 2);
  for (const px of [246, 294, 390, 438, 486]) { fill(mid, px, 128, 10, 14, stone(m, 5, 5)); spire(mid, px + 1, 128, 8, 16, m); }
  kneeler(mid, 130, 206, 1.2, m, 1, true);
  for (const [x1, y1, x2, y2] of [[100, 74, 20, -10], [168, 78, 262, -10], [560, 20, 700, 74]]) {
    // Elos colossais
    const len = Math.hypot(x2 - x1, y2 - y1), steps = Math.floor(len / 6);
    for (let i = 0; i <= steps; i++) { const t = i / steps, sag = Math.sin(t * Math.PI) * len * 0.13, lx = x1 + (x2 - x1) * t, ly = y1 + (y2 - y1) * t + sag; if (i % 2) { mid.rect(lx - 2, ly - 2, 6, 5, at(chainTone, 0.62)); mid.rect(lx, ly - 1, 2, 2, at(chainTone, 0.05)); mid.rect(lx - 2, ly + 2, 6, 1, at(chainTone, 0.1)); } else mid.rect(lx - 2, ly, 6, 2, at(chainTone, 0.46)); }
  }
  along(3, rng, (i) => basalt(mid, i + 520 - i * 0.7, 208, 46, 60 + rng() * 34, m, rng, hot));
  mist(mid, 146, 208, mix(c.haze, hot, 0.3), 0, 0.6);

  const near = tile(), n = tone(0.11, 1), nearProps: Prop[] = [], bone = toneOf(mix(haze(0.2), 0x8c7460, 0.42), c.light, 0.95);
  for (const [px, w, h] of [[10, 66, 132], [330, 38, 54], [470, 78, 150], [664, 40, 70]]) basalt(near, px, 210, w, h, n, rng, hot);
  // Ossada do dragão
  for (let i = 0; i < 5; i++) { const h = 116 - Math.abs(i - 1.6) * 13; rib(near, 556 + i * 25, 210, h, 0.9, bone, 10); }
  for (let i = 0; i < 15; i++) limb(near, 540 + i * 9.5, 206 - Math.sin(i / 14 * 2.6) * 8, 5, 545 + i * 9.5, 206 - Math.sin(i / 14 * 2.6) * 8, 4, bone, 0.2);
  for (const [px, h] of [[176, 26], [262, 18], [410, 30]]) { near.poly([px - 16, 210, px - 7, 210 - h * 0.7, px, 210 - h, px + 9, 210 - h * 0.5, px + 18, 210], stone(n, 7, 6, 0.4)); nearProps.push({ x: px, y: 196, glow: { radius: 40, color: hot, alpha: 0.24 } }); }
  nearProps.push(...fire(c, 224, 203, 15, flame(15, c.fire, 3), 52, 0.4), ...fire(c, 440, 205, 21, flame(21, c.fire, 6), 62, 0.45), { x: 300, y: -4, strip: cage(60, 1.25, n), fps: 6 }, { x: 640, y: -4, strip: chain(92, n), fps: 6 });
  mist(near, 166, 210, mix(c.haze, hot, 0.2), 0, 0.42);

  // Placas de rocha fria sobre a lava
  const play = tile(), lava = tile(), g = toneOf(mix(c.dark, c.haze, 0.13), c.light, 0.9), CW = 30, CH = 11, cols = TILE / CW;
  for (let y = 0; y < VIEW_H - GROUND_Y; y++) {
    const yy = y * (1 - y / 190); // perspectiva: as placas crescem para a câmera
    for (let i = 0; i < TILE; i++) {
      const gx = Math.floor(i / CW), gy = Math.floor(yy / CH);
      let f1 = 9, f2 = 9, id = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = (gx + a + cols) % cols, ox = gx + a + 0.15 + hash(q, gy + b + 40) * 0.7, oy = gy + b + 0.15 + hash(q + 99, gy + b + 40) * 0.7;
        const d = Math.hypot(i / CW - ox, yy / CH - oy) + (hash(i >> 1, y) - 0.5) * 0.03;
        if (d < f1) { f2 = f1; f1 = d; id = hash(q + 7, gy + b); } else if (d < f2) f2 = d;
      }
      const e = f2 - f1, heat = fbm(i / 60, y / 15 + 5, 3, 12), open = Math.max(0, heat - 0.47) * (0.42 + y / 130);
      let color = at(g, 0.38 + (id - 0.5) * 0.24 + (fbm(i / 5, y / 2.4, 2, 144) - 0.5) * 0.36 - f1 * 0.1 + (e < 0.16 && e > 0.08 ? 0.14 : 0));
      if (e < open) {
        const t = e / open; color = t < 0.4 ? c.fire[1] : t < 0.72 ? c.fire[2] : c.fire[3];
        lava.set(i, GROUND_Y + y, color, t < 0.7 ? 190 : 110);
      } else if (e < 0.055) color = at(g, 0.02);
      else if (e < open + 0.11 && open > 0.02) color = mix(color, c.fire[3], 0.42 * (1 - (e - open) / 0.11));
      play.set(i, GROUND_Y + y, color);
    }
  }
  for (let i = 0; i < TILE; i++) if (hash(i >> 2, 5) < 0.8) play.set(i, GROUND_Y - 1, at(g, 0.74));
  relics(play, toneOf(haze(0.1), c.light, 1), [30, 96, 180, 330, 392, 500, 610, 690], rng);
  bonfire(play, 268, GROUND_Y + 3, toneOf(haze(0.16), c.light, 1), c);
  const playProps: Prop[] = [...fire(c, 268, GROUND_Y - 1, 16, flame(16, c.fire, 4), 60, 0.5)];
  along(6, rng, (i) => playProps.push({ x: i, y: GROUND_Y + 14 + rng() * 34, sparks: { rate: 0.5, power: 30, colors: c.fire.slice(0, 4) }, breathe: 0.6, glow: { radius: 60, color: hot, alpha: 0.28, flat: 0.3 } }));

  const front = tile(), f = toneOf(mix(c.dark, 0x000000, 0.66), hot, 0.5);
  for (const [px, h] of [[30, 74], [210, 38], [400, 92], [590, 50]]) basalt(front, px, VIEW_H + 4, 66, h, f, rng);
  for (const [px, h] of [[120, 50], [320, 30], [520, 60]]) front.poly([px, 0, px + 40, 0, px + 26, h * 0.5, px + 20, h], grain(f, 4, 12, 0.5));

  return {
    sky: sky(c, 0, rng),
    back: [layer(high, 0.015, { drift: 3 }), layer(giant, 0.03, { props: giantProps }), layer(far, 0.12, { props: farProps }), layer(mid, 0.27, { props: midProps, fog: 0 }), layer(near, 0.55, { props: nearProps, fog: 1 }), layer(play, 1, { props: playProps }), layer(lava, 1, { pulse: 1.1 })],
    front: [layer(front, 1.9)],
    light: { x: CX + 2, y: 50, radius: 19, color: hot, strength: c.strength, rays: 0.4 }, orb: orb(c.orb, 19, c.fire[1]),
    fog: { color: mix(c.haze, hot, 0.25), density: 0.42 }, particles: 'embers', embers: c.fire.slice(1, 4), tint: c.tint, heat: 1,
    grade: { shadow: mix(c.dark, 0x180830, 0.4), light: c.light }, flyers: { crows: crowsOf(x, 0.1), dragon: dragon(haze(0.22), haze(0.62)) },
    storm: c.fire[1],
  };
}

const BUILDERS: Record<Scenery, (mood: number) => Scene> = { ramparts, swamp, cathedral: cathedralScene, abyss, frost, grove, crypt, altar };
/** `cycle` é a volta por todas as zonas: cada uma muda o céu, a luz e o arranjo das ruínas. */
export const buildScene = (id: Scenery, cycle = 1): Scene => BUILDERS[id](moodOf(cycle));
