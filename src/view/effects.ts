// Efeitos do combate: partículas, luzes, marcas no chão, golpes e habilidades.
import type { EntranceKind } from './entrances';
import { CanvasSource, Container, Sprite, Texture, type Renderer } from 'pixi.js';
import { Pix, bayer, mix, seeded } from '../art/pix';
import { VIEW_H, VIEW_W } from '../art/scenery';
import type { SkillFx, StatusKind } from '../data';
import { Ink } from './ink';
import { pixelTexture } from './textures';

export const SCALE = 3;
const TAU = Math.PI * 2;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const snap = (v: number) => Math.round(v * SCALE) / SCALE;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cinco tons, do mais quente ao mais escuro. */
export type Palette = readonly [number, number, number, number, number];
export const FX: Record<SkillFx, Palette> = {
  fire: [0xfff6c8, 0xffc84a, 0xf27a1c, 0xb8301a, 0x3a161a], holy: [0xffffff, 0xfff2c0, 0xf0cc6a, 0xa8762c, 0x3a2a1a],
  dark: [0xf4dcff, 0xc070ff, 0x7432bc, 0x34145e, 0x0c0616], blade: [0xffffff, 0xe4e8f4, 0xa8b2cc, 0x5c6484, 0x1c1e2c],
  arrow: [0xffffff, 0xeef0c4, 0xb0b870, 0x5c643c, 0x1e2016], poison: [0xf4ffb0, 0xbcdc4c, 0x70962a, 0x36541e, 0x141e10],
  bone: [0xfffaea, 0xe2d6b4, 0xa89a7c, 0x605646, 0x2a2422], blood: [0xff8a74, 0xec3434, 0xac1424, 0x600a18, 0x24060c],
  frost: [0xffffff, 0xc4f0ff, 0x6cb8e8, 0x2c5c94, 0x0e1a30], storm: [0xffffff, 0xfff0a0, 0x8cb4ff, 0x3a4cb0, 0x10122c],
};
/** Cor da luz que cada efeito lança; os claros esquentam ou esfriam para não estourar. */
const LIGHT: Record<SkillFx, number> = { fire: 0xf27a1c, holy: 0xd89c3c, dark: 0x7c38cc, blade: 0x5068b0, arrow: 0x8a8238, poison: 0x5c8a20, bone: 0x8a6c40, blood: 0xb01c28, frost: 0x3c88b8, storm: 0x6a84e0 };
const FUME: Palette = [0xd4ec70, 0x9cc03c, 0x5c8424, 0x2e4a1a, 0x141e10];
export const paletteOf = (c: number): Palette => [mix(c, 0xffffff, 0.8), mix(c, 0xffffff, 0.35), c, mix(c, 0x100818, 0.5), mix(c, 0x08040c, 0.84)];

/** Onde um efeito acontece: os pés, a altura e o porte de alguém. */
/** Tempo entre o último golpe e o corpo do chefe estourar em cinzas. */
export const DOWNFALL = 0.85;

export interface Spot { x: number; y: number; height: number; size: number }
export interface Caster extends Spot { tip: [number, number]; facing: 1 | -1 }
/** O que os efeitos pedem à câmera. */
export interface Lens {
  jolt(power: number, dx?: number): void;
  dim(alpha: number, seconds: number): void;
  flash(color: number, alpha: number): void;
  /** Parada de impacto, em segundos reais. */
  stop(seconds: number): void;
  focus(x: number, amount: number): void;
}

export interface Particle {
  sprite: Sprite; x: number; y: number; vx: number; vy: number; gravity: number; life: number; max: number; size: number;
  /** Partículas do ambiente acompanham a câmera nesta profundidade. */
  depth: number; wobble: number;
  /** Altura do chão em que pousam. */
  floor?: number;
}
/** `t` em segundos, `p` de 0 a 1. */
type Draw = (p: number, t: number) => void;
/** Com `follow`, o efeito acompanha alguém; sem ele, fica preso ao chão. */
interface Act { time: number; duration: number; dx: number; draw: Draw; follow?: Spot; x0: number }
interface Light { x: number; y: number; r: number; color: number; life: number; max: number; power: number; ground: Sprite; air: Sprite }
interface Decal { sprite: Sprite; x: number; life: number; max: number; alpha: number }
type Stain = 'scorch' | 'blood' | 'crack' | 'void' | 'slime' | 'ash';

const MAX_PARTICLES = 700, MAX_LIGHTS = 12, MAX_DECALS = 26, MAX_ACTS = 90;

/** Ícones de 7 por 7: 0 é o tom claro e 1 o escuro da condição. */
const ICONS: Record<StatusKind, string[]> = {
  burn: ['   0   ', '  00   ', '  000 0', ' 00000 ', '0001000', '0011100', ' 01110 '],
  bleed: ['   0   ', '   0   ', '  000  ', ' 00000 ', ' 01000 ', ' 01100 ', '  000  '],
  poison: [' 00000 ', '0000000', '0110110', '0110110', ' 00100 ', ' 01010 ', ' 00000 '],
  regen: ['  000  ', '  0 0  ', '000 000', '0     0', '000 000', '  0 0  ', '  000  '],
  stun: ['   0   ', '   0   ', '0000000', ' 00000 ', '  000  ', ' 00 00 ', ' 0   0 '],
  weaken: ['  000  ', '  000  ', '  000  ', '0000000', ' 00000 ', '  000  ', '   0   '],
  vulnerable: ['000 000', '00  000', '000  00', '00  000', ' 00 00 ', '  000  ', '   0   '],
  rally: ['     00', '    00 ', '0  00  ', '00 0   ', ' 000   ', '  00   ', '00 00  '],
  haste: ['0  0   ', '00 00  ', '000000 ', '0000000', '000000 ', '00 00  ', '0  0   '],
  guard: ['0000000', '0111110', '0111110', '0111110', ' 01110 ', '  010  ', '   0   '],
  taunt: ['  000  ', '  000  ', '  000  ', '  000  ', '   0   ', '       ', '  000  '],
};
const SKULL = [' 0000000 ', '000000000', '011101110', '011101110', '000010000', ' 0001000 ', '  00000  ', '  01010  ', '  01010  '];

/** Clarão redondo que chega a zero antes da borda. */
export function softGlow(): Texture {
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!, image = ctx.createImageData(size, size), c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) image.data.set([255, 255, 255, Math.max(0, 1 - Math.hypot(x - c, y - c) / c) ** 2 * 242], (y * size + x) * 4);
  ctx.putImageData(image, 0, 0);
  return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }) });
}

/** Manchas achatadas pela perspectiva do chão. */
function stain(kind: Stain, seed: number, big: number): Texture {
  const w = 72 * big, h = 22 * big, p = new Pix(w, h), r = seeded(seed);
  const C: Record<Stain, [number, number, number]> = {
    scorch: [0x0c0608, 0x1e1010, 0x7c2a12], blood: [0x30060c, 0x5a0c16, 0x8a1a22], crack: [0x050407, 0x050407, 0x4c4650],
    void: [0x08040e, 0x1c0c34, 0x5a2a94], slime: [0x18260e, 0x34501a, 0x7a9a34], ash: [0x2c282c, 0x464042, 0x746c6a],
  };
  const [dark, mid, lit] = C[kind];
  if (kind === 'crack') {
    const arms = 7 + big * 2;
    for (let i = 0; i < arms; i++) {
      let a = (i / arms) * TAU + r() * 0.5, x = w / 2, y = h / 2;
      const n = (5 + Math.floor(r() * 4)) * big;
      for (let k = 0; k < n; k++) {
        a += (r() - 0.5) * 0.9;
        const nx = x + Math.cos(a) * 5, ny = y + Math.sin(a) * 1.7;
        p.line(x, y + 1, nx, ny + 1, lit);
        p.line(x, y, nx, ny, dark, k < 2 ? 2 : 1);
        x = nx; y = ny;
      }
    }
  } else {
    const blobs = Array.from({ length: (kind === 'blood' ? 15 : 10) + big * 3 }, (_, i) => { const a = r() * TAU, d = r() ** 0.7 * (i ? (kind === 'blood' ? 31 : kind === 'ash' ? 15 : 20) * big : 0); return [w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 0.28, ((kind === 'ash' ? 13 : 11) * (1 - d / (40 * big)) + r() * 3) * big]; });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = 0;
      for (const [bx, by, br] of blobs) v = Math.max(v, 1 - Math.hypot(x - bx, (y - by) * 3) / br);
      if (v <= 0 || (kind !== 'blood' && kind !== 'slime' && v * 2.6 < bayer(x, y))) continue;
      p.set(x, y, kind === 'scorch' ? (v > 0.55 && r() > 0.93 ? lit : v > 0.35 ? dark : mid) : v > 0.62 ? (kind === 'void' ? dark : lit) : v > 0.2 ? mid : dark);
    }
  }
  return pixelTexture(p.flush());
}

export class Effects {
  /** Entre o cenário e os personagens. */
  readonly back = new Container();
  /** À frente dos personagens. */
  readonly front = new Container();
  readonly motes = new Container();
  readonly sparks = new Container({ blendMode: 'add' });
  readonly floor = new Ink({ w: VIEW_W, h: VIEW_H, blend: 'add' });
  readonly ink = new Ink({ w: VIEW_W, h: VIEW_H, blend: 'normal' });
  readonly lit = new Ink({ w: VIEW_W, h: VIEW_H, blend: 'add' });
  particles: Particle[] = [];
  lights: Light[] = [];
  time = 0;

  private readonly idle: Sprite[] = [];
  private readonly lamps: [Sprite, Sprite][] = [];
  private readonly stains = new Map<string, Texture[]>();
  private readonly decalLayer = new Container();
  private readonly groundLight = new Container({ blendMode: 'add' });
  private readonly airLight = new Container({ blendMode: 'add' });
  private decals: Decal[] = [];
  private acts: Act[] = [];
  private timers: { at: number; run: () => void }[] = [];

  readonly halo = softGlow();

  constructor(private readonly lens: Lens, readonly calm: boolean) {
    this.back.addChild(this.decalLayer, this.groundLight, this.floor.sprite!);
    this.front.addChild(this.motes, this.airLight, this.ink.sprite!, this.sparks, this.lit.sprite!);
  }

  // ---------- Base ----------

  later(delay: number, run: () => void) { this.timers.push({ at: this.time + delay, run }); }
  act(duration: number, draw: Draw, follow?: Spot) { if (this.acts.length < MAX_ACTS) this.acts.push({ time: 0, duration, dx: 0, draw, follow, x0: follow?.x ?? 0 }); }

