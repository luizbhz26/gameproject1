// Sons curtos calculados amostra por amostra. Funções puras: sem Web Audio, fáceis de testar.
import type { Scenery, SkillFx } from '../data';
import { seeded } from '../art/pix';

export const RATE = 32000;
type Rng = () => number;
const TAU = Math.PI * 2;

/** Filtro de estado variável: grave, médio e agudo numa passada. */
class Filter {
  private a = 0;
  private b = 0;
  low = 0; band = 0; high = 0;
  run(x: number, cutoff: number, q = 0.7): this {
    // Tangente aproximada: até 10 kHz a diferença não se ouve, e custa bem menos.
    const w = Math.PI * Math.min(0.32, Math.max(10, cutoff) / RATE), w2 = w * w, g = w * (1 + w2 * (1 / 3 + w2 * (2 / 15))), k = 1 / q;
    this.high = (x - (g + k) * this.a - this.b) / (1 + g * (g + k));
    this.band = g * this.high + this.a;
    this.a = g * this.high + this.band;
    this.low = g * this.band + this.b;
    this.b = g * this.band + this.low;
    return this;
  }
}

/** Oscilador com frequência que pode mudar a cada amostra. */
class Wave {
  private phase: number;
  constructor(phase = 0) { this.phase = phase; }
  sine(f: number) { this.phase += f / RATE; return Math.sin(this.phase * TAU); }
  saw(f: number) { this.phase = (this.phase + f / RATE) % 1; return this.phase * 2 - 1; }
}

const decay = (t: number, time: number) => Math.exp(-t / time);
/** Sobe em `rise` segundos e depois cai com constante `time`. */
const swell = (t: number, rise: number, time: number) => (t < rise ? (t / rise) ** 2 : decay(t - rise, time));

/** Calcula, tira o estalo das pontas e iguala o pico. */
function render(seconds: number, peak: number, make: (t: number, i: number) => number): Float32Array<ArrayBuffer> {
  const n = Math.floor(seconds * RATE), out = new Float32Array(n);
  let top = 1e-6, mean = 0;
  for (let i = 0; i < n; i++) { const v = make(i / RATE, i); out[i] = v; mean += v / n; }
  const edge = Math.min(n / 4, RATE * 0.03);
  for (let i = 0; i < n; i++) {
    out[i] = (out[i] - mean) * Math.min(1, i / 48, (n - 1 - i) / edge);
    top = Math.max(top, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] *= peak / top;
  return out;
}

/** Soma de parciais que morrem cada um a seu tempo: metal, vidro e sinos. */
function partials(list: [freq: number, amp: number, time: number][], rng: Rng) {
  // Ressonadores: cada parcial se calcula dos dois valores anteriores, sem seno nem exponencial.
  // Devem ser lidos uma vez por amostra, em ordem.
  const n = list.length, a = new Float64Array(n), b = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n);
  list.forEach(([freq, amp, time], i) => {
    const w = (TAU * freq) / RATE, r = Math.exp(-1 / (time * RATE)), phase = rng() * TAU;
    a[i] = 2 * r * Math.cos(w);
    b[i] = -r * r;
    y[i] = amp * Math.sin(phase);
    z[i] = (amp * Math.sin(phase - w)) / r;
  });
  return (_t: number) => {
    let v = 0;
    for (let i = 0; i < n; i++) { v += y[i]; const next = a[i] * y[i] + b[i] * z[i]; z[i] = y[i]; y[i] = next; }
    return v;
  };
}

const bellPartials = (f: number, long: number): [number, number, number][] =>
  [[0.5, 0.5, 1.2], [1, 0.8, 0.9], [1.19, 0.5, 0.7], [1.5, 0.35, 0.55], [2, 0.6, 0.45], [2.51, 0.22, 0.3], [2.66, 0.2, 0.28], [3.01, 0.18, 0.2], [4.17, 0.12, 0.12]].map(([r, a, d]) => [f * r, a, d * long]);
const steel = (f: number, rng: Rng, long = 0.12): [number, number, number][] =>
  [1, 1.51, 2.03, 2.74, 3.76].map((r, i) => [f * r * (1 + (rng() - 0.5) * 0.03), 1 / (1 + i * 0.6), long * (1 - i * 0.13)]);

