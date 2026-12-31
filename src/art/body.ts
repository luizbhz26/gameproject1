// Ferramentas para esculpir personagens: volumes com luz, separados por contorno interno.
import { Pix, mix, pack, type Color } from './pix';

/** Material: cinco tons, da sombra ao brilho. Metal reflete com mais contraste. */
export interface Mat { tones: readonly Color[]; metal: boolean }

export const mat = (base: Color, metal = false, shadow: Color = 0x100c20, light: Color = 0xffe8c4): Mat => ({
  tones: [mix(base, shadow, 0.72), mix(base, shadow, 0.42), base, mix(base, light, metal ? 0.36 : 0.24), mix(base, light, metal ? 0.76 : 0.46)],
  metal,
});

const shades = new WeakMap<Mat, Map<number, Mat>>();
/** Guarda o resultado: a mesma sombra é pedida dezenas de vezes por quadro. */
export function darker(m: Mat, amount = 0.32): Mat {
  let known = shades.get(m);
  if (!known) shades.set(m, known = new Map());
  let out = known.get(amount);
  if (!out) known.set(amount, out = { ...m, tones: m.tones.map((t) => mix(t, 0x100e1e, amount)) });
  return out;
}

const inks = new WeakMap<readonly Color[], Uint32Array>();
/** Tons já no formato do quadro. */
function inkOf(m: Mat): Uint32Array {
  let ink = inks.get(m.tones);
  if (!ink) inks.set(m.tones, ink = Uint32Array.from(m.tones, (t) => pack(t)));
  return ink;
}

export type Pt = readonly [number, number];
/** Ponto de um volume alongado: x, y e raio. */
export type Bone = readonly [number, number, number];

/** Converte coordenadas da figura (y para cima, unidade = 1 pixel em escala 1) e pinta por partes. */
export class Sculptor {
  private readonly scratch: Pix;
  /** Área tocada pela parte em andamento e pela figura inteira. */
  private readonly box = new Int32Array(4);
  private readonly all = new Int32Array(4);
  private pts = new Float64Array(64);

  /** `sun` diz de que lado vem a luz: -1 esquerda, 1 direita. */
  constructor(readonly main: Pix, readonly ox: number, readonly oy: number, readonly s: number, public sun = -1) {
    this.scratch = new Pix(main.w, main.h);
    this.reset(this.all);
  }

  X = (x: number) => this.ox + x * this.s;
  Y = (y: number) => this.oy - y * this.s;

  private reset(b: Int32Array) { b[0] = this.main.w; b[1] = this.main.h; b[2] = -1; b[3] = -1; }

  /** Apaga só o que o quadro anterior pintou. */
  begin() {
    const { all, main: { data, w, h } } = this;
    const x0 = Math.max(0, all[0] - 2), x1 = Math.min(w, all[2] + 3), y1 = Math.min(h - 1, all[3] + 2);
    if (x1 > x0) for (let y = Math.max(0, all[1] - 2); y <= y1; y++) data.fill(0, y * w + x0, y * w + x1);
    this.reset(all);
  }

  /** Índice do tom conforme a normal da superfície. */
  private shade(metal: boolean, nx: number, ny: number): number {
    const l = nx * 0.54 * this.sun + ny * 0.72 + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.4;
    if (metal) {
      if (l > 0.88) return 4;
      if (l > 0.63) return 3;
      if (l > 0.22) return 2;
      // Luz rebatida do chão na borda inferior
      return ny < -0.74 ? 2 : l > -0.22 ? 1 : 0;
    }
    return l > 0.78 ? 3 : l > 0.26 ? 2 : l > -0.24 ? 1 : 0;
  }