  /** `moved`: quanto o mundo andou para a esquerda. */
  update(dt: number, moved: number) {
    this.time += dt;
    const due = this.timers.filter((t) => t.at <= this.time);
    if (due.length) this.timers = this.timers.filter((t) => t.at > this.time);
    for (const t of due) t.run();

    this.moveParticles(dt, moved);
    this.lights = this.lights.filter((l) => {
      l.life -= dt;
      l.x -= moved;
      const k = l.life > 0 ? this.glowOf(l) : 0;
      l.ground.position.set(l.x, Math.max(l.y, 214));
      l.air.position.set(l.x, l.y);
      l.ground.alpha = k * 0.85;
      l.air.alpha = k * 0.5;
      if (l.life > 0) return true;
      l.ground.removeFromParent();
      l.air.removeFromParent();
      this.lamps.push([l.ground, l.air]);
      return false;
    });
    this.decals = this.decals.filter((d) => {
      d.life -= dt;
      d.x -= moved;
      d.sprite.x = snap(d.x);
      d.sprite.alpha = d.alpha * Math.min(1, (d.life / d.max) * 2.5, (d.max - d.life) * 12);
      if (d.life > 0 && d.x > -40) return true;
      d.sprite.destroy();
      return false;
    });
    this.acts = this.acts.filter((e) => {
      e.time += dt;
      e.dx = e.follow ? e.follow.x - e.x0 : e.dx - moved;
      if (e.time >= e.duration) return false;
      this.ink.dx = this.lit.dx = this.floor.dx = e.dx;
      e.draw(e.time / e.duration, e.time);
      return true;
    });
    this.ink.dx = this.lit.dx = this.floor.dx = 0;
  }
  flush(renderer: Renderer) { for (const i of [this.floor, this.ink, this.lit]) i.flush(renderer); }

  spawn(p: Partial<Particle> & { x: number; y: number }, color: number, bright = true) {
    if (this.particles.length > MAX_PARTICLES) return;
    const sprite = this.idle.pop() ?? new Sprite({ texture: Texture.WHITE, anchor: 0.5 });
    sprite.tint = color;
    sprite.alpha = 1;
    (bright ? this.sparks : this.motes).addChild(sprite);
    const life = p.life ?? 0.6;
    this.particles.push({ vx: 0, vy: 0, gravity: 0, size: 1, depth: -1, wobble: 0, ...p, sprite, life, max: life });
  }