/** Baque grave que cai de tom. */
const thump = (from: number, to: number, time: number) => { const w = new Wave(); return (t: number) => w.sine(to + (from - to) * decay(t, time * 0.25)) * decay(t, time); };
/** Ruído filtrado cujo corte varia com o tempo. */
const hiss = (rng: Rng, q: number, kind: 'low' | 'band' | 'high' = 'band') => { const f = new Filter(); return (cutoff: number) => f.run(rng() * 2 - 1, cutoff, q)[kind]; };
/** Estalos ao acaso, como brasa e osso. */
const crackle = (rng: Rng, cutoff: number, q: number) => {
  const f = new Filter();
  return (perSecond: number) => f.run(rng() < perSecond / RATE ? (rng() * 2 - 1) * 30 : 0, cutoff, q).band;
};
/** Corda pinçada (Karplus-Strong). */
function pluck(freq: number, bright: number, loss: number, rng: Rng) {
  const size = Math.round(RATE / freq), line = Float32Array.from({ length: size }, () => rng() * 2 - 1);
  let i = 0, last = 0;
  return () => { const v = line[i]; last = last * (1 - bright) + v * bright; line[i] = (last * 0.5 + line[(i + 1) % size] * 0.5) * loss; i = (i + 1) % size; return v; };
}

type Maker = (rng: Rng) => Float32Array<ArrayBuffer>;

