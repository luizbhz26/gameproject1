// Rasterizador mínimo de pixel art: escreve pixels inteiros, sem suavização.

export type Color = number; // 0xRRGGBB

export const mix = (a: Color, b: Color, t: number): Color => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return ch(16) | ch(8) | ch(0);
};
/** Afasta (k > 1) ou aproxima (k < 1) a cor do cinza de mesmo brilho. */
export const vivid = (c: Color, k: number): Color => {
  const l = ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(l + (((c >> s) & 255) - l) * k))) << s;
  return ch(16) | ch(8) | ch(0);
};
export const pack = (c: Color, a = 255) => ((a << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;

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

  /** A função de cor recebe também a posição na linha, de -1 (borda esquerda) a 1 (direita). */
  poly(points: number[], color: Color | ((x: number, y: number, u: number) => Color | null)) {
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
        const from = Math.round(cuts[i]), to = Math.round(cuts[i + 1]);
        for (let x = from; x <= to; x++) {
          const c = typeof color === 'number' ? color : color(x, y, to > from ? ((x - from) / (to - from)) * 2 - 1 : 0);
          if (c !== null) this.set(x, y, c);
        }
      }
    }
  }

  /** Trechos horizontais de um polígono, já recortados ao quadro: para quem escreve direto em `data`. */
  spans(points: readonly number[], run: (y: number, from: number, to: number) => void) {
    let top = Infinity, bottom = -Infinity;
    const n = points.length, cuts: number[] = [];
    for (let i = 1; i < n; i += 2) { top = Math.min(top, points[i]); bottom = Math.max(bottom, points[i]); }
    for (let y = Math.max(0, Math.round(top)), end = Math.min(this.h - 1, Math.round(bottom)); y <= end; y++) {
      const yc = Math.min(Math.max(y, top + 0.01), bottom - 0.01);
      let c = 0;
      for (let i = 0; i < n; i += 2) {
        const j = i + 2 < n ? i + 2 : 0, y1 = points[i + 1], y2 = points[j + 1];
        if ((y1 <= yc) === (y2 <= yc)) continue;
        const x = points[i] + ((yc - y1) / (y2 - y1)) * (points[j] - points[i]);
        let k = c++;
        while (k > 0 && cuts[k - 1] > x) { cuts[k] = cuts[k - 1]; k--; }
        cuts[k] = x;
      }
      for (let i = 0; i + 1 < c; i += 2) {
        const from = Math.max(0, Math.round(cuts[i])), to = Math.min(this.w - 1, Math.round(cuts[i + 1]));
        if (to >= from) run(y, from, to);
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
}
