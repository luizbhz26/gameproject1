// Ferramentas para esculpir personagens: volumes com luz, separados por contorno interno.
import { Pix, mix, pack, type Color } from './pix';

/** Material: cinco tons, da sombra ao brilho. Metal reflete com mais contraste. */
export interface Mat { tones: readonly Color[]; metal: boolean }

export const mat = (base: Color, metal = false, shadow: Color = 0x0e0a18, light: Color = 0xffe8c4): Mat => ({
  tones: [mix(base, shadow, 0.76), mix(base, shadow, 0.46), base, mix(base, light, metal ? 0.34 : 0.22), mix(base, light, metal ? 0.72 : 0.42)],
  metal,
});
export const darker = (m: Mat, amount = 0.38): Mat => ({ ...m, tones: m.tones.map((t) => mix(t, 0x0b0812, amount)) });

export type Pt = readonly [number, number];
/** Ponto de um volume alongado: x, y e raio. */
export type Bone = readonly [number, number, number];

/** Converte coordenadas da figura (y para cima, unidade = 1 pixel em escala 1) e pinta por partes. */
export class Sculptor {
  private readonly scratch: Pix;
  private box = [0, 0, 0, 0];

  /** `sun` diz de que lado vem a luz: -1 esquerda, 1 direita. */
  constructor(readonly main: Pix, readonly ox: number, readonly oy: number, readonly s: number, public sun = -1) {
    this.scratch = new Pix(main.w, main.h);
  }

  X = (x: number) => this.ox + x * this.s;
  Y = (y: number) => this.oy - y * this.s;

  tone(m: Mat, nx: number, ny: number): Color {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const l = nx * 0.5 * this.sun + ny * 0.72 + nz * 0.42;
    if (m.metal) {
      if (l > 0.86) return m.tones[4];
      if (l > 0.62) return m.tones[3];
      if (l > 0.22) return m.tones[2];
      // Luz rebatida do chão na borda inferior
      return ny < -0.72 ? m.tones[2] : l > -0.2 ? m.tones[1] : m.tones[0];
    }
    return m.tones[l > 0.8 ? 3 : l > 0.3 ? 2 : l > -0.18 ? 1 : 0];
  }