const SFX = {
  // ---------- Golpes ----------
  swing: (rng) => { const n = hiss(rng, 1.6); const top = 900 + rng() * 500; return render(0.26, 0.5, (t) => n(260 + top * Math.sin(Math.min(1, t / 0.2) * Math.PI) ** 2) * Math.sin(Math.min(1, t / 0.24) * Math.PI) ** 1.5); },
  heave: (rng) => { const n = hiss(rng, 1.4); return render(0.42, 0.6, (t) => n(120 + 620 * Math.sin(Math.min(1, t / 0.34) * Math.PI) ** 2) * Math.sin(Math.min(1, t / 0.4) * Math.PI) ** 1.5); },
  blade: (rng) => { const m = partials(steel(1450 + rng() * 500, rng, 0.09), rng), n = hiss(rng, 0.8), b = thump(180, 70, 0.07); return render(0.4, 0.75, (t) => m(t) * 0.22 + n(2600) * decay(t, 0.018) * 1.4 + b(t) * 0.8); },
  heavy: (rng) => { const m = partials(steel(420 + rng() * 120, rng, 0.14), rng), n = hiss(rng, 0.7, 'low'), b = thump(150, 42, 0.16); return render(0.6, 0.95, (t) => m(t) * 0.16 + n(900) * decay(t, 0.05) * 1.1 + b(t) * 1.3); },
  pierce: (rng) => { const n = hiss(rng, 1.2), b = thump(260, 95, 0.045); return render(0.22, 0.6, (t) => n(1500 + rng() * 200) * decay(t, 0.022) + b(t) * 0.8); },
  claw: (rng) => { const n = hiss(rng, 1.8), b = thump(130, 60, 0.06); return render(0.3, 0.65, (t) => { const k = t % 0.045; return n(2300 - t * 5000) * (t < 0.135 ? decay(k, 0.014) : 0) * 1.5 + b(t) * 0.7; }); },
  magic: (rng) => { const m = partials([[620, 0.4, 0.1], [933, 0.3, 0.08], [1410, 0.2, 0.06]], rng), n = hiss(rng, 0.9); return render(0.34, 0.5, (t) => m(t) * 0.5 + n(1700 * decay(t, 0.15) + 200) * decay(t, 0.05)); },
  crit: (rng) => { const m = partials(steel(2350 + rng() * 400, rng, 0.2), rng), b = thump(120, 45, 0.13), n = hiss(rng, 0.7); return render(0.7, 0.8, (t) => m(t) * 0.24 + b(t) + n(3400) * decay(t, 0.03) * 0.8); },
  bow: (rng) => { const s = pluck(165 + rng() * 25, 0.35, 0.965, rng), n = hiss(rng, 1.4); return render(0.32, 0.55, (t) => s() * 0.8 + n(1900 - t * 3000) * swell(t, 0.02, 0.06) * 0.8); },
  hurt: (rng) => { const n = hiss(rng, 0.8, 'low'), b = thump(110, 48, 0.09); return render(0.3, 0.55, (t) => b(t) + n(500) * decay(t, 0.04)); },
  // ---------- Mortes ----------
  ash: (rng) => { const n = hiss(rng, 0.9), c = crackle(rng, 1800, 2), b = thump(90, 38, 0.2); return render(1.3, 0.55, (t) => b(t) * 0.9 + n(2400 * decay(t, 0.6) + 240) * swell(t, 0.12, 0.34) * 0.8 + c(120 * decay(t, 0.4)) * 0.25); },
  downfall: (rng) => {
    const n = hiss(rng, 0.7, 'low'), c = crackle(rng, 1100, 1.5), b = thump(120, 27, 1.1), bell = partials(bellPartials(98, 2.4), rng), h = hiss(rng, 1);
    return render(5, 0.95, (t) => b(t) * 1.2 + n(900 * decay(t, 0.7) + 70) * swell(t, 0.03, 0.9) * 1.6 + c(260 * decay(t, 1)) * 0.4 + bell(t) * 0.45 + h(3000 * decay(t, 1.6) + 200) * swell(t, 0.9, 0.9) * 0.3);
  },
  // ---------- Magias: conjurar e atingir ----------
  castFire: (rng) => { const n = hiss(rng, 0.8), c = crackle(rng, 2100, 2.5); return render(0.62, 0.5, (t) => n(280 + 1500 * (t / 0.5) ** 2) * swell(t, 0.42, 0.06) + c(90) * 0.2 * Math.min(1, t * 6)); },
  hitFire: (rng) => { const n = hiss(rng, 0.7, 'low'), c = crackle(rng, 1900, 2), b = thump(140, 36, 0.26); return render(1.3, 0.9, (t) => b(t) + n(3200 * decay(t, 0.14) + 260) * (decay(t, 0.12) + decay(t, 0.45) * 0.4) * 1.3 + c(150 * decay(t, 0.5)) * 0.3); },
  castHoly: (rng) => { const w = [523.3, 659.3, 784, 1046.5].map((f) => [new Wave(rng()), f * (1 + (rng() - 0.5) * 0.006)] as const); return render(0.95, 0.4, (t) => w.reduce((s, [o, f], i) => s + o.sine(f) * swell(Math.max(0, t - i * 0.05), 0.3, 0.16), 0)); },
  hitHoly: (rng) => { const m = partials(bellPartials(523.3 * (rng() < 0.5 ? 1 : 1.5), 0.6), rng), n = hiss(rng, 1); return render(1.5, 0.6, (t) => m(t) * 0.6 + n(5200) * decay(t, 0.08) * 0.35); },
  castDark: (rng) => { const a = new Wave(), b = new Wave(), n = hiss(rng, 2); return render(0.7, 0.55, (t) => { const e = swell(t, 0.44, 0.07); return (a.sine(58 + b.sine(43) * 34) * 0.8 + n(300 + 500 * t) * 0.7) * e; }); },
  hitDark: (rng) => { const a = new Wave(), b = new Wave(), n = hiss(rng, 1.4), d = thump(95, 30, 0.4); return render(1.3, 0.85, (t) => d(t) + a.sine(150 * decay(t, 0.5) + b.sine(97) * 70) * decay(t, 0.2) * 0.5 + n(700 * decay(t, 0.3) + 120) * decay(t, 0.3) * 0.9); },
  castBlade: (rng) => { const m = partials(steel(1900 + rng() * 200, rng, 0.5), rng), n = hiss(rng, 3); return render(0.75, 0.4, (t) => (m(t) * 0.4 + n(3000 + t * 5000) * 0.5 * decay(t, 0.14)) * Math.min(1, t * 9)); },
  hitBlade: (rng) => { const m = partials(steel(1200 + rng() * 300, rng, 0.2), rng), n = hiss(rng, 0.9), b = thump(170, 50, 0.14); return render(0.75, 0.85, (t) => m(t) * 0.2 + n(3600 * decay(t, 0.1) + 500) * decay(t, 0.07) * 1.3 + b(t)); },
  castArrow: (rng) => { const s = pluck(92, 0.5, 0.985, rng), c = crackle(rng, 700, 6); return render(0.55, 0.4, (t) => s() * swell(t, 0.3, 0.05) * 0.8 + c(60) * 0.3 * Math.min(1, t * 4)); },
  hitArrow: (rng) => { const n = hiss(rng, 1.3); const at = [0, 0.05 + rng() * 0.03, 0.11 + rng() * 0.04], b = at.map(() => thump(240, 85, 0.05)); return render(0.45, 0.65, (t) => at.reduce((s, a, i) => s + (t >= a ? b[i](t - a) * 0.7 : 0), 0) + n(1700) * at.reduce((s, a) => s + (t >= a ? decay(t - a, 0.018) : 0), 0)); },
  castPoison: (rng) => bubbles(rng, 0.75, 12, 0.4),
  hitPoison: (rng) => { const drops = bubbles(rng, 1.1, 14, 0.5), n = hiss(rng, 1); return render(1.1, 0.6, (t, i) => (drops[i] ?? 0) + n(4200) * decay(t, 0.25) * 0.22 + n(700) * decay(t, 0.05) * 0.6); },
  castBone: (rng) => rattle(rng, 0.65, 26, 0.4),
  hitBone: (rng) => { const r = rattle(rng, 0.8, 20, 0.7), b = thump(150, 52, 0.12), n = hiss(rng, 0.8); return render(0.8, 0.75, (t, i) => (r[i] ?? 0) * 0.9 + b(t) * 0.8 + n(1300) * decay(t, 0.03)); },
  castBlood: (rng) => { const a = thump(70, 42, 0.09), b = thump(64, 38, 0.1), n = hiss(rng, 2.2); return render(0.7, 0.6, (t) => a(t) + (t > 0.24 ? b(t - 0.24) * 0.9 : 0) + n(420 + 300 * Math.sin(t * 40)) * swell(t, 0.42, 0.05) * 0.5); },
  hitBlood: (rng) => { const n = hiss(rng, 2.4), l = hiss(rng, 0.8, 'low'), b = thump(120, 46, 0.12); return render(0.6, 0.75, (t) => b(t) + n(900 + 700 * Math.sin(t * 95)) * decay(t, 0.09) * 1.1 + l(480) * decay(t, 0.12) * 0.7); },
  castFrost: (rng) => { const m = partials([[1864, 0.5, 0.35], [2793, 0.35, 0.28], [4186, 0.2, 0.16]], rng), n = hiss(rng, 2.4); return render(0.8, 0.42, (t) => (m(t) * 0.45 + n(5200 - t * 3000) * 0.6) * swell(t, 0.4, 0.1)); },
  hitFrost: (rng) => { const c = crackle(rng, 4200, 3), m = partials(steel(2600 + rng() * 500, rng, 0.16), rng), b = thump(150, 46, 0.14), n = hiss(rng, 0.8, 'high'); return render(0.9, 0.75, (t) => b(t) + m(t) * 0.2 + c(260 * decay(t, 0.2)) * 0.5 + n(5000) * decay(t, 0.05) * 0.5); },
  castStorm: (rng) => { const a = new Wave(), n = hiss(rng, 1.6), c = crackle(rng, 3600, 3); return render(0.6, 0.45, (t) => (a.saw(58 + t * 60) * 0.3 + n(1800 + 3600 * t) * 0.6 + c(160) * 0.35) * swell(t, 0.4, 0.05)); },
  hitStorm: (rng) => { const n = hiss(rng, 0.7), l = hiss(rng, 0.7, 'low'), b = thump(170, 30, 0.34), c = crackle(rng, 2600, 2); return render(1.5, 0.9, (t) => n(5200 * decay(t, 0.06) + 300) * decay(t, 0.045) * 1.8 + b(t) + l(420 * decay(t, 0.5) + 60) * decay(t, 0.4) * 1.2 * (0.7 + 0.3 * Math.sin(t * 46)) + c(90 * decay(t, 0.3)) * 0.3); },
  ultimate: (rng) => { const b = thump(110, 24, 0.9), n = hiss(rng, 0.7, 'low'), m = partials(bellPartials(65.4, 1.6), rng); return render(3, 0.95, (t) => b(t) * 1.4 + n(1600 * decay(t, 0.25) + 60) * decay(t, 0.5) * 1.1 + m(t) * 0.35); },
  // ---------- Dons ----------
  heal: (rng) => { const w = [[587.3, 0], [880, 0.09], [1174.7, 0.18]].map(([f, at]) => ({ o: new Wave(rng()), f, at })); return render(0.9, 0.35, (t) => w.reduce((s, { o, f, at }) => s + (t > at ? o.sine(f) * swell(t - at, 0.03, 0.2) : 0), 0)); },
  ward: (rng) => { const m = partials(steel(520, rng, 0.35), rng), n = hiss(rng, 1.4); return render(0.8, 0.45, (t) => m(t) * 0.35 * Math.min(1, t * 30) + n(900 + t * 2600) * swell(t, 0.08, 0.1) * 0.6); },
  revive: (rng) => { const w = [293.7, 440, 587.3, 740, 880, 1174.7].map((f, i) => ({ o: new Wave(rng()), f, at: i * 0.12 })), n = hiss(rng, 1.4), b = thump(120, 50, 0.5); return render(2.8, 0.7, (t) => w.reduce((s, { o, f, at }) => s + (t > at ? o.sine(f * (1 + Math.sin(t * 31) * 0.003)) * swell(t - at, 0.4, 0.55) * 0.5 : 0), 0) + n(400 + 3800 * Math.min(1, t / 0.7)) * swell(t, 0.65, 0.3) * 0.7 + (t > 0.65 ? b(t - 0.65) : 0)); },
  // ---------- Chefes ----------
  roar: (rng) => {
    const saws = [1, 1.017, 0.496, 1.51].map(() => new Wave(rng())), f1 = new Filter(), f2 = new Filter(), n = hiss(rng, 0.8), b = thump(100, 26, 1);
    return render(2.6, 0.95, (t) => {
      const e = swell(t, 0.16, 0.75) * (0.75 + 0.25 * Math.sin(t * 160 + Math.sin(t * 37) * 3)), pitch = 82 * (1 + 0.35 * Math.sin(Math.min(1, t / 1.4) * Math.PI)) * (1 + (rng() - 0.5) * 0.05);
      const raw = saws[0].saw(pitch) + saws[1].saw(pitch * 1.017) + saws[2].saw(pitch * 0.496) * 1.2 + n(1400) * 1.6;
      return Math.tanh((f1.run(raw, 620 - t * 130, 3).band * 0.9 + f2.run(raw, 1350 - t * 200, 4).band * 0.5) * 1.5) * e + b(t) * 0.8;
    });
  },
  arrive: (rng) => { const m = partials(bellPartials(73.4, 2.6), rng), b = thump(90, 28, 0.7), n = hiss(rng, 0.7, 'low'); return render(4.5, 0.85, (t) => m(t) * 0.7 + b(t) + n(320) * decay(t, 0.5) * 0.8); },
  quake: (rng) => { const b = thump(75, 30, 0.2), n = hiss(rng, 0.7, 'low'); return render(0.7, 0.7, (t) => b(t) + n(220) * decay(t, 0.12)); },
  // ---------- Jornada ----------
  step: (rng) => { const n = hiss(rng, 0.9), g = hiss(rng, 0.8, 'low'), c = partials(steel(3100 + rng() * 900, rng, 0.03), rng); return render(0.16, 0.3, (t) => g(260 + rng() * 60) * decay(t, 0.03) + n(1500) * decay(t, 0.012) * 0.25 + c(t) * 0.025); },
  loot: (rng) => { const m = partials([[1318.5, 0.6, 0.22], [1975.5, 0.4, 0.16], [2637, 0.2, 0.1]], rng); return render(0.7, 0.35, (t) => m(t)); },
  rare: (rng) => arpeggio(rng, [659.3, 987.8, 1318.5], 0.08, 0.5, 0.45),
  legend: (rng) => { const b = thump(110, 40, 0.5), a = arpeggio(rng, [293.7, 440, 587.3, 740, 880, 1174.7], 0.11, 1.4, 1); return render(a.length / RATE, 0.75, (t, i) => a[i] + b(t) * 0.7); },
  unlock: (rng) => { const a = arpeggio(rng, [220, 329.6, 440, 659.3], 0.16, 1.1, 1), b = thump(100, 44, 0.4); return render(a.length / RATE, 0.65, (t, i) => a[i] + b(t) * 0.6); },
  defeat: (rng) => { const m = partials(bellPartials(87.3, 2.8), rng), w = new Wave(), v = new Wave(), n = hiss(rng, 0.8, 'low'); return render(5, 0.75, (t) => m(t) * 0.8 + (w.sine(55) + v.sine(58.3)) * swell(t, 1, 1.2) * 0.35 + n(260) * swell(t, 0.7, 1) * 0.5); },
  triumph: (rng) => { const f = [73.4, 146.8, 220, 293.7, 349.2, 440].map((x) => partials([[x, 0.6, 1.3], [x * 2.003, 0.25, 0.8], [x * 3.01, 0.12, 0.5]], rng)); return render(4, 0.7, (t) => f.reduce((s, p, i) => s + (t > i * 0.07 ? p(t - i * 0.07) : 0), 0) * Math.min(1, t * 5)); },
  rebirth: (rng) => { const m = partials(bellPartials(73.4, 3.4), rng), n = hiss(rng, 0.9), w = [293.7, 440, 587.3].map((f) => [new Wave(rng()), f] as const); return render(6, 0.9, (t) => m(t) + n(300 + 3400 * decay(t, 1.4)) * decay(t, 1.1) * 0.6 + w.reduce((s, [o, f]) => s + o.sine(f) * swell(t, 1.6, 1.3) * 0.12, 0)); },
  // ---------- Interface ----------
  tick: (rng) => { const m = partials([[1150, 0.5, 0.012], [420, 0.7, 0.02]], rng); return render(0.09, 0.25, (t) => m(t)); },
  level: (rng) => { const m = partials([[293.7, 0.7, 0.14], [587.3, 0.5, 0.12], [880, 0.35, 0.1]], rng), b = thump(140, 70, 0.05); return render(0.5, 0.42, (t) => m(t) + b(t) * 0.6); },
  learn: (rng) => arpeggio(rng, [440, 587.3, 880], 0.07, 0.55, 0.45),
  wear: (rng) => { const m = partials(steel(1750, rng, 0.07), rng), l = hiss(rng, 0.9); return render(0.35, 0.45, (t) => m(t) * 0.3 + l(800) * decay(t, 0.04) + (t > 0.07 ? l(1300) * decay(t - 0.07, 0.02) * 0.7 : 0)); },
  forge: (rng) => { const m = partials(steel(1040, rng, 0.45), rng), b = thump(220, 90, 0.05); return render(1.1, 0.55, (t) => m(t) * 0.4 + b(t)); },
  salvage: (rng) => { const r = rattle(rng, 0.6, 22, 0.4), n = hiss(rng, 0.9); return render(0.6, 0.5, (t, i) => (r[i] ?? 0) + n(1600 * decay(t, 0.2) + 300) * decay(t, 0.16) * 0.6); },
} satisfies Record<string, Maker>;