  /**
   * Pinta uma parte do corpo por cima do que já existe e escurece o contorno ao redor dela:
   * pouco do lado da luz, muito do lado da sombra. É o que deixa cada membro legível contra o tronco.
   */
  part(draw: (p: Pix) => void) {
    const { scratch, main, box, sun } = this;
    const { w, h } = main;
    this.reset(box);
    draw(scratch);
    if (box[2] < 0) return;
    const x0 = Math.max(1, box[0] - 1), y0 = Math.max(1, box[1] - 1), x1 = Math.min(w - 2, box[2] + 1), y1 = Math.min(h - 2, box[3] + 1);
    const a = scratch.data, b = main.data;
    for (let y = y0; y <= y1; y++) for (let i = y * w + x0, end = y * w + x1; i <= end; i++) {
      const v = a[i];
      if (v) b[i] = v;
      else if (b[i]) {
        if (a[i + sun] || a[i - w]) b[i] = dim(b[i], 84);
        else if (a[i - sun] || a[i + w]) b[i] = dim(b[i], 134);
      }
    }
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) a.fill(0, y * w + Math.max(0, x0 - 1), y * w + Math.min(w, x1 + 2));
  }

  /** Registra a área pintada, em pixels do quadro. */
  grow(x: number, y: number, r: number) {
    const x0 = Math.floor(x - r), y0 = Math.floor(y - r), x1 = Math.ceil(x + r), y1 = Math.ceil(y + r);
    for (const b of [this.box, this.all]) {
      if (x0 < b[0]) b[0] = x0;
      if (y0 < b[1]) b[1] = y0;
      if (x1 > b[2]) b[2] = x1;
      if (y1 > b[3]) b[3] = y1;
    }
  }

  /** Volume orgânico que passa pelos pontos, com raio variável: coxa, panturrilha, braço, cauda. */
  tube(p: Pix, bones: readonly Bone[], m: Mat) {
    const { s } = this, { w, h, data } = p, ink = inkOf(m), metal = m.metal;
    let n = bones.length;
    if (this.pts.length < (n + 1) * 3) this.pts = new Float64Array((n + 1) * 6);
    const q = this.pts;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = this.X(bones[i][0]), y = this.Y(bones[i][1]), r = bones[i][2] * s;
      q[i * 3] = x; q[i * 3 + 1] = y; q[i * 3 + 2] = r;
      if (x - r < minX) minX = x - r;
      if (x + r > maxX) maxX = x + r;
      if (y - r < minY) minY = y - r;
      if (y + r > maxY) maxY = y + r;
    }
    this.grow(minX, minY, 1); this.grow(maxX, maxY, 1);
    if (n === 1) { q[3] = q[0]; q[4] = q[1]; q[5] = q[2]; n = 2; }
    const last = (n - 1) * 3;
    minX = Math.max(0, minX); maxX = Math.min(w - 1, maxX);
    for (let y = Math.max(0, Math.floor(minY)), end = Math.min(h - 1, maxY); y <= end; y++) {
      // Só o trecho da linha que algum segmento pode tocar: membros diagonais têm muito vazio em volta.
      let from = Infinity, to = -Infinity;
      for (let i = 0; i < last; i += 3) {
        const ax = q[i], ay = q[i + 1], bx = q[i + 3], dy = q[i + 4] - ay, r = Math.max(q[i + 2], q[i + 5]) + 1;
        let t0 = 0, t1 = 1;
        if (Math.abs(dy) > 0.01) {
          const a = (y - r - ay) / dy, b = (y + r - ay) / dy;
          t0 = Math.max(0, Math.min(a, b)); t1 = Math.min(1, Math.max(a, b));
          if (t0 > t1) continue;
        } else if (Math.abs(y - ay) > r) continue;
        const xa = ax + (bx - ax) * t0, xb = ax + (bx - ax) * t1;
        from = Math.min(from, xa - r, xb - r); to = Math.max(to, xa + r, xb + r);
      }
      from = Math.floor(Math.max(from, minX)); to = Math.min(to, maxX);
      for (let x = from; x <= to; x++) {
        let best = 1.0001, nx = 0, ny = 0;
        for (let i = 0; i < last; i += 3) {
          const ax = q[i], ay = q[i + 1], ar = q[i + 2], dx = q[i + 3] - ax, dy = q[i + 4] - ay;
          let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = ar + (q[i + 5] - ar) * t + 0.15, ex = x - ax - dx * t, ey = y - ay - dy * t, d = (ex * ex + ey * ey) / (r * r);
          if (d < best) { best = d; nx = ex / r; ny = -ey / r; }
        }
        if (best <= 1) data[y * w + x] = ink[this.shade(metal, nx, ny)];
      }
    }
  }

  blob(p: Pix, x: number, y: number, r: number, m: Mat) { this.tube(p, [[x, y, r]], m); }

  /** Placa ou tecido de contorno livre, com curvatura de cilindro. `fold` acrescenta dobras. */
  panel(p: Pix, points: readonly Pt[], m: Mat, fold?: (x: number, y: number) => number) {
    const n = points.length * 2, flat = new Array<number>(n), ink = inkOf(m), { data, w } = p;
    let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
    for (let i = 0; i < n; i += 2) {
      const px = flat[i] = this.X(points[i >> 1][0]), py = flat[i + 1] = this.Y(points[i >> 1][1]);
      top = Math.min(top, py); bottom = Math.max(bottom, py); left = Math.min(left, px); right = Math.max(right, px);
    }
    this.grow(left, top, 1); this.grow(right, bottom, 1);
    const height = bottom - top || 1, { ox, oy, s } = this;
    p.spans(flat, (y, from, to) => {
      const ny = (0.5 - (y - top) / height) * 0.95, k = to > from ? 1.84 / (to - from) : 0;
      for (let x = from; x <= to; x++) {
        const nx = k ? (x - from) * k - 0.92 : 0;
        data[y * w + x] = ink[fold ? this.shade(m.metal, nx * 0.45 + fold((x - ox) / s, (oy - y) / s) * 0.8, ny * 0.7) : this.shade(m.metal, nx, ny)];
      }
    });
  }

  flat(p: Pix, points: readonly Pt[], c: Color) {
    const flat: number[] = [], ink = pack(c), { data, w } = p;
    for (const [x, y] of points) { flat.push(this.X(x), this.Y(y)); this.grow(this.X(x), this.Y(y), 1); }
    p.spans(flat, (y, from, to) => { for (let x = from; x <= to; x++) data[y * w + x] = ink; });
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

  /** Disco liso, direto no quadro: fogo, brasas e auras. */
  orb(x: number, y: number, r: number, c: Color) {
    r = Math.max(0.6, r * this.s);
    this.grow(this.X(x), this.Y(y), r + 1);
    this.main.disc(this.X(x), this.Y(y), r, c);
  }

  /** Contorno externo, filete de luz do lado do sol e um reflexo frio do lado oposto. */
  finish(outline: Color, rim: Color) {
    const { all, main: { data, w, h } } = this;
    const side = this.sun < 0 ? -1 : 1;
    const x0 = Math.max(1, all[0] - 1), y0 = Math.max(1, all[1] - 1), x1 = Math.min(w - 2, all[2] + 1), y1 = Math.min(h - 2, all[3] + 1);
    const lit: number[] = [], back: number[] = [], edge: number[] = [];
    for (let y = y0; y <= y1; y++) for (let i = y * w + x0, end = y * w + x1; i <= end; i++) {
      if (data[i]) { if (!data[i + side] || !data[i - w]) lit.push(i); else if (!data[i - side]) back.push(i); }
      else if (data[i - 1] || data[i + 1] || data[i - w] || data[i + w]) edge.push(i);
    }
    for (const i of lit) data[i] = pack(mix(unpack(data[i]), rim, data[i + side] ? 0.24 : 0.46));
    for (const i of back) data[i] = pack(mix(unpack(data[i]), 0x7884a8, 0.24));
    const o = pack(outline);
    for (const i of edge) data[i] = o;
  }
}

const unpack = (p: number): Color => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);
/** Aproxima do preto azulado; `k` vai de 0 a 256. */
const dim = (p: number, k: number) => {
  const q = 256 - k;
  return ((0xff << 24) | ((((p >> 16) & 255) * q + 18 * k) >> 8) << 16 | ((((p >> 8) & 255) * q + 8 * k) >> 8) << 8 | (((p & 255) * q + 11 * k) >> 8)) >>> 0;
};