  /**
   * Pinta uma parte do corpo por cima do que já existe e escurece o contorno ao redor dela.
   * É o que deixa cada membro legível contra o tronco.
   */
  part(draw: (p: Pix) => void) {
    const { scratch, main } = this;
    const { w, h } = main;
    this.box = [w, h, -1, -1];
    draw(scratch);
    const x0 = Math.max(1, this.box[0] - 1), y0 = Math.max(1, this.box[1] - 1), x1 = Math.min(w - 2, this.box[2] + 1), y1 = Math.min(h - 2, this.box[3] + 1);
    const a = scratch.data, b = main.data;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      if (a[i]) b[i] = a[i];
      else if (b[i] && (a[i - 1] || a[i + 1] || a[i - w] || a[i + w])) b[i] = shadowOf(b[i]);
    }
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) a.fill(0, y * w + Math.max(0, x0 - 1), y * w + Math.min(w, x1 + 2));
  }

  private grow(x: number, y: number, r: number) {
    const b = this.box;
    b[0] = Math.min(b[0], Math.floor(x - r)); b[1] = Math.min(b[1], Math.floor(y - r));
    b[2] = Math.max(b[2], Math.ceil(x + r)); b[3] = Math.max(b[3], Math.ceil(y + r));
  }

  /** Volume orgânico que passa pelos pontos, com raio variável: coxa, panturrilha, braço, cauda. */
  tube(p: Pix, bones: readonly Bone[], m: Mat) {
    const { s } = this;
    const pts = bones.map(([x, y, r]) => [this.X(x), this.Y(y), r * s]);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y, r] of pts) {
      this.grow(x, y, r + 1);
      minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r);
    }
    if (pts.length === 1) pts.push(pts[0]);
    for (let y = Math.floor(minY); y <= maxY; y++) {
      // Só o trecho da linha que algum segmento pode tocar: membros diagonais têm muito vazio em volta.
      let from = Infinity, to = -Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay, ar] = pts[i], [bx, by, br] = pts[i + 1];
        const r = Math.max(ar, br) + 1, dy = by - ay;
        let t0 = 0, t1 = 1;
        if (Math.abs(dy) > 0.01) {
          const a = (y - r - ay) / dy, b = (y + r - ay) / dy;
          t0 = Math.max(0, Math.min(a, b)); t1 = Math.min(1, Math.max(a, b));
          if (t0 > t1) continue;
        } else if (Math.abs(y - ay) > r) continue;
        const xa = ax + (bx - ax) * t0, xb = ax + (bx - ax) * t1;
        from = Math.min(from, xa - r, xb - r); to = Math.max(to, xa + r, xb + r);
      }
      from = Math.max(from, minX); to = Math.min(to, maxX);
      for (let x = Math.floor(from); x <= to; x++) {
      let best = 1.0001, nx = 0, ny = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay, ar] = pts[i], [bx, by, br] = pts[i + 1];
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        const r = ar + (br - ar) * t + 0.15, ex = x - ax - dx * t, ey = y - ay - dy * t, d = Math.sqrt(ex * ex + ey * ey) / r;
        if (d < best) { best = d; nx = ex / r; ny = -ey / r; }
      }
      if (best <= 1) p.set(x, y, this.tone(m, nx, ny));
      }
    }
  }

  blob(p: Pix, x: number, y: number, r: number, m: Mat) { this.tube(p, [[x, y, r]], m); }

  /** Placa ou tecido de contorno livre, com curvatura de cilindro. `fold` acrescenta dobras. */
  panel(p: Pix, points: readonly Pt[], m: Mat, fold?: (x: number, y: number) => number) {
    const flat: number[] = [];
    let top = Infinity, bottom = -Infinity;
    for (const [x, y] of points) {
      const px = this.X(x), py = this.Y(y);
      flat.push(px, py);
      this.grow(px, py, 1);
      top = Math.min(top, py); bottom = Math.max(bottom, py);
    }
    const height = bottom - top || 1;
    p.poly(flat, (x, y, u) => {
      let nx = u * 0.92, ny = (0.5 - (y - top) / height) * 0.95;
      if (fold) { nx = nx * 0.45 + fold((x - this.ox) / this.s, (this.oy - y) / this.s) * 0.8; ny *= 0.7; }
      return this.tone(m, nx, ny);
    });
  }

  flat(p: Pix, points: readonly Pt[], c: Color) {
    const flat: number[] = [];
    for (const [x, y] of points) { flat.push(this.X(x), this.Y(y)); this.grow(this.X(x), this.Y(y), 1); }
    p.poly(flat, c);
  }

  line(p: Pix, a: Pt, b: Pt, c: Color, width = 1) {
    const w = Math.max(1, Math.round(width * this.s));
    this.grow(this.X(a[0]), this.Y(a[1]), w + 1);
    this.grow(this.X(b[0]), this.Y(b[1]), w + 1);
    p.line(this.X(a[0]), this.Y(a[1]), this.X(b[0]), this.Y(b[1]), c, w);
  }

  dot(p: Pix, at: Pt, c: Color, w = 1, h = 1) {
    const x = Math.round(this.X(at[0])), y = Math.round(this.Y(at[1]));
    const pw = Math.max(1, Math.round(w * this.s)), ph = Math.max(1, Math.round(h * this.s));
    this.grow(x, y, Math.max(pw, ph) + 1);
    p.rect(x, y, pw, ph, c);
  }

  /** Contorno externo e filete de luz do lado do sol. */
  finish(outline: Color, rim: Color) {
    const { data, w, h } = this.main;
    const side = this.sun < 0 ? -1 : 1;
    const lit: number[] = [], edge: number[] = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (data[i]) { if (!data[i + side] || !data[i - w]) lit.push(i); }
      else if (data[i - 1] || data[i + 1] || data[i - w] || data[i + w]) edge.push(i);
    }
    for (const i of lit) data[i] = pack(mix(unpack(data[i]), rim, data[i + side] ? 0.16 : 0.34));
    const o = pack(outline);
    for (const i of edge) data[i] = o;
  }
}

const unpack = (p: number): Color => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);
const shadowOf = (p: number) => pack(mix(unpack(p), 0x0b0812, 0.66));