function bubbles(rng: Rng, seconds: number, count: number, peak: number) {
  const list = Array.from({ length: count }, () => ({ at: rng() * seconds * 0.7, f: 160 + rng() * 520, w: new Wave(), d: 0.02 + rng() * 0.05 }));
  return render(seconds, peak, (t) => list.reduce((s, b) => { const u = t - b.at; return u > 0 && u < b.d * 6 ? s + b.w.sine(b.f * (1 + u * 9)) * decay(u, b.d) * Math.min(1, u * 300) : s; }, 0));
}
function rattle(rng: Rng, seconds: number, count: number, peak: number) {
  const list = Array.from({ length: count }, () => ({ at: rng() ** 1.4 * seconds * 0.75, f: 620 + rng() * 1500, a: 0.4 + rng() * 0.6, w: new Wave(), v: new Wave() }));
  return render(seconds, peak, (t) => list.reduce((s, k) => { const u = t - k.at; return u > 0 && u < 0.09 ? s + (k.w.sine(k.f) + k.v.sine(k.f * 1.73) * 0.5) * decay(u, 0.014) * k.a : s; }, 0));
}
function arpeggio(rng: Rng, notes: number[], gap: number, tail: number, peak: number) {
  const list = notes.map((f, i) => ({ at: i * gap, p: partials([[f, 0.6, tail * 0.35], [f * 2.004, 0.25, tail * 0.2], [f * 3.01, 0.1, tail * 0.12]], rng) }));
  return render(notes.length * gap + tail, peak, (t) => list.reduce((s, n) => (t > n.at ? s + n.p(t - n.at) : s), 0));
}