  burst(x: number, y: number, count: number, colors: readonly number[], speed: number, opt: Partial<Particle> = {}, bright = true) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), v = rand(0.25, 1) * speed;
      this.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, gravity: 120, life: rand(0.25, 0.7), size: pick([1, 1, 2]), ...opt }, pick(colors), bright);
    }
  }

  private moveParticles(dt: number, moved: number) {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.removeFromParent();
        this.idle.push(p.sprite);
        return false;
      }
      p.vy += p.gravity * dt;
      p.x += (p.vx + Math.sin(this.time * 2 + p.max * 40) * p.wobble) * dt - moved * Math.abs(p.depth);
      p.y += p.vy * dt;
      if (p.floor !== undefined && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vx = p.vy = p.gravity = p.wobble = 0; }
      if (p.depth >= 0 && p.x < -20) p.x += VIEW_W + 60;
      p.sprite.position.set(snap(p.x), snap(p.y));
      p.sprite.setSize(p.size, p.size);
      p.sprite.alpha = Math.min(1, (p.life / p.max) * 2.5, (p.max - p.life) * (p.depth >= 0 ? 1 : 30) + 0.1);
      return true;
    });
  }

  glowOf(l: Light) { const u = l.life / l.max; return l.power * Math.min(1, u * 1.6, (1 - u) * 14 + 0.3) * (0.9 + Math.sin(this.time * 31 + l.max * 9) * 0.1); }

  /** Clarão que tinge o chão e quem estiver por perto. */
  light(x: number, y: number, r: number, color: number, life: number, power = 1) {
    if (this.lights.length >= MAX_LIGHTS) return;
    const [ground, air] = this.lamps.pop() ?? [new Sprite({ texture: this.halo, anchor: 0.5 }), new Sprite({ texture: this.halo, anchor: 0.5 })];
    ground.tint = air.tint = color;
    ground.setSize(r * 3.4, r * 0.95);
    air.setSize(r * 2, r * 2);
    ground.alpha = air.alpha = 0;
    this.groundLight.addChild(ground);
    this.airLight.addChild(air);
    this.lights.push({ x, y, r, color, life, max: life, power, ground, air });
  }

  /** Soma das luzes que chegam a um ponto: cor e força. */
  lightAt(x: number, y: number): { color: number; power: number } {
    let r = 0, g = 0, b = 0, power = 0;
    for (const l of this.lights) {
      const k = this.glowOf(l) * clamp(1 - Math.hypot(x - l.x, (y - l.y) * 0.8) / (l.r * 1.7));
      if (k <= 0) continue;
      r += (l.color >> 16) * k; g += ((l.color >> 8) & 255) * k; b += (l.color & 255) * k;
      power += k;
    }
    if (power < 0.03) return { color: 0, power: 0 };
    const top = Math.max(r, g, b);
    return { color: (Math.round((r / top) * 255) << 16) | (Math.round((g / top) * 255) << 8) | Math.round((b / top) * 255), power: Math.min(1, power) };
  }

  decal(kind: Stain, x: number, y: number, size: number, life: number, alpha = 0.85) {
    // As grandes têm desenho próprio: ampliar engrossaria os pixels.
    const big = size > 1.2 ? 2 : 1, key = `${kind}${big}`;
    let list = this.stains.get(key);
    if (!list) this.stains.set(key, (list = [1, 2, 3].map((s) => stain(kind, s * 97 + kind.length, big))));
    size /= big;
    if (this.decals.length >= MAX_DECALS) this.decals[0].life = 0;
    const sprite = new Sprite({ texture: pick(list), anchor: 0.5, x: snap(x), y: snap(y), alpha: 0 });
    sprite.scale.set(Math.random() < 0.5 ? size : -size, size);
    this.decalLayer.addChild(sprite);
    this.decals.push({ sprite, x, life, max: life, alpha });
  }

  // ---------- Formas ----------

  /** Labareda em camadas, do tom escuro por fora ao claro por dentro. */
  flame(x: number, y: number, w: number, h: number, pal: Palette, seed = 0, alpha = 1, ink = this.ink) {
    const t = this.time, rows = h < 9 ? 4 : 7;
    for (let l = 0; l < 4; l++) {
      const lw = w * (1 - l * 0.24), lh = h * (1 - l * 0.21);
      let px = 0, pw = 0, py = 0;
      for (let i = 0; i <= rows; i++) {
        const u = i / rows;
        const half = lw * Math.sin(Math.PI * (0.25 + 0.75 * u)) * (1 + Math.sin(t * 17 + u * 9 + seed + l) * 0.2);
        const cx = x + (Math.sin(t * 9 + u * 4.5 + seed) * 0.6 + Math.sin(t * 23 + seed * 3 + u * 11) * 0.22) * u * w, cy = y - lh * u;
        if (i) ink.quad(px - pw, py, px + pw, py, cx + half, cy, cx - half, cy, pal[3 - l], alpha);
        px = cx; pw = half; py = cy;
      }
    }
  }

  /** Bolas de fogo ou fumaça que incham, esfriam e somem. */
  private puffs(x: number, y: number, r: number, count: number, pal: Palette, duration: number, rise = 14, alpha = 1) {
    const list = Array.from({ length: count }, (_, i) => ({ a: rand(0, TAU), d: i ? rand(0.25, 1) * r : 0, r: rand(0.35, 0.62) * r, wait: i ? rand(0, 0.3) : 0 }));
    this.act(duration, (p) => {
      const at = list.map((b) => {
        const q = clamp((p - b.wait) / (1 - b.wait)), out = 0.35 + 0.65 * Math.sqrt(q);
        return { q, x: x + Math.cos(b.a) * b.d * out, y: y + Math.sin(b.a) * b.d * out * 0.75 - rise * q, r: b.r * Math.sin(Math.PI * Math.min(1, 0.22 + q * 0.78)) };
      });
      for (let l = 0; l < 3; l++) for (const b of at) {
        if (b.q <= 0 || b.q >= 1) continue;
        const tone = Math.min(4, Math.floor(b.q * 3.4) + 2 - l);
        this.ink.disc(b.x - l * b.r * 0.14, b.y - l * b.r * 0.18, b.r * (1 - l * 0.27), pal[Math.max(0, tone)], (tone === 4 ? 1.1 - b.q * 0.7 : 1) * alpha);
      }
    });
  }

  /** Meia-lua de um corte, com miolo claro. */
  crescent(x: number, y: number, r: number, dir: number, tilt: number, pal: Palette, thick = 0.4, duration = 0.26, flat = 0.8) {
    this.act(duration, (p) => {
      const to = -2 + smooth(p * 2.6) * 3.9, from = Math.max(-2, -2 + smooth((p - 0.3) * 1.5) * 3.9);
      if (to - from < 0.05) return;
      for (let l = 0; l < 3; l++) {
        const th = r * thick * (1 - p * 0.65) * [1, 0.62, 0.24][l];
        let last: number[] | undefined;
        for (let i = 0; i <= 13; i++) {
          const u = i / 13, a = lerp(from, to, u) + tilt, inner = r - th * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.08));
          const c = Math.cos(a) * dir, s = Math.sin(a) * flat, now = [x + c * r, y + s * r, x + c * inner, y + s * inner];
          if (last) this.ink.quad(last[0], last[1], now[0], now[1], now[2], now[3], last[2], last[3], pal[2 - l]);
          last = now;
        }
      }
    });
  }

  /** Risco reto e fino de lâmina, que abre e fecha. */
  private cut(x: number, y: number, length: number, angle: number, pal: Palette, width = 3, duration = 0.2) {
    const c = Math.cos(angle), s = Math.sin(angle);
    this.act(duration, (p) => {
      const go = smooth(p * 3.2), w = width * (1 - p) ** 0.7;
      const ax = x - c * length * 0.5, ay = y - s * length * 0.5, bx = ax + c * length * go, by = ay + s * length * go;
      const mx = lerp(ax, bx, 0.55), my = lerp(ay, by, 0.55);
      for (const [k, tone] of [[1.7, 2], [1, 0]] as const) { this.ink.line(ax, ay, mx, my, 0.2, pal[tone], 1, w * k); this.ink.line(mx, my, bx, by, w * k, pal[tone], 1, 0.2); }
      this.lit.line(ax, ay, bx, by, w * 4, pal[2], 0.25 * (1 - p));
    });
  }

  /** Estrela de quatro pontas do momento do impacto. */
  star(x: number, y: number, r: number, pal: Palette, duration = 0.16, turn = 0) {
    this.act(duration, (p) => {
      const k = r * (p < 0.3 ? 0.6 + p * 1.6 : 1.08 - (p - 0.3) * 1.3);
      for (const [f, tone] of [[1, 1], [0.6, 0]] as const) for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 2, l = k * f * (i % 2 ? 0.62 : 1), w = k * f * 0.17;
        this.ink.tri(x + Math.cos(a) * l, y + Math.sin(a) * l, x - Math.sin(a) * w, y + Math.cos(a) * w, x + Math.sin(a) * w, y - Math.cos(a) * w, pal[tone]);
      }
      this.lit.glow(x, y, k * 1.3, pal[2], 0.7 * (1 - p));
    });
  }

  ring(x: number, y: number, r0: number, r1: number, color: number, duration = 0.45, flat = 0.3, width = 3) {
    this.act(duration, (p) => {
      const r = lerp(r0, r1, 1 - (1 - p) ** 2.2);
      (flat < 0.6 ? this.floor : this.lit).ring(x, y, r, r * flat, width * (1 - p) + 0.6, color, 0.95 * (1 - p * p));
    });
  }

  /** Onda de choque que corre pelo chão levantando poeira. */
  shockwave(x: number, y: number, r: number, pal: Palette, dust = 16) {
    this.ring(x, y, 6, r, pal[1], 0.5, 0.26, 6);
    this.later(0.07, () => this.ring(x, y, 4, r * 0.75, pal[2], 0.5, 0.26, 4));
    for (let i = 0; i < dust; i++) {
      const side = i % 2 ? 1 : -1;
      this.spawn({ x: x + side * rand(4, 18), y: y + rand(-2, 4), vx: side * rand(40, r * 2.2), vy: rand(-34, -6), gravity: 50, life: rand(0.4, 0.9), size: pick([1, 2, 2, 3]) }, pick([0x8a7c74, 0x5e5450, 0x3e3638]), false);
    }
  }

  /** Círculo de runas que gira no chão. */
  runes(x: number, y: number, r: number, pal: Palette, duration: number) {
    this.act(duration, (p, t) => {
      const a = Math.min(1, p * 6, (1 - p) * 4), k = r * (0.7 + 0.3 * smooth(p * 5)), f = this.floor;
      f.ring(x, y, k, k * 0.3, 1.6, pal[1], a * 0.9);
      f.ring(x, y, k * 0.72, k * 0.216, 1, pal[2], a * 0.8);
      const n = r > 30 ? 12 : 8;
      for (let i = 0; i < n; i++) {
        const v = (i / n) * TAU + t * 1.6, cx = x + Math.cos(v) * k * 0.86, cy = y + Math.sin(v) * k * 0.258;
        f.rect(Math.round(cx) - 1, Math.round(cy) - 1, i % 3 ? 2 : 3, i % 2 ? 2 : 1, pal[i % 2], a);
      }
      for (let i = 0; i < 3; i++) {
        const u = (i / 3) * TAU - t * 1.1, v = ((i + 1) / 3) * TAU - t * 1.1;
        f.line(x + Math.cos(u) * k * 0.7, y + Math.sin(u) * k * 0.21, x + Math.cos(v) * k * 0.7, y + Math.sin(v) * k * 0.21, 1, pal[2], a * 0.7);
      }
    });
  }

  private lightning(x1: number, y1: number, x2: number, y2: number, pal: Palette, duration = 0.22) {
    const kinks = Array.from({ length: 9 }, () => rand(-1, 1));
    this.act(duration, (p) => {
      const wide = Math.hypot(x2 - x1, y2 - y1) * 0.09;
      let px = x1, py = y1;
      kinks.forEach((k, i) => {
        const u = (i + 1) / kinks.length, off = i === kinks.length - 1 ? 0 : k * wide;
        const x = lerp(x1, x2, u) + off, y = lerp(y1, y2, u) + off * 0.3;
        this.ink.line(px, py, x, y, 4 * (1 - p), pal[2], 1);
        this.ink.line(px, py, x, y, 1.6 * (1 - p) + 0.4, pal[0], 1);
        px = x; py = y;
      });
    });
  }

  /** Espinho de osso, com um lado na luz. */
  private spike(x: number, y: number, w: number, h: number, lean: number, pal: Palette, a = 1) {
    const { ink } = this, tx = x + lean, ty = y - h;
    ink.tri(x - w - 1, y + 1, x + w + 1, y + 1, tx, ty - 2, pal[4], a);
    ink.tri(x - w, y, x + w * 0.2, y, tx, ty, pal[1], a);
    ink.tri(x + w * 0.2, y, x + w, y, tx, ty, pal[3], a);
    ink.line(x - w * 0.45, y - 1, lerp(x, tx, 0.7), lerp(y, ty, 0.7), 1, pal[0], a);
    for (const u of [0.25, 0.5]) ink.line(lerp(x - w, tx, u), lerp(y, ty, u), lerp(x + w, tx, u), lerp(y, ty, u) + 1, 0.9, pal[3], a);
  }

  private arrow(x: number, y: number, angle: number, length: number, pal: Palette, alpha = 1, stuck = false) {
    const { ink } = this, c = Math.cos(angle), s = Math.sin(angle);
    const P = (l: number, o: number): [number, number] => [x + c * l - s * o, y + s * l + c * o];
    ink.line(...P(-length, 0), ...P(0, 0), 2.6, 0x120c10, alpha);
    ink.line(...P(-length, 0), ...P(0, 0), 1.1, 0xa88a5c, alpha);
    if (!stuck) ink.tri(...P(4, 0), ...P(-2, 2.6), ...P(-2, -2.6), pal[0], alpha);
    for (const o of [-1.8, 1.8]) ink.tri(...P(-length - 1, o), ...P(-length + 4, 0), ...P(-length + 1, 0), pal[1], alpha);
  }

  // ---------- Projéteis ----------

  /** Cabeça redonda com cauda que afina e tremula, em quatro tons. */
  private comet(at: (u: number) => [number, number], p: number, r: number, tail: number, pal: Palette, t: number) {
    const steps = 9;
    for (let l = 3; l >= 0; l--) {
      const k = r * (1 - (3 - l) * 0.24), long = tail * (1 - (3 - l) * 0.2);
      let [px, py] = at(p), pw = k;
      this.ink.disc(px, py, k, pal[l]);
      for (let i = 1; i <= steps; i++) {
        const u = i / steps, [bx, by] = at(Math.max(0, p - long * u)), w = k * (1 - u) ** 0.8, sway = Math.sin(t * 46 + i * 1.7 + l) * r * 0.22 * u;
        this.ink.line(px, py, bx + sway, by - sway, pw * 2, pal[l], 1, w * 2);
        px = bx + sway; py = by - sway; pw = w;
      }
    }
  }

  /** Flecha que voa e deixa um rastro. */
  shoot(from: readonly [number, number], to: readonly [number, number], duration: number, pal: Palette, big = false, arc = 5) {
    const [x1, y1] = from, [x2, y2] = to, at = (u: number): [number, number] => [lerp(x1, x2, u), lerp(y1, y2, u) - Math.sin(u * Math.PI) * arc];
    this.act(duration, (p) => {
      const [x, y] = at(p), [bx, by] = at(Math.max(0, p - 0.05)), [tx, ty] = at(Math.max(0, p - 0.42));
      const a = Math.atan2(y - by, x - bx) || Math.atan2(y2 - y1, x2 - x1);
      this.lit.line(tx, ty, x, y, 0.3, pal[2], big ? 0.9 : 0.5, big ? 6 : 2.6);
      if (big) { this.lit.line(tx, ty, x, y, 0.2, pal[0], 0.8, 2.4); this.lit.glow(x, y, 11, pal[1], 0.9); }
      this.arrow(x, y, p === 0 ? Math.atan2(y2 - y1, x2 - x1) : a, big ? 17 : 13, pal);
    });
  }

  /** Orbe, bola de fogo ou centelha sagrada, conforme `fx`. */
  orb(fx: SkillFx, from: readonly [number, number], to: readonly [number, number], duration: number, pal: Palette, r = 4) {
    const [x1, y1] = from, [x2, y2] = to, arc = fx === 'fire' ? 11 : 6;
    this.act(duration, (p, t) => {
      const at = (u: number): [number, number] => [lerp(x1, x2, u), lerp(y1, y2, u) - Math.sin(u * Math.PI) * arc];
      const [x, y] = at(p);
      this.lit.glow(x, y, r * 4.4, pal[2], 0.85);
      if (fx === 'holy') {
        const [bx, by] = at(Math.max(0, p - 0.3));
        this.lit.line(bx, by, x, y, 0.2, pal[1], 0.8, r * 1.1);
        for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + t * 9, l = r * (i % 2 ? 1.1 : 1.8); this.ink.tri(x + Math.cos(a) * l, y + Math.sin(a) * l, x - Math.sin(a) * r * 0.4, y + Math.cos(a) * r * 0.4, x + Math.sin(a) * r * 0.4, y - Math.cos(a) * r * 0.4, pal[0]); }
        this.ink.disc(x, y, r * 0.7, pal[0]);
      } else {
        this.comet(at, p, r, 0.34, fx === 'dark' ? [pal[4], pal[3], pal[2], pal[1], pal[4]] : pal, t);
        if (fx === 'dark') this.ink.ring(x, y, r + 1, r + 1, 1.2, pal[1], 1, t * 14, t * 14 + 3.6);
        else this.ink.disc(x + (x2 > x1 ? 1 : -1), y - 0.6, r * 0.45, pal[0]);
      }
      if (Math.random() < 0.7) this.spawn({ x, y, vx: rand(-15, 15), vy: rand(-15, 15), life: 0.35, size: pick([1, 1, 2]) }, pick(pal.slice(0, 3)));
    });
    this.light(lerp(x1, x2, 0.6), lerp(y1, y2, 0.6), 42, pal[2], duration + 0.12, 0.5);
  }

  // ---------- Golpes comuns ----------

  /** Marca do golpe no alvo, conforme a arma. `dir` é para onde ele vai. */
  hit(kind: 'blade' | 'heavy' | 'pierce' | 'claw' | 'magic', x: number, y: number, dir: number, pal: Palette, size = 1, crit = false) {
    const k = size * (crit ? 1.35 : 1);
    if (kind === 'claw') for (let i = -1; i <= 1; i++) this.cut(x + i * 5 * k, y + i * 1.5, 25 * k, 1.15 * dir + (dir < 0 ? Math.PI : 0) + 0.12 * i, pal, 2.2);
    else if (kind === 'heavy') this.cut(x, y, 42 * k, 1.05 * dir + (dir < 0 ? Math.PI : 0) + rand(-0.15, 0.15), pal, 5, 0.24);
    else if (kind === 'blade') this.cut(x, y, 34 * k, 0.75 * dir + (dir < 0 ? Math.PI : 0) + rand(-0.5, 0.4), pal, 3);
    else if (kind === 'pierce') this.cut(x, y, 27 * k, dir < 0 ? Math.PI : 0, pal, 2);
    else this.puffs(x, y, 7 * k, 5, pal, 0.3, 4);
    this.star(x, y, (kind === 'heavy' ? 15 : 11) * k, crit ? FX.holy : pal, 0.14, rand(-0.4, 0.4));
    if (crit) this.ring(x, y, 4, 24 * k, FX.holy[2], 0.28, 1, 2.5);
    for (let i = 0; i < (crit ? 14 : 7); i++) {
      const a = rand(-0.9, 0.7), v = rand(50, 170) * (crit ? 1.3 : 1);
      this.spawn({ x, y, vx: Math.cos(a) * v * dir, vy: Math.sin(a) * v - 20, gravity: 260, life: rand(0.18, 0.45), size: pick([1, 1, 2]) }, pick(pal.slice(0, 3)));
    }
    if (crit || kind === 'magic') this.light(x, y, crit ? 60 : 44, crit ? FX.holy[2] : pal[2], 0.2, 0.7);
  }

  /** Respingos que caem e mancham o chão. */
  bleed(x: number, y: number, ground: number, dir: number, count: number, speed = 90) {
    for (let i = 0; i < count; i++) this.spawn({ x, y, vx: rand(0.1, 1) * speed * dir + rand(-20, 20), vy: rand(-90, 10), gravity: 330, floor: ground + rand(-3, 4), life: rand(0.5, 1.4), size: pick([1, 1, 2]) }, pick([FX.blood[2], FX.blood[3], FX.blood[1]]), false);
  }

  // ---------- Habilidades ----------

  /** Junta energia na arma antes de soltar. */
  gather(who: Caster, fx: SkillFx, ultimate: boolean) {
    const pal = FX[fx], light = LIGHT[fx];
    const n = ultimate ? 30 : 16, s = who.size;
    for (let i = 0; i < n; i++) {
      const [tx, ty] = who.tip, a = rand(0, TAU), r = rand(16, ultimate ? 46 : 30) * s, life = rand(0.24, 0.4);
      this.spawn({ x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r, vx: (-Math.cos(a) * r) / life, vy: (-Math.sin(a) * r) / life, life, size: pick([1, 2]) }, pick(pal.slice(0, 3)));
    }
    this.runes(who.x, who.y, (ultimate ? 36 : 23) * s, pal, ultimate ? 1 : 0.7);
    this.light(who.x, who.y - who.height * 0.7, (ultimate ? 90 : 60) * s, light, ultimate ? 0.8 : 0.6, 0.8);
    this.act(0.5, (p) => {
      const [x, y] = who.tip, r = (ultimate ? 9 : 6) * s * Math.sin(p * Math.PI);
      this.lit.glow(x, y, r * 3.2, pal[2], 0.9);
      this.ink.disc(x, y, r * 0.55, pal[1]);
      this.ink.disc(x, y, r * 0.3, pal[0]);
    });
  }

  /** Sinal discreto de uma reação automática. */
  reaction(who: Spot, pal: Palette) {
    this.ring(who.x, who.y, 4, 19 * who.size, pal[1], 0.4, 0.3, 2);
    for (let i = 0; i < 5; i++) this.spawn({ x: who.x + rand(-11, 11) * who.size, y: who.y - rand(0, 8), vy: rand(-60, -30), life: rand(0.3, 0.6), size: 1 }, pick(pal.slice(0, 3)));
  }

  /** Subida de nível: a luz brota do chão e sobe pelo corpo. */
  ascend(t: Spot) {
    const { x } = t, s = t.size, gold = 0xffd68a;
    this.light(x, t.y - t.height * 0.5, 70 * s, gold, 0.7, 0.8);
    this.ring(x, t.y, 4, 30 * s, 0xffe2a0, 0.5, 0.3, 4);
    this.act(0.6, (p) => { const a = (1 - p) ** 1.5, w = 13 * s * (1 - p * 0.6); this.lit.beam(x, t.y - t.height * (0.5 + smooth(p * 2) * 1.1), t.y, w * 2, gold, 0.45 * a); this.lit.beam(x, t.y - t.height * (0.4 + smooth(p * 2)), t.y, w * 0.7, 0xfff2d0, 0.5 * a); }, t);
    for (let i = 0; i < 12; i++) this.spawn({ x: x + rand(-12, 12) * s, y: t.y - rand(0, 14), vy: rand(-80, -35), life: rand(0.4, 0.9), size: pick([1, 1, 2]), wobble: 8 }, pick([0xffe2a0, 0xffc060, 0xfff6e0]));
  }

  /** Peça central das habilidades supremas, preparada antes do impacto. */
  ultimate(fx: SkillFx, who: Caster, foes: Spot[], impact: number) {
    const pal = FX[fx], L = this.lens;
    L.dim(0.5, impact + 0.75);
    if (!foes.length) { L.focus(who.x, 0.05); this.later(impact, () => { L.flash(pal[2], 0.25); L.jolt(4.5); L.stop(0.07); this.shockwave(who.x, who.y, 90, pal, 6); }); return; }
    const x = foes.reduce((a, t) => a + t.x, 0) / foes.length, y = Math.max(...foes.map((t) => t.y)), dir = who.facing;
    const wide = Math.max(34, ...foes.map((t) => Math.abs(t.x - x) + 26));
    L.focus(x, 0.06);
    this.later(impact, () => { L.flash(LIGHT[fx], 0.55); L.jolt(8, dir * 3); L.stop(0.12); this.light(x, y - 40, 170, LIGHT[fx], 0.8, 1); });
    switch (fx) {
      case 'fire': {
        // Meteoro
        const sx = x - dir * 130, sy = -30;
        this.act(impact, (p, t) => {
          const q = p ** 1.4, at = (u: number): [number, number] => [lerp(sx, x, u), lerp(sy, y - 12, u)], [mx, my] = at(q);
          this.lit.glow(mx, my, 60, pal[2], 0.9);
          this.comet(at, q, 13, 0.4, pal, t);
        });
        this.later(impact, () => {
          this.puffs(x, y - 22, 40, 16, pal, 0.85, 26);
          this.shockwave(x, y, wide * 2.2, pal, 14);
          this.decal('scorch', x, y, wide / 26, 9);
          this.act(1.1, (p) => { for (let i = 0; i < 9; i++) this.flame(x + (i - 4) * wide * 0.27, y + (i % 2) * 4 - 1, 7, 30 * (1 - p) * (0.7 + 0.5 * Math.sin(i * 2.4 + 1)), pal, i * 7); });
          this.burst(x, y - 16, 34, pal.slice(0, 3), 210, { gravity: 230, life: 1 });
        });
        break;
      }
      case 'holy':
        // Halo no céu e feixes que descem
        this.act(impact + 0.8, (p, t) => {
          const a = Math.min(1, p * 5, (1 - p) * 4), r = wide * 1.05;
          this.lit.ring(x, 46, r, r * 0.24, 3, pal[1], a);
          this.lit.ring(x, 46, r * 0.8, r * 0.19, 1.4, pal[2], a);
          for (let i = 0; i < 16; i++) { const v = (i / 16) * TAU + t * 0.9, c = Math.cos(v), s = Math.sin(v) * 0.24, k = i % 2 ? 1.12 : 1.26; this.lit.line(x + c * r * 1.03, 46 + s * r * 1.03, x + c * r * k, 46 + s * r * k, 2.4, pal[1], a, 0.4); }
        });
        this.later(impact, () => { this.shockwave(x, y, wide * 2, pal, 6); for (let i = 0; i < 30; i++) this.spawn({ x: x + rand(-wide, wide), y: rand(40, y), vy: rand(8, 26), life: rand(0.8, 1.8), size: pick([1, 2]), wobble: 16 }, pick(pal.slice(0, 3))); });
        break;
      case 'dark':
        // Eclipse
        this.act(impact + 0.75, (p, t) => {
          const k = smooth(p * 3.4) * (1 - smooth((p - 0.82) * 5.6)), r = 27 * k, cy = 62;
          this.lit.glow(x, cy, r * 3.4, pal[2], 0.95);
          for (let i = 0; i < 18; i++) { const v = (i / 18) * TAU + Math.sin(t * 2 + i) * 0.1, l = r * (1.25 + 0.4 * Math.abs(Math.sin(t * 7 + i * 1.7))), c = Math.cos(v), s = Math.sin(v); this.ink.tri(x + c * l, cy + s * l, x + Math.cos(v + 0.17) * r, cy + Math.sin(v + 0.17) * r, x + Math.cos(v - 0.17) * r, cy + Math.sin(v - 0.17) * r, pal[i % 2 ? 1 : 2]); }
          this.ink.disc(x, cy, r * 1.08, pal[0]);
          this.ink.disc(x, cy, r, pal[4]);
        });
        this.later(impact, () => { for (const t of foes) this.lightning(x, 78, t.x, t.y - t.height * 0.5, pal, 0.34); this.shockwave(x, y, wide * 2.1, pal, 10); this.decal('void', x, y, wide / 28, 7); });
        break;
      case 'blade': {
        // Espada espectral que desce sobre o alvo
        this.act(impact + 0.55, (p, t) => {
          const u = t / impact, down = u < 1 ? (u < 0.55 ? 0 : ((u - 0.55) / 0.45) ** 2.4) : 1, a = Math.min(1, u * 3) * (u > 1 ? 1 - ((p - impact / (impact + 0.55)) / (0.55 / (impact + 0.55))) ** 2 : 1);
          const tipY = lerp(74, y + 2, down), w = 8, h = 78, { ink } = this;
          this.lit.beam(x, tipY - h - 26, tipY, w * 3.6, LIGHT.blade, 0.75 * a);
          ink.quad(x - w - 1, tipY - h, x + w + 1, tipY - h, x + w + 1, tipY - 12, x - w - 1, tipY - 12, pal[4], a); ink.tri(x - w - 1, tipY - 12, x + w + 1, tipY - 12, x, tipY + 2, pal[4], a);
          ink.quad(x - w, tipY - h, x, tipY - h, x, tipY, x - w, tipY - 12, pal[1], a);
          ink.quad(x, tipY - h, x + w, tipY - h, x + w, tipY - 12, x, tipY, pal[3], a);
          ink.rect(x - w, tipY - h, 1, h - 12, pal[0], a); ink.rect(x - 2, tipY - h, 4, h - 20, pal[2], a); ink.rect(x - 1, tipY - h, 1, h - 20, pal[0], a);
          for (let i = 0; i < 5; i++) ink.rect(x - 1, tipY - h + 8 + i * 9, 2, 4, i / 5 < u ? 0xffe08a : pal[3], a);
          ink.rect(x - 21, tipY - h - 7, 42, 8, pal[4], a); ink.rect(x - 20, tipY - h - 6, 40, 6, 0x7c6434, a); ink.rect(x - 20, tipY - h - 6, 40, 2, 0xe8c878, a);
          ink.rect(x - 3, tipY - h - 26, 6, 20, 0x3a2a26, a); ink.disc(x, tipY - h - 28, 5, pal[4], a); ink.disc(x, tipY - h - 28, 4, 0xe8c878, a);
        });
        this.later(impact, () => { this.shockwave(x, y, wide * 2.4, pal, 20); this.decal('crack', x, y, 1.5, 9, 0.9); this.burst(x, y - 4, 30, pal.slice(0, 3), 200, { gravity: 320, floor: y + 4 }); });
        break;
      }
      case 'blood':
        for (let i = 0; i < 3; i++) this.later(impact - 0.1 + i * 0.09, () => { this.crescent(x, y - 42, wide * 1.15, i % 2 ? -dir : dir, i * 0.3 - 0.4, FX.blood, 0.42, 0.42, 0.62); L.jolt(3, dir * (i % 2 ? -2 : 2)); });
        this.later(impact, () => { for (const t of foes) this.bleed(t.x, t.y - t.height * 0.5, t.y, dir, 14, 150); this.decal('blood', x, y, wide / 26, 9); });
        break;
      case 'arrow':
        for (let i = 0; i < 20; i++) {
          const t = foes[i % foes.length], tx = t.x + rand(-24, 24), ty = t.y + rand(-4, 5), lag = i * 0.028;
          this.later(Math.max(0, impact - 0.24 + lag), () => this.shoot([tx - dir * 95, ty - 210], [tx, ty], 0.2, pal, i % 4 === 0, 0));
          this.later(impact - 0.04 + lag, () => {
            const lean = dir > 0 ? 1.14 : Math.PI - 1.14;
            this.act(2.2, (p) => this.arrow(tx, ty, lean, 14, pal, p > 0.75 ? (1 - p) * 4 : 1, true));
            this.burst(tx, ty, 3, [0x8a7c74, 0x5e5450], 50, { floor: ty + 2 }, false);
          });
        }
        break;
      case 'poison':
        this.later(impact, () => {
          for (const [o, d] of [[-0.62, 0], [0.62, 0.06], [0, 0.12]]) this.later(d, () => this.puffs(x + o * wide, y - 14, wide * 0.42, 9, FUME, 1.3, 24, 0.62));
          this.decal('slime', x, y, wide / 24, 8);
          // Caveira que se forma na névoa
          this.act(1.15, (p) => { const s = 4, a = Math.min(1, p * 5, (1 - p) * 2.4), sy = y - 128 - p * 14; this.lit.glow(x, sy + 17, 48, pal[2], 0.7 * a); this.ink.glyph(SKULL, Math.round(x - 18) + 1, Math.round(sy) + 2, [pal[3], pal[4]], s, a); this.ink.glyph(SKULL, Math.round(x - 18), Math.round(sy), [pal[1], pal[4]], s, a); });
        });
        break;
      case 'bone':
        // Fileira de espinhos que avança sob os inimigos
        for (let i = 0; i < 11; i++) {
          const bx = x - dir * wide * 1.1 + dir * wide * 0.22 * i, h = rand(34, 62), lean = dir * rand(2, 13), by = y + rand(-5, 5);
          this.later(impact - 0.12 + i * 0.03, () => {
            this.act(0.95, (p) => this.spike(bx, by, 5, h * Math.min(1, p * 9) * (1 - smooth((p - 0.7) * 3.4)), lean, pal));
            this.burst(bx, by, 5, [pal[2], pal[3]], 80, { floor: by + 2 }, false);
          });
        }
        this.later(impact, () => this.decal('crack', x, y, wide / 26, 8));
        break;
      case 'frost':
        // Cristais enormes que brotam em leque e racham
        for (let i = 0; i < 9; i++) {
          const o = i - 4, bx = x + o * wide * 0.27, by = y + (i % 2) * 5 - 2, h = 96 - Math.abs(o) * 13 + rand(-8, 8);
          this.later(impact - 0.1 + Math.abs(o) * 0.035, () => {
            this.act(1.25, (p) => this.crystal(bx, by, 8, h * Math.min(1, p * 8), o * 7, pal, 1 - smooth((p - 0.72) * 3.6)));
            this.burst(bx, by - 10, 6, pal.slice(0, 3), 120, { gravity: 200, floor: by + 2 });
          });
        }
        this.later(impact, () => { this.shockwave(x, y, wide * 2.3, pal, 14); this.puffs(x, y - 6, wide * 0.5, 12, [pal[0], pal[0], pal[1], pal[2], pal[3]], 1, 10, 0.5); });
        this.later(impact + 0.9, () => this.burst(x, y - 40, 40, pal.slice(0, 3), 170, { gravity: 260, floor: y + 4, life: 0.9 }));
        break;
      case 'storm':
        // Coluna de raios que se repete sobre cada alvo
        for (let i = 0; i < 9; i++) this.later(Math.max(0, impact - 0.16 + i * 0.07), () => { const t = foes[i % foes.length], tx = t.x + rand(-12, 12); this.lightning(tx + rand(-50, 50), -6, tx, t.y, pal, 0.26); this.light(tx, t.y - 30, 110, LIGHT.storm, 0.16, 0.8); if (i % 3 === 0) L.jolt(3, dir * 2); });
        this.later(impact, () => { this.shockwave(x, y, wide * 2.4, pal, 8); this.decal('scorch', x, y, wide / 28, 8); this.burst(x, y - 10, 34, pal.slice(0, 3), 240, { gravity: 120, life: 0.7 }); });
    }
  }

  /** Efeito ofensivo sobre um alvo. `level`: 0 reação, 1 habilidade, 2 suprema. `crowd`: quantos são atingidos juntos, para a luz não estourar. */
  strike(fx: SkillFx, t: Spot, dir: 1 | -1, level: 0 | 1 | 2, crowd = 1) {
    const pal = FX[fx], L = this.lens, { x } = t, y = t.y - t.height * 0.5, full = level > 0;
    const s = t.size * (full ? 1 : 0.6), hot = pal.slice(0, 3);
    this.star(x, y, 13 * s, pal, 0.16, rand(-0.5, 0.5));
    if (full) this.light(x, y, 78 * t.size, LIGHT[fx], 0.55, 0.9 / Math.sqrt(crowd));
    switch (fx) {
      case 'fire': {
        const h = full ? 78 : 26, seed = rand(0, 50);
        this.act(full ? 0.62 : 0.4, (p) => {
          const k = smooth(p * 7) * (1 - smooth((p - 0.35) * 1.55));
          for (const [o, f] of full ? [[-9, 0.55], [9, 0.62], [0, 1]] : [[0, 1]]) this.flame(x + o * s, t.y + 2, 11 * s * (0.4 + 0.6 * k), h * s * f * k, pal, seed + o);
          this.lit.beam(x, t.y - h * s * k, t.y, 24 * s, pal[2], 0.45);
        });
        if (full) { this.puffs(x, y + 4, 15 * s, 8, pal, 0.5, 20); this.decal('scorch', x, t.y + 1, 0.75 * t.size, 6); L.jolt(2.2); }
        for (let i = 0; i < (full ? 20 : 7); i++) this.spawn({ x: x + rand(-10, 10) * s, y: t.y - rand(0, 14), vx: rand(-26, 26), vy: rand(-130, -30), gravity: -20, life: rand(0.3, 1), size: pick([1, 1, 2]), wobble: 14 }, pick(hot));
        break;
      }
      case 'holy':
        this.act(full ? 0.7 : 0.4, (p) => {
          const w = (full ? (crowd > 2 ? 8 : 11) : 6) * s * (1 - smooth((p - 0.25) * 1.33)), top = full ? 0 : t.y - 80, end = lerp(top, t.y + 2, smooth(p * 7));
          this.lit.beam(x, top, end, w * 2.6, LIGHT.holy, 0.9 / Math.sqrt(crowd));
          this.ink.rect(x - w * 0.5, top, w, end - top, pal[1], 0.75);
          this.ink.rect(x - w * 0.2, top, w * 0.4, end - top, pal[0]);
          this.floor.glow(x, t.y, w * 4, LIGHT.holy, 1 / Math.sqrt(crowd), w * 1.2);
        });
        if (full) { this.runes(x, t.y, 22 * t.size, pal, 0.75); L.jolt(1.5); }
        for (let i = 0; i < (full ? 16 : 5); i++) this.spawn({ x: x + rand(-13, 13) * s, y: t.y - rand(0, 40), vy: rand(-46, -14), life: rand(0.5, 1.3), size: pick([1, 1, 2]), wobble: 10 }, pick(hot));
        break;
      case 'dark':
        // Implode, engole a luz e estoura.
        this.act(full ? 0.62 : 0.4, (p, time) => {
          const r = 13.5 * s * (p < 0.62 ? smooth(p * 2.4) : 1 - smooth((p - 0.62) * 2.7));
          if (full) for (let i = 0; i < 5; i++) {
            const a0 = (i / 5) * TAU + 0.3, rise = Math.sin(Math.PI * clamp(p * 1.15)) * 30 * s;
            let px = x + Math.cos(a0) * 21 * s, py = t.y + Math.sin(a0) * 5;
            for (let k = 1; k <= 5; k++) { const u = k / 5, nx = x + Math.cos(a0) * 21 * s * (1 - u * u * 0.8) + Math.sin(time * 9 + i * 2 + u * 4) * 3 * u, ny = t.y + Math.sin(a0) * 5 - rise * u; this.ink.line(px, py, nx, ny, 6 * (1.15 - u), pal[2], 1, 6 * (0.95 - u)); this.ink.line(px, py, nx, ny, 3.4 * (1.15 - u), pal[4], 1, 3.4 * (0.95 - u)); px = nx; py = ny; }
          }
          this.lit.glow(x, y, r * 2.8, pal[2], 0.9);
          this.ink.disc(x, y, r * 1.16, pal[1]);
          this.ink.disc(x, y, r, pal[4]);
          for (let i = 0; i < 3; i++) this.ink.ring(x, y, r * (0.8 - i * 0.2), r * (0.8 - i * 0.2) * 0.7, 1.1, pal[2 - (i % 2)], 1, time * 13 + i * 2, time * 13 + i * 2 + 2.3);
        });
        for (let i = 0; i < (full ? 16 : 5); i++) { const a = rand(0, TAU), r = rand(24, 40) * s; this.spawn({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3.4, vy: -Math.sin(a) * r * 3.4, life: 0.28, size: pick([1, 2]) }, pick(hot)); }
        this.later(0.36, () => { this.ring(x, y, 3, 32 * s, pal[1], 0.3, 1); this.burst(x, y, full ? 18 : 6, hot, 120, { gravity: 0 }); });
        if (full) { this.decal('void', x, t.y + 1, 0.7 * t.size, 5); L.jolt(1.8); }
        break;
      case 'poison':
        this.puffs(x, y + 6, (full ? 17 : 9) * s, full ? 11 : 5, FUME, full ? 1 : 0.6, 16, 0.68);
        for (let i = 0; i < (full ? 12 : 5); i++) this.spawn({ x: x + rand(-17, 17) * s, y: t.y - rand(0, t.height * 0.7), vy: rand(-26, -8), life: rand(0.6, 1.4), size: pick([1, 2, 2]), wobble: 12 }, pick(pal.slice(0, 2)));
        if (full) this.decal('slime', x, t.y + 1, 0.65 * t.size, 6);
        break;
      case 'bone': {
        const n = full ? 5 : 2;
        for (let i = 0; i < n; i++) {
          const o = n > 2 ? i - 2 : i * 2 - 1, bx = x + o * 7 * s, h = (full ? 44 - Math.abs(o) * 8 : 24) * s, by = t.y + (i % 2 ? 3 : 0);
          this.act(0.62, (p) => this.spike(bx, by, 3.6 * s, h * Math.min(1, p * 8) * (1 - smooth((p - 0.62) * 2.7)), o * 3.4, pal));
        }
        this.burst(x, t.y - 3, full ? 14 : 5, [pal[1], pal[2], pal[3]], 95, { gravity: 260, floor: t.y + 3, life: 0.9 }, false);
        if (full) { this.decal('crack', x, t.y + 1, 0.65 * t.size, 6, 0.8); L.jolt(2); }
        break;
      }
      case 'blood':
        this.crescent(x, y, 27 * s, dir, rand(-0.4, 0.2), pal, 0.5, 0.32);
        if (full) this.later(0.09, () => this.crescent(x, y, 23 * s, -dir, 0.3, pal, 0.4, 0.3));
        this.bleed(x, y, t.y, dir, full ? 20 : 7, 120);
        if (full) { this.decal('blood', x + dir * 9, t.y + 1, 0.7 * t.size, 8); L.jolt(1.8, dir * 2); }
        break;
      case 'blade':
        this.crescent(x, y, 32 * s, dir, -0.2, pal, 0.3, 0.26);
        if (full) this.later(0.08, () => { this.crescent(x, y, 28 * s, -dir, 0.25, pal, 0.3, 0.26); this.cut(x, y, 62 * s, 0.5 * dir + (dir < 0 ? Math.PI : 0), pal, 4, 0.24); });
        this.burst(x, y, full ? 14 : 5, hot, 160, { gravity: 240 });
        if (full) L.jolt(2.4, dir * 2);
        break;
      case 'arrow':
        this.cut(x, y, 30 * s, dir < 0 ? Math.PI - 0.12 : 0.12, pal, 3);
        this.ring(x, y, 2, 20 * s, pal[1], 0.25, 1, 2);
        this.bleed(x, y, t.y, dir, full ? 9 : 3, 130);
        if (full) L.jolt(1.6, dir * 2);
        break;
      case 'frost': {
        const n = full ? 5 : 2;
        for (let i = 0; i < n; i++) { const o = n > 2 ? i - 2 : i * 2 - 1, bx = x + o * 7 * s, h = (full ? 46 - Math.abs(o) * 9 : 22) * s, by = t.y + (i % 2 ? 3 : 0); this.act(0.72, (p) => this.crystal(bx, by, 4.4 * s, h * Math.min(1, p * 9), o * 4, pal, 1 - smooth((p - 0.6) * 2.5))); }
        this.burst(x, y, full ? 16 : 5, hot, 120, { gravity: 200, floor: t.y + 3, life: 0.8 });
        this.puffs(x, t.y - 4, 10 * s, 5, [pal[0], pal[0], pal[1], pal[2], pal[3]], 0.6, 8, 0.45);
        if (full) L.jolt(1.8);
        break;
      }
      case 'storm':
        this.lightning(x + rand(-34, 34) * s, full ? -4 : t.y - t.height * 1.5, x, t.y - t.height * 0.3, pal, full ? 0.3 : 0.2);
        if (full) this.later(0.1, () => { this.lightning(x - dir * 30, 0, x + rand(-6, 6), t.y, pal, 0.24); L.jolt(1.6); });
        this.burst(x, y, full ? 18 : 6, hot, 190, { gravity: 60, life: 0.4 });
        if (full) { this.decal('scorch', x, t.y + 1, 0.6 * t.size, 5); L.jolt(2.2); }
    }
  }

  /** Cristal de gelo facetado que nasce do chão. */
  private crystal(x: number, y: number, w: number, h: number, lean: number, pal: Palette, alpha: number) {
    if (h < 2 || alpha <= 0) return;
    const { ink } = this, tx = x + lean, ty = y - h, sx = x + lean * 0.66, sy = y - h * 0.72;
    ink.quad(x - w * 0.7 - 1, y + 1, x + w * 0.7 + 1, y + 1, sx + w + 1, sy, sx - w - 1, sy, pal[3], alpha); ink.tri(sx - w - 1, sy, sx + w + 1, sy, tx, ty - 2, pal[3], alpha);
    ink.quad(x - w * 0.7, y, x, y + 1, sx, sy + 2, sx - w, sy, pal[1], alpha); ink.quad(x, y + 1, x + w * 0.7, y, sx + w, sy, sx, sy + 2, pal[2], alpha);
    ink.tri(sx - w, sy, sx, sy + 2, tx, ty, pal[0], alpha); ink.tri(sx, sy + 2, sx + w, sy, tx, ty, pal[1], alpha);
    this.lit.glow(sx, y - h * 0.5, w * 3, pal[2], 0.35 * alpha, h * 0.6);
  }

  /** Efeito benigno sobre um aliado: escudo, cura ou bênção. */
  bless(fx: SkillFx, t: Spot, kinds: { shield: boolean; heal: boolean; buff: boolean }, level: 0 | 1 | 2) {
    const pal = FX[fx], { x } = t, s = t.size, full = level > 0, w = 15 * s;
    if (full) { this.light(x, t.y - t.height * 0.4, 56 * s, LIGHT[fx], 0.7, 0.6); this.ring(x, t.y, 5, 25 * s, pal[1], 0.5, 0.3, 3); }
    if (kinds.shield) this.act(full ? 0.55 : 0.4, (p) => {
      // Placas que se fecham em volta do corpo
      const k = 1 + (1 - smooth(p * 3)) * 0.7, a = 1 - smooth((p - 0.55) * 2.3), cy = t.y - t.height * 0.5, ry = t.height * 0.62 * k, rx = w * 1.45 * k;
      for (let i = 0; i < 6; i++) { const v = (i / 6) * TAU + 0.3; this.ink.ring(x, cy, rx, ry, 2.6, pal[1], a, v, v + 0.8); this.ink.ring(x, cy, rx - 1, ry - 1, 1, pal[0], a, v + 0.1, v + 0.5); }
      this.lit.glow(x, cy, rx * 1.3, pal[2], 0.5 * a, ry * 1.2);
    }, t);
    if (kinds.heal) for (let i = 0; i < (full ? 6 : 3); i++) {
      const ox = rand(-w, w), oy = rand(0, t.height * 0.5), wait = rand(0, 0.3), big = Math.random() < 0.4;
      this.act(1, (p) => {
        const q = clamp((p - wait) / 0.7), a = Math.sin(q * Math.PI) * 1.5, cx = Math.round(x + ox), cy = Math.round(t.y - oy - 6 - q * 26), l = big ? 3 : 2;
        if (q <= 0 || q >= 1) return;
        this.ink.rect(cx - l, cy, l * 2 + 1, 1, pal[big ? 0 : 1], a); this.ink.rect(cx, cy - l, 1, l * 2 + 1, pal[big ? 0 : 1], a);
        if (big) { this.ink.rect(cx - 1, cy - 1, 3, 3, pal[0], a); this.lit.glow(cx, cy, 9, pal[2], a * 0.6); }
      }, t);
    }
    if (kinds.buff) {
      const bars = Array.from({ length: full ? 9 : 4 }, () => [rand(-1, 1), rand(0, 0.45), rand(14, 34)]);
      this.act(full ? 0.8 : 0.5, (p) => { for (const [o, wait, h] of bars) {
        const q = clamp((p - wait) / 0.55), cx = Math.round(x + o * w * 1.1), top = t.y - q * t.height * 0.95, len = h * s * Math.sin(q * Math.PI);
        if (q <= 0 || q >= 1) continue;
        // Fio de luz que afina para cima e para baixo
        this.lit.line(cx, top + len * 0.35, cx, top, 0.2, pal[2], 1, 4); this.lit.line(cx, top, cx, top - len * 0.65, 4, pal[2], 1, 0.2);
        this.ink.line(cx, top + len * 0.2, cx, top - len * 0.4, 1.5, pal[1], 0.9, 0.3);
      } }, t);
    }
    for (let i = 0; i < (full ? 9 : 3); i++) this.spawn({ x: x + rand(-w, w), y: t.y - rand(0, 20), vy: rand(-48, -16), life: rand(0.5, 1.1), size: pick([1, 1, 2]), wobble: 8 }, pick(pal.slice(0, 3)));
  }

  /** Cinzas que voltam ao corpo de quem é reerguido. */
  revive(fx: SkillFx, t: Spot, delay: number) {
    const pal = FX[fx];
    this.lens.dim(0.4, delay + 0.5);
    this.runes(t.x, t.y, 32 * t.size, pal, delay + 0.7);
    for (let i = 0; i < 54; i++) this.later(rand(0, delay * 0.75), () => {
      const a = rand(0, TAU), r = rand(30, 78), life = rand(0.3, 0.5), y = t.y - rand(4, t.height), x = t.x + rand(-8, 8);
      this.spawn({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, vx: (-Math.cos(a) * r) / life, vy: (-Math.sin(a) * r * 0.6) / life, life, size: pick([1, 2]) }, pick([pal[0], pal[1], pal[2], 0x9a8a80]));
    });
    this.later(delay, () => {
      this.strikePillar(t, pal);
      this.shockwave(t.x, t.y, 80, pal, 10);
      this.lens.flash(pal[1], 0.3);
      this.lens.jolt(3);
    });
  }

  private strikePillar(t: Spot, pal: Palette) {
    const { x } = t;
    this.light(x, t.y - 40, 130, pal[2], 1.1, 1);
    this.act(1, (p) => {
      const w = 15 * t.size * (1 - smooth(p)) + 0.5;
      this.lit.beam(x, 0, t.y, w * 3.4, pal[2], 0.9 * (1 - p));
      this.lit.beam(x, 0, t.y, w, pal[0], 1 - p);
    });
    for (let i = 0; i < 22; i++) this.spawn({ x: x + rand(-16, 16), y: t.y - rand(0, 60), vy: rand(-70, -20), life: rand(0.6, 1.4), size: pick([1, 2]), wobble: 12 }, pick(pal.slice(0, 3)));
  }

  /** O chefe entra na segunda fase. */
  wrath(t: Spot, pal: Palette) {
    const { x, y } = t, cy = y - t.height * 0.5, L = this.lens;
    const blaze: Palette = [pal[0], pal[1], pal[2], mix(pal[2], pal[3], 0.6), pal[4]];
    L.dim(0.72, 1.7);
    L.focus(x, 0.1);
    for (let i = 0; i < 40; i++) { const a = rand(0, TAU), r = rand(50, 120), life = rand(0.25, 0.42); this.spawn({ x: x + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.8, vx: (-Math.cos(a) * r) / life, vy: (-Math.sin(a) * r * 0.8) / life, life, size: pick([1, 1, 2]) }, pick(pal.slice(1, 3))); }
    this.light(x, cy, 130, pal[2], 2, 1);
    this.later(0.3, () => {
      L.flash(pal[1], 0.6);
      L.jolt(9);
      L.stop(0.13);
      this.light(x, cy, 230, pal[2], 1.1, 1);
      this.shockwave(x, y, 330, pal, 34);
      this.later(0.13, () => this.shockwave(x, y, 230, pal, 12));
      this.ring(x, cy, 10, 190, pal[1], 0.6, 0.95, 13);
      this.later(0.08, () => this.ring(x, cy, 10, 150, pal[2], 0.6, 0.95, 8));
      this.decal('crack', x, y, 2.4, 14, 0.95);
      // Labaredas da cor do chefe sobem à volta dele
      this.act(1.25, (p) => { const k = Math.min(1, p * 9) * (1 - smooth((p - 0.3) * 1.45)); for (const i of [-3, 3, -2, 2, -1, 1]) this.flame(x + i * 14, y + 3 - Math.abs(i), 11, (118 - Math.abs(i) * 24) * k, blaze, i * 5); });
      // Pedras arrancadas do chão, suspensas por um instante
      for (let i = 0; i < 26; i++) this.spawn({ x: x + rand(-95, 95), y: y + rand(-6, 6), vx: rand(-12, 12), vy: rand(-105, -40), gravity: 62, floor: y + 5, life: rand(1.2, 2.4), size: pick([2, 2, 3, 4]) }, pick([0x4a4246, 0x2c262c, 0x6a6064]), false);
      this.burst(x, cy, 40, pal.slice(0, 3), 260, { gravity: 40, life: 0.9 });
    });
  }

  /** Presságio da entrada de um chefe, chamado a cada quadro até ele tocar o campo. */
  omen(kind: EntranceKind, t: Spot & { air: number }, pal: Palette, dt: number) {
    const { x, y } = t, { floor, lit } = this, w = 34 * t.size;
    if (kind === 'throne') {
      // Cinzas antigas escorrem do corpo ajoelhado
      if (Math.random() < dt * 30) this.spawn({ x: x + rand(-w, w) * 0.7, y: y - rand(10, t.height * 0.7), vx: rand(-8, 4), vy: rand(4, 16), gravity: 30, floor: y + 3, life: rand(0.6, 1.4) }, pick([0x8a7c74, 0x5e5450]), false);
    } else if (kind === 'mire') {
      floor.glow(x, y, w * 1.7, pal[2], 0.55 + Math.sin(this.time * 11) * 0.12, w * 0.45);
      if (Math.random() < dt * 34) {
        const bx = x + rand(-w, w), by = y + rand(-6, 6), r = rand(1.5, 4.5);
        this.act(0.45, (p) => { if (p < 0.75) { this.ink.disc(bx, by - p * 5, r * p * 1.33 + 0.8, 0x141a10); this.ink.disc(bx, by - p * 5, r * p * 1.33, 0x4e5c30); this.ink.rect(Math.round(bx - r * 0.4), Math.round(by - p * 5 - r * 0.4), 1, 1, 0xe0f0a0); } else this.ink.ring(bx, by - 4, r * 1.7, r, 0.9, 0x8a9a50, 0.8); });
      }
    } else if (kind === 'descent') {
      const a = clamp(1 - t.air / 230);
      lit.beam(x, 0, y, w * 2, pal[2], 0.34 * a); lit.beam(x, 0, y, w * 0.8, pal[1], 0.3 * a);
      floor.glow(x, y, w * 2, pal[1], 0.7 * a, w * 0.5);
      if (Math.random() < dt * 26) this.spawn({ x: x + rand(-w, w) * 1.4, y: y - t.air - rand(0, t.height), vx: rand(-10, 6), vy: rand(14, 34), life: rand(1.4, 2.8), size: pick([1, 2, 2]), wobble: 26, floor: y + 5 }, pick([0xf4f6ff, 0xc8d8f4, 0x8aa4d8]), false);
    } else if (kind === 'blizzard') {
      // A nevasca fecha em volta dele
      floor.glow(x, y, w * 2, pal[1], 0.4, w * 0.5);
      for (let n = dt * 170; n > Math.random(); n--) this.spawn({ x: x + rand(20, 190), y: y - rand(-4, t.height * 1.3), vx: rand(-260, -150), vy: rand(-12, 26), life: rand(0.5, 1), size: pick([1, 2, 2, 3]), wobble: 10 }, pick([0xffffff, 0xe0f0ff, 0xa8c8e8]), false);
      if (Math.random() < dt * 9) this.puffs(x + rand(-w, w) * 1.3, y - rand(0, t.height), 16, 4, [0xffffff, 0xf0f8ff, 0xd0e4f4, 0x9cb8d4, 0x6c88a8], 0.7, 8, 0.5);
    } else if (kind === 'pounce') {
      // Dois olhos no escuro, à espera
      const ex = x + 6, ey = y - t.height * 0.7, blink = (this.time % 1.1) > 0.1;
      if (t.air < 2 && blink) for (const o of [0, 9]) { lit.glow(ex + o, ey, 8, pal[2], 0.9); this.ink.rect(Math.round(ex + o), Math.round(ey), 3, 1, pal[1]); }
      if (Math.random() < dt * 20) this.spawn({ x: x + rand(-60, 60), y: y - rand(60, 170), vx: rand(-30, -6), vy: rand(16, 34), floor: y + rand(0, 6), life: rand(1, 2), size: pick([1, 2]), wobble: 24 }, pick([0xc02c3c, 0x8a1c30, 0xe8584c]), false);
    } else if (kind === 'assemble') {
      // Ossos de todo lado voltam ao corpo
      floor.glow(x, y, w * 1.6, pal[2], 0.5, w * 0.4);
      for (let n = dt * 90; n > Math.random(); n--) { const a = rand(0, TAU), r = rand(70, 170), life = rand(0.35, 0.6), ty = y - rand(6, t.height * 0.8); this.spawn({ x: x + Math.cos(a) * r, y: Math.min(y + 4, ty + Math.sin(a) * r * 0.6), vx: (-Math.cos(a) * r) / life, vy: (-Math.sin(a) * r * 0.6) / life, life, size: pick([2, 2, 3, 4]) }, pick([0xe8dcc0, 0xb8a888, 0x847660]), false); }
      if (Math.random() < dt * 7) { const bx = x + rand(-w, w) * 1.4; this.act(0.7, (p) => this.spike(bx, y + 2, 4, 26 * Math.sin(p * Math.PI), rand(-1, 1), FX.bone)); }
    } else if (kind === 'kindle') {
      // Uma pira que cresce até esconder quem está dentro
      const k = clamp(this.time % 1 * 0.2 + 0.8);
      floor.glow(x, y, w * 2.4, pal[2], 0.7 * k, w * 0.6);
      for (const o of [-2, 2, -1, 1, 0]) this.flame(x + o * 13, y + 3 - Math.abs(o), 12, (t.height * 0.95 - Math.abs(o) * 22) * k, FX.fire, o * 5, 0.9);
      for (let n = dt * 60; n > Math.random(); n--) this.spawn({ x: x + rand(-w, w), y: y - rand(0, 30), vx: rand(-14, 14), vy: rand(-150, -60), life: rand(0.5, 1.2), size: pick([1, 1, 2]), wobble: 16 }, pick(FX.fire.slice(0, 3)));
    } else if (t.air < 249) {
      const cy = y - t.air - t.height * 0.5;
      this.light(x, cy, 150, pal[2], 0.12, 1);
      for (let i = 0; i < 5; i++) this.flame(x + 14 + i * 13, cy - i * 28, 30 - i * 4, 46, FX.fire, i * 2, 0.9 - i * 0.13);
      for (let n = dt * 150; n > Math.random(); n--) this.spawn({ x: x + rand(-22, 30), y: cy + rand(-30, 30), vx: rand(20, 90), vy: rand(-150, -40), life: rand(0.4, 1), size: pick([1, 2, 3]) }, pick(FX.fire.slice(0, 3)));
    } else floor.glow(x - 110, y, w * 1.6, 0xff6a20, 0.4 + Math.sin(this.time * 14) * 0.12, w * 0.4);
  }

  /** O instante em que o chefe toca o campo. */
  landing(kind: EntranceKind, t: Spot, pal: Palette) {
    const { x, y } = t, L = this.lens;
    if (kind === 'throne') {
      L.jolt(3);
      for (let i = 0; i < 34; i++) this.spawn({ x: x + rand(-30, 30), y: y - rand(4, t.height), vx: rand(-40, 40), vy: rand(-14, 24), gravity: 80, floor: y + rand(0, 6), life: rand(0.7, 1.6), size: pick([1, 2, 2]) }, pick([0x8a7c74, 0x5e5450, 0xb8a898]), false);
      this.light(x, y - t.height * 0.7, 80, pal[2], 1, 0.7);
    } else if (kind === 'mire') {
      L.jolt(4);
      this.decal('slime', x, y, 1.7, 14, 0.9);
      this.shockwave(x, y, 110, pal, 0);
      for (let i = 0; i < 60; i++) this.spawn({ x: x + rand(-26, 26), y: y + rand(-4, 4), vx: rand(-90, 90), vy: rand(-230, -60), gravity: 380, floor: y + rand(-2, 12), life: rand(0.8, 1.8), size: pick([1, 2, 3, 3]) }, pick([0x2c3420, 0x4e5c30, 0x74863c, 0x1c2016]), false);
    } else if (kind === 'descent') {
      L.flash(pal[1], 0.3);
      this.runes(x, y, 62, pal, 1.8);
      this.shockwave(x, y, 170, pal, 14);
      this.light(x, y - 40, 140, pal[2], 0.8, 0.4);
      for (let i = 0; i < 30; i++) this.spawn({ x: x + rand(-20, 20), y: y - rand(30, t.height), vx: rand(-110, 110), vy: rand(-60, 10), gravity: 24, floor: y + rand(0, 8), life: rand(1.2, 2.6), size: pick([1, 2, 2]), wobble: 20 }, pick([0xf4f6ff, 0xc8d8f4, 0x8aa4d8]), false);
    } else if (kind === 'blizzard') {
      L.flash(0xe8f4ff, 0.5);
      L.jolt(5);
      for (let i = 0; i < 7; i++) { const o = i - 3, bx = x + o * 19; this.act(1.5, (p) => this.crystal(bx, y + 3 - Math.abs(o), 6, (62 - Math.abs(o) * 10) * Math.min(1, p * 8), o * 7, FX.frost, 1 - smooth((p - 0.6) * 2.5))); }
      this.shockwave(x, y, 210, FX.frost, 24);
      this.burst(x, y - 30, 50, FX.frost.slice(0, 3), 220, { gravity: 120, floor: y + 4, life: 1.1 });
    } else if (kind === 'pounce') {
      L.jolt(7);
      this.shockwave(x, y, 180, pal, 30);
      this.decal('crack', x, y, 1.6, 12, 0.9);
      this.thud(x, y, 2.4);
      for (let i = 0; i < 40; i++) this.spawn({ x: x + rand(-40, 40), y: y - rand(0, 12), vx: rand(-130, 130), vy: rand(-170, -50), gravity: 130, floor: y + rand(0, 7), life: rand(1, 2.2), size: pick([1, 2, 2]), wobble: 22 }, pick([0xc02c3c, 0x8a1c30, 0xe8584c]), false);
    } else if (kind === 'assemble') {
      L.jolt(4);
      this.shockwave(x, y, 160, FX.bone, 16);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, bx = x + Math.cos(a) * 46, by = y + Math.sin(a) * 9; this.act(1.1, (p) => this.spike(bx, by, 4, 34 * Math.min(1, p * 8) * (1 - smooth((p - 0.6) * 2.5)), Math.cos(a) * 12, FX.bone)); }
      this.light(x, y - 40, 120, pal[2], 0.8, 0.6);
    } else if (kind === 'kindle') {
      L.flash(0xfff0c0, 0.6);
      L.jolt(6);
      this.decal('scorch', x, y, 2.1, 14, 0.95);
      this.shockwave(x, y, 280, FX.holy, 20);
      this.ring(x, y - t.height * 0.5, 10, 150, FX.fire[1], 0.6, 0.95, 9);
      this.light(x, y - 50, 220, FX.fire[2], 1, 0.8);
      this.burst(x, y - 40, 60, FX.fire.slice(0, 3), 280, { gravity: -20, life: 1.1 });
    } else {
      L.flash(pal[1], 0.55);
      L.jolt(9);
      this.decal('scorch', x, y, 2, 14, 0.95);
      this.decal('crack', x, y, 1.8, 14, 0.95);
      this.shockwave(x, y, 300, pal, 40);
      this.puffs(x, y - 14, 44, 16, FX.fire, 0.5, 16);
      this.light(x, y - 40, 230, pal[2], 0.9, 0.8);
      this.burst(x, y - 8, 60, FX.fire.slice(0, 3), 300, { gravity: 340, floor: y + 5, life: 1.1 });
    }
  }

  /** Quem salta cai pesado. */
  thud(x: number, y: number, size: number) {
    this.ring(x, y, 4, 34 * size, 0xd8c8b0, 0.32, 0.26, 3);
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; this.spawn({ x: x + side * rand(2, 12), y: y + rand(-2, 3), vx: side * rand(20, 80) * size, vy: rand(-30, -6), gravity: 50, life: rand(0.3, 0.7), size: pick([1, 2, 2]) }, pick([0x8a7c74, 0x5e5450, 0x3e3638]), false); }
  }

  /** O chefe ergue a arma: a cena é dele. */
  arrive(t: Spot, pal: Palette) {
    this.lens.jolt(5);
    this.lens.focus(t.x, 0.035);
    this.shockwave(t.x, t.y, 150, pal, 30);
    this.decal('crack', t.x, t.y, 1.4, 12, 0.8);
    this.light(t.x, t.y - t.height * 0.5, 120, pal[2], 0.8, 0.4);
  }

  /** A queda de um chefe: a luz escapa pelas rachaduras até ele estourar em cinzas. */
  downfall(t: Spot, pal: Palette) {
    const { x, y } = t, cy = y - t.height * 0.32, L = this.lens;
    L.dim(0.6, 1.6);
    L.focus(x, 0.08);
    L.flash(0xffffff, 0.5);
    L.jolt(7);
    L.stop(0.15);
    const rays = Array.from({ length: 11 }, () => [rand(0, TAU), rand(0.05, 0.15), rand(0, 0.35)]);
    this.act(1.25, (p) => { for (const [a, w, wait] of rays) { const q = smooth((p - wait) * 3), l = 190 * q, k = (1 - smooth((p - 0.6) * 2.5)); this.lit.tri(x, cy, x + Math.cos(a - w) * l, cy + Math.sin(a - w) * l, x + Math.cos(a + w) * l, cy + Math.sin(a + w) * l, pal[1], 0.9 * k, 0); } this.lit.glow(x, cy, 26 * smooth(p * 3) * (1 - p), pal[0], 1); });
    this.light(x, cy, 190, pal[2], 1.4, 0.45);
    for (let i = 0; i < 6; i++) this.later(0.06 + i * 0.13, () => { this.puffs(x + rand(-26, 26), cy + rand(-34, 34), 13, 6, pal, 0.45, 6); L.jolt(2.4); });
    this.later(DOWNFALL, () => {
      L.flash(pal[1], 0.45);
      L.jolt(10);
      this.ring(x, cy, 8, 170, pal[1], 0.6, 0.95, 8);
      this.shockwave(x, y, 260, pal, 28);
      this.puffs(x, cy + 14, 30, 14, pal, 0.5, 22);
      this.decal('ash', x, y, 1.6, 9, 0.75);
      // Almas soltas sobem
      for (let i = 0; i < 26; i++) this.spawn({ x: x + rand(-34, 34), y: y - rand(0, t.height), vx: rand(-20, 8), vy: rand(-62, -22), life: rand(1, 2.4), size: pick([1, 2, 2, 3]), wobble: 22 }, pick(pal.slice(0, 2)));
    });
  }

  /** Coluna de luz de um item, na cor da raridade. */
  loot(x: number, y: number, color: number, rarity: number) {
    const pal = paletteOf(color), h = 54 + rarity * 34, w0 = 2 + rarity * 1.3;
    this.act(1.3 + rarity * 0.25, (p, t) => {
      const w = w0 * (1 - p) * (1 + Math.sin(t * 24) * 0.12) + 0.4, a = Math.min(1, p * 8) * (1 - p);
      for (let i = 0; i < 7; i++) this.lit.beam(x, y - (h * (i + 1)) / 7, y - (h * i) / 7, w * 3.2, color, a * (1 - i / 7));
      this.ink.rect(x - w * 0.5, y - h * 0.8 * smooth(p * 6), w, h * 0.8 * smooth(p * 6), pal[1], a * 0.9);
      this.floor.glow(x, y, w * 8, color, a, w * 2.4);
    });
    if (rarity >= 3) this.runes(x, y, 18 + rarity * 4, pal, 1.3);
    this.light(x, y - 14, 40 + rarity * 16, color, 1.1, 0.5 + rarity * 0.12);
    this.ring(x, y, 3, 16 + rarity * 8, color, 0.7);
    this.burst(x, y - 6, 6 + rarity * 7, [color, 0xffffff], 70, { gravity: -30, life: 1 });
  }

  // ---------- Condições persistentes ----------

  /** Chamado a cada quadro: `phase` tira os personagens do mesmo compasso. */
  aura(t: Spot, kinds: ReadonlySet<StatusKind>, shield: number, phase: number, dt: number) {
    const { ink, lit, floor } = this, time = this.time + phase, { x, y, height: h } = t, s = t.size, w = 11 * s;
    const loop = (rate: number, i: number) => (time * rate + i * 0.37) % 1;
    if (kinds.has('burn')) {
      for (let i = 0; i < 3; i++) this.flame(x + (i - 1) * w * 0.75, y - h * [0.12, 0.42, 0.2][i], 2.6 * s, (8 + Math.sin(time * 7 + i * 2) * 2) * s, FX.fire, phase + i * 3, 0.92);
      if (Math.random() < dt * 6) this.spawn({ x: x + rand(-w, w), y: y - rand(0, h * 0.7), vy: rand(-46, -20), life: rand(0.3, 0.7), wobble: 14 }, pick(FX.fire.slice(1, 3)));
    }
    if (kinds.has('poison')) for (let i = 0; i < 4; i++) {
      const u = loop(0.6, i), bx = x + Math.sin(i * 2.4 + phase) * w * 1.1 + Math.sin(time * 3 + i) * 1.5, by = y - h * (0.15 + u * 0.85), r = (1.2 + (i % 2) * 0.9) * s;
      if (u > 0.88) { ink.ring(bx, by, r * 1.9, r * 1.9, 0.9, FX.poison[1], 0.8); continue; }
      ink.disc(bx, by, r + 0.8, FX.poison[3]); ink.disc(bx, by, r, FX.poison[1]); ink.rect(Math.round(bx - r * 0.5), Math.round(by - r * 0.5), 1, 1, 0xffffff);
    }
    if (kinds.has('bleed')) for (let i = 0; i < 3; i++) {
      const u = loop(1.1, i), bx = x + (i - 1) * w * 0.7, by = y - h * [0.5, 0.62, 0.44][i] * (1 - u * u);
      ink.rect(Math.round(bx), by - 3, 1, 3, FX.blood[2], 1); ink.rect(Math.round(bx) - (i % 2), by, 2, 2, FX.blood[1]);
      if (u > 0.9) floor.disc(bx, y + 1, 4, FX.blood[2], 0.8, 1.2);
    }
    if (kinds.has('stun')) for (let i = 0; i < 3; i++) {
      const a = time * 4 + (i / 3) * TAU, bx = Math.round(x + Math.cos(a) * w * 1.1), by = Math.round(y - h - 1 + Math.sin(a) * 3), c = Math.sin(a) > -0.3 ? 0xfff2a8 : 0xa88a3c;
      ink.rect(bx - 2, by, 5, 1, c); ink.rect(bx, by - 2, 1, 5, c); ink.rect(bx - 1, by - 1, 3, 3, c);
    }
    if (kinds.has('regen')) for (let i = 0; i < 2; i++) { const u = loop(0.5, i * 1.4), bx = Math.round(x + (i ? 1 : -1) * w * 0.9), by = Math.round(y - h * (0.2 + u * 0.6)), a = Math.sin(u * Math.PI) * 1.3; ink.rect(bx - 2, by, 5, 1, 0x9ff0b0, a); ink.rect(bx, by - 2, 1, 5, 0x9ff0b0, a); }
    if (kinds.has('rally')) for (let i = 0; i < 4; i++) { const u = loop(1.2, i * 1.3), bx = Math.round(x + (i - 1.5) * w * 0.75), len = 9 * s * Math.sin(u * Math.PI); lit.line(bx, y - u * h * 0.6, bx, y - u * h * 0.6 - len, 3.4, 0xff5a38, 0.9, 0.2); }
    if (kinds.has('haste')) for (let i = 0; i < 3; i++) { const u = loop(1.7, i), len = 13 * s * Math.sin(u * Math.PI); lit.rect(x + w * 1.4 - u * w * 3 - len / 2, Math.round(y - h * (0.25 + i * 0.22)), len, 1, 0x9fe0ff, 0.8); }
    if (kinds.has('weaken')) for (let i = 0; i < 2; i++) { const u = loop(0.8, i * 1.4), bx = Math.round(x + (i ? 1 : -1) * w * 0.8), by = Math.round(y - h * (0.85 - u * 0.4)), a = Math.sin(u * Math.PI) * 1.2; ink.tri(bx - 3, by, bx + 3, by, bx, by + 4, 0x8a90b4, a); }
    if (kinds.has('vulnerable')) for (let i = 0; i < 4; i++) { const v = time * 0.8 + (i / 4) * TAU, r = w * 1.7; floor.line(x + Math.cos(v) * r, y + Math.sin(v) * r * 0.3, x + Math.cos(v) * r * 0.55, y + Math.sin(v) * r * 0.16, 3, 0xc060f0, 0.9, 0.4); }
    if (kinds.has('guard')) for (let i = 0; i < 3; i++) {
      const v = time * 1.3 + (i / 3) * TAU, bx = Math.round(x + Math.cos(v) * w * 1.6), by = Math.round(y - h * 0.4 + Math.sin(v) * 4), a = Math.sin(v) > 0 ? 1 : 0.45;
      ink.rect(bx - 2, by - 3, 5, 4, 0xb9c4d8, a); ink.tri(bx - 2, by + 1, bx + 3, by + 1, bx + 0.5, by + 4, 0x8a96b4, a); ink.rect(bx, by - 2, 1, 4, 0xffffff, a);
    }
    if (shield > 0) {
      // Redoma: contorno partido e um brilho que passa
      const cy = y - h * 0.48, rx = w * 1.55, ry = h * 0.6, v = time * 0.9;
      for (let i = 0; i < 3; i++) lit.ring(x, cy, rx, ry, 1.4, 0x9cc4ff, 0.34 + shield * 0.3, v + i * 2.09, v + i * 2.09 + 1.5);
      lit.ring(x, cy, rx - 1.5, ry - 1.5, 1.8, 0xe8f4ff, 0.7, -2.5, -1.9);
      lit.disc(x, cy, rx, 0x5a8ad8, 0.07 + shield * 0.06, ry);
    }
  }

  /** Ícones das condições, centralizados em `x`. */
  icons(ink: Ink, kinds: readonly StatusKind[], x: number, y: number, color: (k: StatusKind) => number) {
    const n = Math.min(5, kinds.length);
    for (let i = 0; i < n; i++) {
      const k = kinds[i], ix = Math.round(x - n * 4.5 + i * 9), c = color(k);
      ink.rect(ix, y - 1, 9, 9, 0x08060a, 0.85);
      ink.glyph(ICONS[k], ix + 1, y, [mix(c, 0xffffff, 0.25), mix(c, 0x000000, 0.45)]);
    }
  }

  /** Para verificar vazamentos. */
  get load() { return { particles: this.particles.length, idle: this.idle.length, acts: this.acts.length, timers: this.timers.length, lights: this.lights.length, lamps: this.lamps.length, decals: this.decals.length }; }
}
