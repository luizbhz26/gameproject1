// Ferramentas para esculpir personagens: volumes com luz, separados por contorno interno.
import { Pix, mix, pack, vivid, type Color } from './pix';

/** Textura de um material, presa ao membro: acompanha o movimento em vez de escorrer por ele. */
export type Tex = 'mail' | 'worn' | 'weave' | 'leather' | 'fur' | 'skin' | 'scales' | 'bark' | 'bone';
/** Material: cinco tons, da sombra ao brilho. Metal reflete com mais contraste. */
export interface Mat { tones: readonly Color[]; metal: boolean; tex?: Tex }

const dressed = new WeakMap<Mat, Map<Tex, Mat>>();
/** O mesmo material com outra textura. */
export function as(m: Mat, tex: Tex): Mat {
  let known = dressed.get(m);
  if (!known) dressed.set(m, known = new Map());
  let out = known.get(tex);
  if (!out) known.set(tex, out = { ...m, tex });
  return out;
}

// Ruído em tabela, para consultar a cada pixel.
const NOISE = Uint8Array.from({ length: 4096 }, (_, i) => { const v = Math.sin((i & 63) * 127.1 + (i >> 6) * 311.7) * 43758.5453; return (v - Math.floor(v)) * 256; });
const noise = (x: number, y: number) => NOISE[((y & 63) << 6) | (x & 63)];

/** Quanto clarear ou escurecer, em meios-tons. `a` corre ao longo da peça e `c` a atravessa, em pixels. */
const GRAIN: Record<Tex, (a: number, c: number) => number> = {
  mail: (a, c) => (a & 1 ? -1 : ((c + (a & 2 ? 1 : 0)) & 1 ? 1 : -2)),
  worn: (a, c) => { const n = noise((a + c) >> 1, (a - c) >> 1); return n < 9 ? -2 : n > 247 ? 1 : 0; },
  weave: (a, c) => { const n = noise((a + (c & 2)) >> 3, (c >> 1) + 3); return n < 52 ? -1 : n > 222 ? 1 : 0; },
  leather: (a, c) => { const n = noise((a + c) >> 2, (c >> 1) + 9); return n < 40 ? -1 : n > 232 ? 1 : 0; },
  fur: (a, c) => { const n = noise((a + (c & 1) * 2) >> 2, c + 5); return n < 74 ? -1 : n > 196 ? 1 : 0; },
  skin: (a, c) => (noise((a >> 2) + 17, c >> 1) < 22 ? -1 : 0),
  scales: (a, c) => { const row = a >> 1, u = (c + (row & 1) * 2) & 3; return a & 1 ? (u === 0 ? -2 : 0) : u === 2 ? 1 : 0; },
  bark: (a, c) => { const n = noise(a >> 2, c + 31); return n < 70 ? -2 : n > 214 ? 1 : 0; },
  bone: (a, c) => { const n = noise(a >> 1, c + 40); return n < 24 ? -2 : 0; },
};