export type SfxName = keyof typeof SFX;
export const SFX_NAMES = Object.keys(SFX) as SfxName[];
/** Quantas versões de cada som evitam o efeito de metralhadora. */
const VARIED = new Set<SfxName>(['swing', 'heave', 'blade', 'heavy', 'pierce', 'claw', 'magic', 'crit', 'bow', 'hurt', 'step', 'ash', 'hitFire', 'hitBlade', 'hitArrow', 'hitDark', 'hitBlood', 'hitBone', 'hitPoison', 'hitHoly', 'hitFrost', 'hitStorm']);
export const variants = (name: SfxName) => (VARIED.has(name) ? 3 : 1);
export const makeSfx = (name: SfxName, variant = 0) => (SFX[name] as Maker)(seeded(name.length * 977 + name.charCodeAt(0) * 31 + variant * 7919));

const cap = (fx: SkillFx) => (fx[0].toUpperCase() + fx.slice(1)) as Capitalize<SkillFx>;
export const castOf = (fx: SkillFx): SfxName => `cast${cap(fx)}`;
export const hitOf = (fx: SkillFx): SfxName => `hit${cap(fx)}`;

// ---------- Instrumentos de percussão e corda pinçada ----------

/** Nota em que cada amostra foi calculada; as outras notas mudam a velocidade. */
export const TUNED = { bell: 50, box: 74, lute: 50 } as const;
const INSTRUMENTS = {
  bell: (rng) => render(6, 0.8, partials(bellPartials(146.8, 2.6), rng)),
  box: (rng) => render(2.4, 0.6, partials([[587.3, 0.7, 0.55], [1176, 0.14, 0.3], [2360, 0.2, 0.12], [3680, 0.07, 0.05]], rng)),
  lute: (rng) => { const a = pluck(146.8, 0.5, 0.996, rng), b = pluck(147.3, 0.35, 0.995, rng), body = new Filter(); return render(3, 0.7, () => { const v = a() + b() * 0.7; return v * 0.6 + body.run(v, 320, 1.2).band * 0.8; }); },
  drum: (rng) => { const b = thump(130, 58, 0.26), n = hiss(rng, 0.7, 'low'), k = hiss(rng, 0.9); return render(1.2, 0.9, (t) => b(t) + n(700) * decay(t, 0.05) * 0.9 + k(2200) * decay(t, 0.012) * 0.6); },
  taiko: (rng) => { const b = thump(150, 62, 0.26), n = hiss(rng, 0.9), c = thump(320, 180, 0.03); return render(1, 0.9, (t) => b(t) + n(1700) * decay(t, 0.035) * 1.1 + c(t) * 0.5); },
  rim: (rng) => { const m = partials([[430, 0.7, 0.025], [1130, 0.4, 0.015]], rng), n = hiss(rng, 1); return render(0.15, 0.5, (t) => m(t) + n(2400) * decay(t, 0.012) * 0.5); },
  chain: (rng) => { const m = Array.from({ length: 5 }, (_, i) => ({ at: i * 0.05 + rng() * 0.03, p: partials(steel(2300 + rng() * 1600, rng, 0.05), rng) })); return render(0.5, 0.4, (t) => m.reduce((s, k) => (t > k.at ? s + k.p(t - k.at) : s), 0)); },
} satisfies Record<string, Maker>;
export type Struck = keyof typeof INSTRUMENTS;
export const STRUCK = Object.keys(INSTRUMENTS) as Struck[];
export const makeStruck = (name: Struck) => (INSTRUMENTS[name] as Maker)(seeded(name.charCodeAt(1) * 53));

