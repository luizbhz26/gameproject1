// Rasterizador mínimo de pixel art: escreve pixels inteiros, sem suavização.

export type Color = number; // 0xRRGGBB
/** Tons do mais escuro ao mais claro. */
export type Ramp = readonly [Color, Color, Color, Color];

export const mix = (a: Color, b: Color, t: number): Color => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return ch(16) | ch(8) | ch(0);
};
const pack = (c: Color, a = 255) => ((a << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Pix {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  readonly data: Uint32Array;

  /** Com `wrap`, o que sai por um lado entra pelo outro: a textura se repete sem emenda. */
  constructor(readonly w: number, readonly h: number, readonly wrap = false) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(w, h);
    this.data = new Uint32Array(this.image.data.buffer);
  }

  clear() { this.data.fill(0); }
  flush() { this.ctx.putImageData(this.image, 0, 0); return this.canvas; }

  set(x: number, y: number, c: Color, alpha = 255) {
    x |= 0; y |= 0;
    if (this.wrap) x = ((x % this.w) + this.w) % this.w;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = pack(c, alpha);
  }

  rect(x: number, y: number, w: number, h: number, c: Color) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }

  poly(points: number[], color: Color | ((x: number, y: number) => Color | null)) {
    let top = Infinity, bottom = -Infinity;
    for (let i = 1; i < points.length; i += 2) { top = Math.min(top, points[i]); bottom = Math.max(bottom, points[i]); }
    const n = points.length;
    for (let y = Math.max(0, Math.round(top)); y <= Math.min(this.h - 1, Math.round(bottom)); y++) {
      const cuts: number[] = [];
      const yc = Math.min(Math.max(y, top + 0.01), bottom - 0.01);
      for (let i = 0; i < n; i += 2) {
        const x1 = points[i], y1 = points[i + 1], x2 = points[(i + 2) % n], y2 = points[(i + 3) % n];
        if ((y1 <= yc) !== (y2 <= yc)) cuts.push(x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        for (let x = Math.round(cuts[i]); x <= Math.round(cuts[i + 1]); x++) {
          const c = typeof color === 'number' ? color : color(x, y);
          if (c !== null) this.set(x, y, c);
        }
      }
    }
  }

  /** Segmento arredondado com volume: a luz vem de cima e da esquerda. */
  limb(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, ramp: Ramp) {
    const r = Math.max(r1, r2) + 1;
    const dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy || 1e-6;
    for (let y = Math.floor(Math.min(y1, y2) - r); y <= Math.max(y1, y2) + r; y++) {
      for (let x = Math.floor(Math.min(x1, x2) - r); x <= Math.max(x1, x2) + r; x++) {
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len));
        const ox = x - (x1 + dx * t), oy = y - (y1 + dy * t), rad = r1 + (r2 - r1) * t;
        if (ox * ox + oy * oy > rad * rad + 0.2) continue;
        const light = 0.5 - (ox * 0.6 + oy * 0.8) / (2 * rad + 0.5);
        this.set(x, y, ramp[Math.max(0, Math.min(3, Math.floor(light * 4)))]);
      }
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, c: Color, thick = 1) {
    const steps = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) || 1;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
      if (thick <= 1) this.set(x, y, c);
      else this.rect(x - (thick - 1) / 2, y - (thick - 1) / 2, thick, thick, c);
    }
  }

  disc(cx: number, cy: number, r: number, color: Color | ((x: number, y: number, d: number) => Color | null)) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d > 1) continue;
      const c = typeof color === 'number' ? color : color(x, y, d);
      if (c !== null) this.set(x, y, c);
    }
  }

  /** Degradê vertical com pontilhado, no lugar de transições lisas. */
  gradient(y0: number, y1: number, stops: Color[], steps = 7) {
    for (let y = y0; y < y1; y++) for (let x = 0; x < this.w; x++) {
      const t = ((y - y0) / (y1 - y0)) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(t));
      this.set(x, y, mix(stops[i], stops[i + 1], Math.min(steps, Math.floor((t - i) * steps + bayer(x, y))) / steps));
    }
  }

  /** Contorno escuro de 1 pixel ao redor da figura. */
  outline(c: Color) {
    const { data, w, h } = this;
    const mark = pack(c);
    const edge: number[] = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!data[i] && (data[i - 1] || data[i + 1] || data[i - w] || data[i + w])) edge.push(i);
    }
    for (const i of edge) data[i] = mark;
  }

  /** Clareia a borda superior de cada forma: a silhueta recebe a luz do céu. */
  rim(c: Color, amount: number) {
    const { data, w, h } = this;
    const lit: number[] = [];
    for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (data[i] && !data[i - w]) lit.push(i);
    }
    for (const i of lit) {
      const p = data[i];
      data[i] = pack(mix(((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255), c, amount));
    }
  }
}