/** A rampa muda de matiz: a sombra esfria e ganha cor, a luz esquenta. Só escurecer deixaria tudo cor de barro. */
export const mat = (base: Color, metal = false, shadow: Color = 0x120c30, light: Color = 0xffe2b0): Mat => ({
  tones: [vivid(mix(base, shadow, 0.74), 1.3), vivid(mix(base, shadow, 0.42), 1.28), vivid(base, 1.1), vivid(mix(base, light, metal ? 0.38 : 0.28), 1.12), mix(base, light, metal ? 0.8 : 0.56)],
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
/** Nove degraus, com um meio-tom entre cada par, já no formato do quadro. */
function inkOf(m: Mat): Uint32Array {
  let ink = inks.get(m.tones);
  if (!ink) inks.set(m.tones, ink = Uint32Array.from({ length: 9 }, (_, i) => pack(i & 1 ? mix(m.tones[i >> 1], m.tones[(i >> 1) + 1], 0.5) : m.tones[i >> 1])));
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
  /** Comprimento acumulado até cada ponto do tubo. */
  private readonly run = new Float64Array(64);
  /** Direção de cada segmento e o inverso do seu comprimento ao quadrado. */
  private readonly axis = new Float64Array(192);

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

  /** Degrau da rampa, de 0 a 8, conforme a normal da superfície. */
  private shade(metal: boolean, nx: number, ny: number): number {
    const l = nx * 0.54 * this.sun + ny * 0.72 + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.4;
    if (metal) {
      if (l > 0.72) return l > 0.93 ? 8 : l > 0.85 ? 7 : 6;
      if (l > 0.22) return l > 0.55 ? 5 : l > 0.34 ? 4 : 3;
      // Luz rebatida do chão na borda inferior
      return ny < -0.74 ? 4 : l > -0.08 ? 2 : l > -0.34 ? 1 : 0;
    }
    return l > 0.5 ? (l > 0.93 ? 8 : l > 0.8 ? 7 : l > 0.64 ? 6 : 5) : l > 0.18 ? 4 : l > -0.02 ? 3 : l > -0.28 ? 2 : l > -0.6 ? 1 : 0;
  }

  /**
   * Pinta uma parte do corpo por cima do que já existe e escurece o contorno ao redor dela:
   * pouco do lado da luz, muito do lado da sombra, onde a peça ainda projeta uma penumbra.
   * É o que deixa cada membro legível contra o tronco.
   */
  part(draw: (p: Pix) => void) {
    const { scratch, main, box, sun } = this;
    const { w, h } = main;
    this.reset(box);
    draw(scratch);
    if (box[2] < 0) return;
    const x0 = Math.max(2, box[0] - 2), y0 = Math.max(2, box[1] - 1), x1 = Math.min(w - 3, box[2] + 2), y1 = Math.min(h - 3, box[3] + 2);
    const a = scratch.data, b = main.data;
    for (let y = y0; y <= y1; y++) for (let i = y * w + x0, end = y * w + x1; i <= end; i++) {
      const v = a[i];
      if (v) b[i] = v;
      else if (b[i]) {
        if (a[i + sun] || a[i - w]) b[i] = dim(b[i], 140);
        else if (a[i - sun] || a[i + w]) b[i] = dim(b[i], 84);
        else if (a[i - w - w] || a[i - w + sun]) b[i] = dim(b[i], 56);
      }
    }
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) a.fill(0, y * w + Math.max(0, x0 - 2), y * w + Math.min(w, x1 + 3));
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
    const { s } = this, { w, h, data } = p, ink = inkOf(m), metal = m.metal, grain = m.tex && GRAIN[m.tex];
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
    const run = this.run;
    run[0] = 0;
    for (let i = 1; i < n; i++) run[i] = run[i - 1] + Math.hypot(q[i * 3] - q[i * 3 - 3], q[i * 3 + 1] - q[i * 3 - 2]);
    if (n === 1) { run[1] = 0; q[3] = q[0]; q[4] = q[1]; q[5] = q[2]; n = 2; }
    const last = (n - 1) * 3, axis = this.axis;
    for (let i = 0; i < last; i += 3) { const dx = q[i + 3] - q[i], dy = q[i + 4] - q[i + 1]; axis[i] = dx; axis[i + 1] = dy; axis[i + 2] = 1 / (dx * dx + dy * dy || 1); }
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
        let best = 1.0001, seg = -1, along = 0, bx = 0, by = 0, br = 1;
        for (let i = 0; i < last; i += 3) {
          const k = i / 3, px = x - q[i], py = y - q[i + 1], dx = axis[k * 3], dy = axis[k * 3 + 1];
          let t = (px * dx + py * dy) * axis[k * 3 + 2];
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = q[i + 2] + (q[i + 5] - q[i + 2]) * t + 0.15, ex = px - dx * t, ey = py - dy * t, d = (ex * ex + ey * ey) / (r * r);
          if (d < best) { best = d; bx = ex; by = ey; br = r; seg = k; along = t; }
        }
        if (seg < 0 || best > 1) continue;
        const nx = bx / br, ny = -by / br;
        let tone = this.shade(metal, nx, ny);
        if (grain) {
          // Num ponto só não há eixo: vale a posição na bola.
          const l = run[seg + 1] - run[seg];
          const u = l > 0.5 ? run[seg] + l * along : by, v = l > 0.5 ? (by * axis[seg * 3] - bx * axis[seg * 3 + 1]) / l : bx;
          tone += grain((u + 32) | 0, (v + 32) | 0);
          tone = tone < 0 ? 0 : tone > 8 ? 8 : tone;
        }
        data[y * w + x] = ink[tone];
      }
    }
  }

  blob(p: Pix, x: number, y: number, r: number, m: Mat) { this.tube(p, [[x, y, r]], m); }

  /** Placa ou tecido de contorno livre, com curvatura de cilindro. `fold` acrescenta dobras. */
  panel(p: Pix, points: readonly Pt[], m: Mat, fold?: (x: number, y: number) => number) {
    const n = points.length * 2, flat = new Array<number>(n), ink = inkOf(m), grain = m.tex && GRAIN[m.tex], { data, w } = p;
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
        let tone = fold ? this.shade(m.metal, nx * 0.45 + fold((x - ox) / s, (oy - y) / s) * 0.8, ny * 0.7) : this.shade(m.metal, nx, ny);
        if (grain) tone = Math.max(0, Math.min(8, tone + grain(Math.floor(y - top), Math.floor(x - left))));
        data[y * w + x] = ink[tone];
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
    const lit: number[] = [], back: number[] = [], edge: number[] = [], ink: number[] = [];
    for (let y = y0; y <= y1; y++) for (let i = y * w + x0, end = y * w + x1; i <= end; i++) {
      if (data[i]) { if (!data[i + side] || !data[i - w]) lit.push(i); else if (!data[i - side]) back.push(i); }
      else if (data[i - 1] || data[i + 1] || data[i - w] || data[i + w]) edge.push(i);
    }
    for (const i of lit) data[i] = pack(mix(unpack(data[i]), rim, data[i + side] ? 0.24 : 0.46));
    for (const i of back) data[i] = pack(mix(unpack(data[i]), 0x7884a8, 0.24));
    // O peso desce: os pés escurecem um pouco e o olhar fica no rosto e na arma.
    const foot = Math.min(h - 1, all[3]), rise = (foot - Math.max(0, all[1])) * 0.42;
    for (let y = Math.max(0, Math.ceil(foot - rise)); y <= foot; y++) {
      const k = Math.floor(((y - foot + rise) / rise) * 4) * 14;
      if (k > 0) for (let i = y * w + x0, end = y * w + x1; i <= end; i++) if (data[i]) data[i] = dim(data[i], k);
    }
    // Contorno com um resto da cor que ele cerca, em vez de preto por igual
    for (const i of edge) { const near = data[i + 1] || data[i - 1] || data[i + w] || data[i - w]; ink.push(pack(mix(unpack(near), outline, 0.84))); }
    for (let i = 0; i < edge.length; i++) data[edge[i]] = ink[i];
  }
}

const unpack = (p: number): Color => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);
/** Aproxima do preto azulado; `k` vai de 0 a 256. */
const dim = (p: number, k: number) => {
  const q = 256 - k;
  return ((0xff << 24) | ((((p >> 16) & 255) * q + 18 * k) >> 8) << 16 | ((((p >> 8) & 255) * q + 8 * k) >> 8) << 8 | (((p & 255) * q + 11 * k) >> 8)) >>> 0;
};