// ---------- Som do lugar ----------

export type Place = Scenery | 'fire';
const LOOP = 11, SEAM = 1.5;

/** Um laço sem emenda: o fim se dissolve no começo. */
export function makePlace(place: Place): Float32Array<ArrayBuffer> {
  const rng = seeded(place.length * 71 + place.charCodeAt(0));
  const drift = (speed: number, phase: number) => (t: number) => 0.5 + 0.3 * Math.sin(t * speed + phase) + 0.2 * Math.sin(t * speed * 2.7 + phase * 3);
  const a = hiss(rng, 0.7, 'low'), b = hiss(rng, 6), c = crackle(rng, 1500, 2), d = crackle(rng, 3000, 1.5), x = drift(0.55, 1), y = drift(0.83, 4), hum = [new Wave(), new Wave(0.3), new Wave(0.6)];
  const rain = hiss(rng, 0.7, 'high');
  const drops = Array.from({ length: 9 }, () => ({ at: rng() * 11, f: 700 + rng() * 900, w: new Wave() }));
  const frogs = Array.from({ length: 5 }, () => ({ at: rng() * 10, f: 95 + rng() * 70, n: 2 + Math.floor(rng() * 4), w: new Wave() }));
  const drip = (t: number) => drops.reduce((s, k) => { const u = t - k.at; return u > 0 && u < 0.3 ? s + k.w.sine(k.f * (1 + u * 3)) * decay(u, 0.035) : s; }, 0);
  const make: Record<Place, (t: number) => number> = {
    ramparts: (t) => a(260 + 420 * x(t)) * (0.4 + x(t)) + b(430 + 260 * y(t)) * y(t) ** 2 * 0.5,
    swamp: (t) => a(300) * 0.3 + rain(4600) * 0.045 + c(26) * 0.03 + b(3900 + 300 * Math.sin(t * 9)) * (0.5 + 0.5 * Math.sin(t * 50)) * y(t) * 0.12 + drip(t) * 0.3
      + frogs.reduce((s, k) => { const u = t - k.at; return u > 0 && u < k.n * 0.24 ? s + Math.tanh(k.w.sine(k.f) * 4) * Math.max(0, Math.sin((u % 0.24) / 0.16 * Math.PI)) * 0.16 : s; }, 0),
    cathedral: (t) => a(170) * 0.9 + (hum[0].sine(65.4) + hum[1].sine(98.2) * 0.5 + hum[2].sine(131.1) * 0.25) * 0.045 * (0.5 + x(t)) + b(900 + 700 * y(t)) * x(t) ** 3 * 0.12 + drip(t) * 0.05,
    abyss: (t) => a(110 + 60 * x(t)) * 2 + hum[0].sine(41 + x(t) * 3) * 0.12 + c(14) * 0.12 + d(5) * 0.1,
    // Vento fino, com rajadas que assobiam entre as pedras de gelo
    frost: (t) => a(420 + 300 * x(t)) * 0.5 + b(1500 + 1500 * x(t) ** 2) * x(t) ** 2 * 0.5 + b(2900 + 500 * Math.sin(t * 1.7)) * y(t) ** 3 * 0.12,
    // Folhas, madeira que range e um sopro de coruja
    grove: (t) => a(340) * 0.35 + rain(3000) * 0.05 * (0.4 + y(t)) + hum[0].sine(74 + Math.sin(t * 5) * 3) * Math.max(0, Math.sin(t * 1.15)) ** 24 * 0.25 + hum[1].sine(392 - 20 * y(t)) * Math.max(0, Math.sin(t * 0.58 + 1)) ** 60 * 0.06 + c(7) * 0.05,
    crypt: (t) => a(150) * 0.8 + hum[0].sine(55) * 0.03 * (0.5 + x(t)) + b(620 + 380 * y(t)) * x(t) ** 2 * 0.16 + drip(t) * 0.16 + d(2.5) * 0.08,
    altar: (t) => a(210 + 120 * x(t)) * 0.8 + (hum[0].sine(49) + hum[1].sine(73.4) * 0.6 + hum[2].sine(196) * 0.12 * y(t)) * 0.05 + c(8) * 0.09 + b(1100 + 600 * y(t)) * y(t) ** 3 * 0.2,
    fire: (t) => a(420) * (0.35 + 0.3 * x(t * 3)) + c(16) * 0.16 + d(9) * 0.15,
  };
  const long = render(LOOP + SEAM, 1, (t) => make[place](t)), n = LOOP * RATE, s = SEAM * RATE, out = long.slice(0, n);
  for (let i = 0; i < s; i++) { const u = i / s; out[i] = long[i] * Math.sqrt(u) + long[n + i] * Math.sqrt(1 - u); }
  let power = 0;
  for (const v of out) power += v * v / n;
  // Todos os lugares soam com a mesma força média.
  const k = Math.min(0.11 / Math.sqrt(power), 0.95);
  return out.map((v) => Math.max(-0.95, Math.min(0.95, v * k)));
}

/** Resposta de uma nave de pedra, para a reverberação. */
export function makeHall(side: number): Float32Array<ArrayBuffer> {
  const rng = seeded(901 + side), f = new Filter();
  return render(3.4, 1, (t) => (t < 0.018 ? 0 : f.run(rng() * 2 - 1, 5200 * decay(t, 0.9) + 350, 0.7).low * decay(t, 0.75)));
}
