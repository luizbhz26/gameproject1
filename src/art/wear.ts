// Adereços e ombreiras, por camada: atrás do corpo, sobre o tronco, em volta do pescoço (`mid`) e por cima de tudo.
import { mix, type Color } from './pix';
import { as, darker, mat, type Bone, type Mat, type Pt } from './body';
import { BLACK, BONE, BROWN, DARK, GOLD, GREY, ICE, IRON, MOSS, RUST, STONE, TAN, VOID, WHITE, WOOD, type Prop, type Shoulder } from './looks';
import { candle, chain, feather, fire, frame, horn, lantern, leather, lerp, metalOf, skull, strand, type Joints, type Kit } from './rig';
import { halo } from './heads';

type Layer = (k: Kit, j: Joints) => void;
interface Piece { far?: Layer; back?: Layer; body?: Layer; mid?: Layer; top?: Layer }

const noose = (k: Kit, at: Pt, len: number, phase: number, doll = false) => {
  const [x, y] = strand(k, at, len, 0.7, TAN, phase, 0.6);
  if (!doll) { k.art.part((p) => { k.art.line(p, [x, y], [x - 1.6, y - 2.4], TAN.tones[4]); k.art.line(p, [x, y], [x + 1.6, y - 2.4], TAN.tones[3]); k.art.line(p, [x - 1.6, y - 2.4], [x + 1.6, y - 3.4], TAN.tones[4]); }); return; }
  // Enforcado em miniatura
  k.art.part((p) => { k.art.tube(p, [[x, y - 1.6, 1.3]], TAN); k.art.tube(p, [[x + 0.3, y - 3.6, 1.2], [x + 0.2, y - 7, 1.4]], darker(TAN, 0.2)); k.art.line(p, [x - 0.4, y - 8], [x - 0.6, y - 11], TAN.tones[1]); k.art.line(p, [x + 0.8, y - 8], [x + 0.8, y - 11], TAN.tones[1]); });
};

const plate = (k: Kit, points: Pt[], m: Mat, fold?: (x: number, y: number) => number) => k.art.part((p) => k.art.panel(p, points, m, fold));

const PROPS: Record<Prop, Piece> = {
  // ---------- Atrás da cabeça ----------
  eclipse: {
    far(k, { H }) {
      const { art, pix, look, t } = k, [x, y] = H(-1, 3.4), glow = look.glow, r = 13;
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + t * 0.1, l = r + 3 + (i % 3 ? 0.6 : 4) + Math.sin(t * 2 + i) * 0.8; art.line(pix, [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * l, y + Math.sin(a) * l], i % 3 ? mix(glow, 0x301850, 0.4) : glow); }
      art.orb(x, y, r + 1.2, mix(glow, 0x301850, 0.35)); art.orb(x + 0.5, y + 0.5, r + 0.3, glow); art.orb(x + 1, y + 0.9, r - 0.5, 0xf0dcff); art.orb(x, y, r - 0.7, 0x0d0816);
    },
  },
  halo: { far: (k, { H }) => halo(k, H, false) },
  swords: { far: (k, { H }) => halo(k, H, true) },

  // ---------- Nas costas ----------
  quiver: {
    back(k, { C }) {
      const { art, look } = k;
      for (let i = 0; i < 4; i++) { const a = C(-7 + i * 1.2, 12), b = C(-10.6 + i * 1.7, 21 - (i % 2) * 2); art.part((p) => { art.line(p, a, b, TAN.tones[3]); art.tube(p, [[b[0], b[1], 1.3], [lerp(a[0], b[0], 0.66), lerp(a[1], b[1], 0.66), 0.8]], i % 2 ? WHITE : look.cloth); }); }
      art.part((p) => art.tube(p, [[...C(-9.4, -4), 2.6], [...C(-5.6, 13), 3.2]], BROWN));
      art.part((p) => { art.line(p, C(-8, 11.6), C(-2.6, 13.4), look.trim.tones[4], 1.4); art.line(p, C(-10.4, 1), C(-6.4, 2.4), look.trim.tones[3]); });
    },
  },
  coffin: {
    back(k, { C }) {
      const { art } = k, lid = darker(WOOD, 0.02);
      const box = [[-5, 21], [-15, 23], [-22, 12], [-19, -17], [-8, -18], [-2, 9]] as const;
      plate(k, box.map(([x, y]) => C(x + 2.4, y - 0.6)), darker(WOOD, 0.45));
      plate(k, box.map(([x, y]) => C(x, y)), lid, (x) => Math.sin(x * 1.1) * 0.3);
      art.part((p) => {
        for (let i = 0; i < box.length; i++) { const a = box[i], b = box[(i + 1) % box.length]; art.line(p, C(a[0], a[1]), C(b[0], b[1]), i < 3 ? WOOD.tones[4] : WOOD.tones[1]); }
        art.line(p, C(-11, 17), C(-13.4, -4), GOLD.tones[3], 1.6); art.line(p, C(-17, 9.6), C(-6.4, 8.4), GOLD.tones[3], 1.6);
        for (const [x, y] of [[-14, 21], [-20, 11], [-18, -15], [-9, -16]]) art.dot(p, C(x, y), IRON.tones[4], 1.4, 1.4);
      });
      // Mão que escapa pela fresta
      art.part((p) => { art.tube(p, [[...C(-20, 0), 1.1], [...C(-23.4, -3), 1]], BONE); for (let i = 0; i < 3; i++) art.line(p, C(-23.4, -3), C(-25 + i, -6.4), BONE.tones[3]); });
      chain(k, C(-20, 6), C(-3, 3), 1);
    },
  },
  logs: {
    back(k, { C }) {
      const { art } = k;
      for (let i = 0; i < 4; i++) {
        const a = C(-10 + i * 1.6, -9 + (i % 2) * 3), b = C(-17 + i * 5, 25 - Math.abs(i - 1) * 3);
        fire(k, b[0], b[1], 13, k.look.glow, 5);
        art.part((p) => { art.tube(p, [[...a, 1.7], [...b, 1.5]], darker(WOOD, 0.3)); art.line(p, [lerp(a[0], b[0], 0.7), lerp(a[1], b[1], 0.7)], b, k.look.glow); });
      }
      chain(k, C(-13, 6), C(3, 8), 0.6);
    },
  },
  totem: {
    back(k, { C }) {
      const { art } = k;
      art.part((p) => art.tube(p, [[...C(-9, -14), 1.1], [...C(-12, 28), 1]], WOOD));
      art.part((p) => art.tube(p, [[...C(-19, 21), 0.9], [...C(-4.4, 23.4), 0.9]], BONE));
      for (const [x, y, l] of [[-18.4, 21, 5], [-5, 23, 4]]) { const [a, b] = strand(k, C(x, y), l, 0.5, GREY, x); skull(k, a, b - 1.6, 2.1); }
      const [x, y] = C(-12, 29); skull(k, x, y, 3.2);
      art.part((p) => { art.dot(p, [x + 0.2, y], k.look.glow, 1.2, 1.2); art.dot(p, [x + 2.6, y], k.look.glow, 1, 1.2); });
      for (const s of [-1, 1]) feather(k, C(-12, 25), -1.6 + s * 0.7, 8, 1.1, BLACK);
    },
  },
  /** Costelas gigantes que se abrem como leque. */
  ribfan: {
    back(k, { C }) {
      const w = Math.sin(k.t * 1.6) * 0.6;
      horn(k, C, [-3, 11], [15, 27], 5, 1.7, darker(BONE, 0.4)); horn(k, C, [-4, 9], [-13, 31 + w], 5, 2, darker(BONE, 0.15));
      horn(k, C, [-5, 5], [-22, 23 + w], 6, 2, darker(BONE, 0.06)); horn(k, C, [-5, 0], [-25, 10 + w], 6, 1.9, BONE); horn(k, C, [-5, -5], [-22, -3 + w], 5, 1.6, BONE);
      k.art.part((p) => { for (let i = 0; i < 6; i++) k.art.blob(p, ...C(-6.6, 11 - i * 3.4), 1.8, BONE); });
    },
  },
  /** Mãos de sombra que tecem às costas. */
  voidhands: {
    back(k, { C, hand }) {
      const { art, pix, look, t } = k, m = mat(0x2c1c48);
      for (const [i, x, y] of [[0, -20, 24], [1, -25, 6], [2, 6, 29]]) {
        const w = Math.sin(t * 1.7 + i * 2) * 1.6, e = C(x * 0.62 - 3, y * 0.9 + 6 + w), q = C(x, y + w * 1.4);
        art.part((p) => art.tube(p, [[...C(-4, 8), 2], [...e, 1.7], [...q, 1.3]], m));
        art.part((p) => { art.blob(p, ...q, 1.9, look.trim); for (let f = 0; f < 3; f++) art.line(p, q, [q[0] + (f - 1) * 2.2 + (x > 0 ? 1.4 : -1), q[1] + 4.4], look.trim.tones[4]); });
        for (let s = 0; s < 8; s += 2) { const u = s / 8, v = (s + 1.2) / 8, sag = (z: number): Pt => [lerp(q[0], hand[0], z), lerp(q[1] + 4, hand[1], z) - Math.sin(z * Math.PI) * 5]; art.line(pix, sag(u), sag(v), look.glow); }
      }
    },
  },
  furnace: {
    back(k, { C }) {
      const { art, look, t } = k;
      for (let i = 0; i < 5; i++) { const u = (t * 0.4 + i / 5) % 1; art.orb(C(-11, 27)[0] - u * 7 - k.walk * u * 12 + Math.sin(t * 2 + i) * u * 2, C(-11, 27)[1] + u * 13, 1.4 + u * 1.8, u < 0.3 ? 0x6a5a58 : 0x48424c); }
      art.part((p) => art.tube(p, [[...C(-10, 12), 1.9], [...C(-11, 25), 1.7]], IRON)); art.part((p) => art.tube(p, [[...C(-13, 25), 1.2], [...C(-9, 25.4), 1.2]], look.trim));
      art.part((p) => art.tube(p, [[...C(-10, -4), 5], [...C(-10, 9), 5.6]], IRON));
      art.part((p) => { art.flat(p, [C(-14, 4), C(-7, 4.6), C(-7, -1), C(-14, -1.6)], look.glow); art.flat(p, [C(-13, 2), C(-8, 2.4), C(-8, -0.6), C(-13, -1)], 0xffe49a); for (let i = 0; i < 3; i++) art.line(p, C(-12.6 + i * 2.2, 4), C(-12.6 + i * 2.2, -1.4), VOID); });
      art.part((p) => { art.line(p, C(-15, 8), C(-5, 9), look.trim.tones[3], 1.4); art.line(p, C(-14.6, -5), C(-5.4, -4.6), look.trim.tones[3], 1.4); });
    },
  },
  hooks: {
    back(k, { C }) {
      const { art } = k;
      for (const [x, y, l, ph] of [[-8, 12, 26, 0], [-4, 13, 18, 1.7], [-9, 8, 33, 3]]) {
        const top = C(x, y), sw = k.lag * 1.4 + k.walk * l * 0.5 + 6, end: Pt = [top[0] - sw + Math.sin(k.t * 2.2 + ph) * 1.6, top[1] - l * (1 - k.walk * 0.25)];
        chain(k, top, end, 3);
        art.part((p) => art.tube(p, [[end[0], end[1], 0.8], [end[0] + 0.6, end[1] - 3.4, 0.9], [end[0] - 1.6, end[1] - 5.6, 0.9], [end[0] - 4, end[1] - 4, 0.8], [end[0] - 4, end[1] - 1.6, 0.4]], IRON));
        art.part((p) => art.line(p, [end[0] - 3.8, end[1] - 3], [end[0] - 3.8, end[1] - 1.4], 0xc02028));
      }
    },
  },
  gallows: {
    back(k, { C }) {
      plate(k, [C(-19, 14), C(-19, 17.4), C(16, 15.6), C(16, 12.4)], WOOD);
      k.art.part((p) => { k.art.line(p, C(-18, 16.6), C(15, 14.8), WOOD.tones[4]); for (const x of [-14, 11]) k.art.line(p, C(x, 17), C(x + 0.6, 12.6), BONE.tones[3], 2); });
      noose(k, C(-16, 14), 10, 0); noose(k, C(14, 12.6), 7, 2);
    },
  },
  /** Raízes da mãe do brejo, com os filhos pendurados. */
  roots: {
    back(k, { C }) {
      const w = Math.sin(k.t * 1.2) * 0.8;
      for (const [x, y, bow, r] of [[10, 34, -5, 1.9], [-12, 41, 5, 2.4], [-24, 27, 6, 2.2], [-27, 9, 5, 1.8]]) horn(k, C, [-4, 7], [x + (x < 0 ? -w : w), y + w], bow, r, x > 0 ? darker(WOOD, 0.3) : WOOD, 3);
      noose(k, C(-22, 24), 11, 0, true); noose(k, C(-13, 34), 8, 1.4, true); noose(k, C(-25, 9), 6, 2.6, true);
      if (k.rage) for (const [x, y] of [[-12, 41], [-24, 27], [-27, 9]]) { const [fx, fy] = C(x, y); fire(k, fx, fy, 9 * k.rage, k.look.glow, 5); }
    },
  },
  arrows: {
    back(k, { C }) {
      const { art } = k;
      for (const [x, y, a] of [[-5, 9, 2.6], [-6, 4, 3], [-3, 12, 2.2]]) { const s = C(x, y), e: Pt = [s[0] + Math.cos(a) * 12, s[1] + Math.sin(a) * 12]; art.part((p) => { art.line(p, s, e, TAN.tones[3]); art.tube(p, [[...e, 1.2], [lerp(s[0], e[0], 0.75), lerp(s[1], e[1], 0.75), 0.8]], GREY); }); }
    },
  },
  /** Balança da lei, erguida às costas. */
  scales: {
    back(k, { C }) {
      const { art } = k, tilt = Math.sin(k.t * 1.1) * 1.4 + k.lag * 0.3;
      art.part((p) => art.tube(p, [[...C(-7, -4), 1.2], [...C(-9, 29), 1.1]], GOLD));
      const l = C(-19, 26 + tilt), r = C(3, 27.6 - tilt);
      art.part((p) => { art.tube(p, [[...l, 0.8], [...C(-9, 28.6), 1.3], [...r, 0.8]], GOLD); art.blob(p, ...C(-9, 30.4), 1.8, GOLD); });
      for (const q of [l, r]) { const s = Math.sin(k.t * 1.9 + q[0]) * 0.6 - k.lag * 0.4; art.part((p) => { art.line(p, q, [q[0] - 3.4 + s, q[1] - 8], GOLD.tones[1]); art.line(p, q, [q[0] + 3.4 + s, q[1] - 8], GOLD.tones[3]); art.panel(p, [[q[0] - 4.4 + s, q[1] - 8], [q[0] + 4.4 + s, q[1] - 8], [q[0] + 2 + s, q[1] - 10.6], [q[0] - 2 + s, q[1] - 10.6]], GOLD); }); }
      skull(k, l[0], l[1] - 6.6, 1.8);
    },
  },
  tail: {
    back(k, { T }) {
      const { art, look } = k, n = 8, bones: Bone[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n; bones.push([T(-3, 0)[0] - u * 26 - k.lag * u, Math.max(2, T(-3, 0)[1] - Math.sin(u * 1.9) * 25 + u * u * 14 + Math.sin(k.t * 2.4 - u * 4) * u * 3), 3.2 * (1 - u) + 0.8]); }
      art.part((p) => art.tube(p, bones, look.body));
      const [x, y] = bones[n];
      plate(k, [[x + 1, y - 2], [x - 1.4, y - 3.4], [x - 6, y + 3], [x + 0.4, y + 2.4]], look.trim);
      if (look.scale > 1.5) fire(k, x - 3, y + 1, 9, look.glow, 4);
    },
  },

  // ---------- Sobre o tronco ----------
  tabard: {
    body(k, { C, T, pelvis }) {
      const { art, look } = k, b = look.bulk, s = Math.sin(k.t * 2.3) * 0.6 - k.walk * 3.4 - k.lag * 0.5;
      const end = Math.max(9, pelvis[1] - 17), x0 = T(-1.6, 0)[0] + s, x1 = T(4.2 * b, 0)[0] + s;
      plate(k, [C(-2.4, 10.6), C(3.8 * b, 10.8), C(4 * b, 1), T(4.6 * b, 1), [x1 + 0.4, end + 1], [(x0 + x1) / 2, end - 2.6], [x0 - 0.4, end + 1.4], T(-2, 1), C(-1.8, 1)], look.cloth, (x, y) => Math.sin(x * 0.8 + y * 0.05) * 0.5);
      art.part((p) => { art.line(p, [x0 - 0.2, end + 2.6], [(x0 + x1) / 2, end - 0.6], look.trim.tones[3]); art.line(p, [(x0 + x1) / 2, end - 0.6], [x1, end + 2.4], look.trim.tones[4]); });
      // Coroa partida, sol negro ou balança: o brasão
      art.part((p) => {
        const m = look.trim.tones;
        if (look.head === 'crescent') { art.blob(p, ...C(1.2, 6.4), 2.5, look.trim); art.dot(p, C(0.8, 7), VOID, 2.4, 2.4); }
        else if (look.head === 'judge') { art.line(p, C(1.4, 9.4), C(1.4, 3), m[4]); art.line(p, C(-1, 8), C(4, 8), m[4]); art.dot(p, C(-1, 6.4), m[3], 1.6, 1); art.dot(p, C(3.4, 6.4), m[3], 1.6, 1); }
        else { art.flat(p, [C(-1, 8.4), C(-0.6, 4), C(3.6, 4), C(4, 8.4), C(2.6, 6), C(1.4, 9), C(0.4, 6)], m[3]); art.line(p, C(2, 7), C(1.2, 3.6), look.cloth.tones[0]); }
      });
      art.part((p) => { art.tube(p, [[...T(-4.8 * b, 1.3), 1.4], [...T(4.7 * b, 1.3), 1.4]], leather); art.blob(p, ...T(1.8, 1.3), 1.9, metalOf(look.trim)); });
    },
  },
  rosary: {
    body(k, { C, T }) {
      const { art, look } = k, n = 14;
      art.part((p) => { for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, [x, y] = C(1.4 + u * 3.4, 12 - (1 - u * u) * 9); art.dot(p, [x - k.lag * (1 - u * u) * 0.3, y], BONE.tones[i % 2 ? 4 : 2], 1.2, 1.4); } });
      const s = Math.sin(k.t * 2) * 0.5 - k.lag * 0.4, [x, y] = T(1.6, 6);
      art.part((p) => { const m = metalOf(look.trim).tones; art.line(p, [x + s, y + 3], [x + s, y - 3], m[4], 1.3); art.line(p, [x + s - 1.6, y + 1], [x + s + 1.8, y + 1], m[4], 1.3); });
    },
  },
  chains: {
    body(k, { C, T }) {
      const b = k.look.bulk;
      chain(k, C(-6 * b, 10), T(5 * b, 4), 2.4); chain(k, C(5.4 * b, 10), T(-4.6 * b, 3), 2.4);
      const [x, y] = C(0.4, 5);
      k.art.part((p) => { k.art.blob(p, x, y - 1.4, 2, IRON); k.art.dot(p, [x - 0.4, y - 1.4], VOID, 1.2, 1.6); });
      strand(k, T(-4 * b, 1), 11, 0.9, IRON, 1, 0.8);
    },
  },
  ribcage: {
    body(k, { C, T }) {
      const { art, look } = k, b = look.bulk, [x, y] = C(1, 5);
      art.part((p) => art.flat(p, [C(-4 * b, 11), C(5 * b, 11), C(4 * b, 0), C(-3 * b, 0)], VOID));
      art.orb(x, y, 2.6 + Math.sin(k.t * 3) * 0.4, mix(look.glow, 0x102028, 0.45)); art.orb(x, y, 1.3, look.glow);
      art.part((p) => { for (let i = 0; i < 5; i++) { const h = 11 - i * 2.6, w = 1 - i * 0.07; art.tube(p, [[...C(-5.6 * b * w, h - 0.6), 0.8], [...C(-2.6, h - 1.9), 0.9], [...C(1.6, h - 1.2), 0.7]], BONE); art.tube(p, [[...C(1.8, h - 1.2), 0.7], [...C(4, h - 1.8), 0.8], [...C(5.6 * b * w, h - 0.4), 0.6]], BONE); } });
      art.part((p) => { art.tube(p, [[...C(1.7, 12), 1.1], [...C(1.7, 1), 0.8]], BONE); });
      art.part((p) => { for (let i = 0; i < 3; i++) art.dot(p, T(1.4, 5.4 - i * 1.8), BONE.tones[3], 2, 1.2); });
    },
  },
  apron: {
    body(k, { C, T, pelvis }) {
      const { art, look } = k, b = look.bulk, s = Math.sin(k.t * 2.1) * 0.5 - k.walk * 3 - k.lag * 0.4, end = Math.max(7, pelvis[1] - 21);
      const m = look.head === 'hangman' ? mat(0x6e4a3e) : darker(BROWN, 0.05);
      plate(k, [C(-2.6 * b, 9.6), C(3.6 * b, 9.8), C(4.6 * b, 2), T(5 * b, 0), [T(5.6 * b, 0)[0] + s, end + 2], [T(1, 0)[0] + s, end], [T(-4.4 * b, 0)[0] + s, end + 1.6], T(-4.8 * b, 0), C(-4 * b, 2)], m, (x, y) => Math.sin(x * 0.55 + y * 0.08) * 0.4);
      art.part((p) => { art.line(p, C(-2.4 * b, 9.4), C(-4.4 * b, 13), m.tones[3], 1.3); art.line(p, C(3.4 * b, 9.6), C(4 * b, 13), m.tones[3], 1.3); art.line(p, T(-4.8 * b, 1.4), T(5 * b, 1.4), look.trim.tones[3], 1.8); });
      if (look.head === 'hangman') art.part((p) => { for (const [x, y, w] of [[-1, 5, 3], [1.6, 2, 2.4], [2.6, 7, 1.6]]) art.dot(p, C(x, y), 0x8a1820, w, w * 0.8); art.dot(p, [T(2, 0)[0] + s, end + 9], 0x9a1c24, 3, 5); art.dot(p, [T(-2, 0)[0] + s, end + 6], 0x7a161e, 2, 3); });
      else { // Tenazes e martelinho no cinto
        art.part((p) => { const [x, y] = T(-2.4 * b, 0); art.line(p, [x, y + 1], [x - 1 + s * 0.4, y - 8], IRON.tones[4], 1.3); art.line(p, [x + 2, y + 1], [x + 1 + s * 0.4, y - 7], IRON.tones[3], 1.3); art.tube(p, [[x + 3.4, y - 6, 1.2], [x + 7, y - 6, 1.2]], IRON); art.line(p, [x + 5, y + 1], [x + 5, y - 5], WOOD.tones[4]); });
      }
    },
  },
  overskirt: {
    body(k, { T, pelvis }) {
      const { art, look } = k, b = look.bulk, s = Math.sin(k.t * 2.1) * 0.7 - k.walk * 5 - k.lag * 0.7, y = pelvis[1];
      plate(k, [T(-5 * b, 2.6), T(-0.6, 2.6), [T(-2.6, 0)[0] + s * 0.5, y * 0.6], [T(-6, 0)[0] + s, y * 0.3], [T(-9.6 * b, 0)[0] + s, y * 0.38], [T(-7.4 * b, 0)[0] + s * 0.4, y * 0.72]], look.cloth, (x, v) => Math.sin(x * 0.9 - v * 0.24));
      art.part((p) => { art.line(p, T(-0.6, 2.4), [T(-2.6, 0)[0] + s * 0.5, y * 0.6], look.trim.tones[3]); art.line(p, [T(-2.6, 0)[0] + s * 0.5, y * 0.6], [T(-6, 0)[0] + s, y * 0.3], look.trim.tones[3]); art.line(p, [T(-6, 0)[0] + s, y * 0.3], [T(-9.6 * b, 0)[0] + s, y * 0.38], look.trim.tones[2]); });
    },
  },
  fur: {
    mid(k, { C }) {
      const { art, look } = k, b = look.bulk, m = look.scale > 1.5 ? mat(0xc4b8a6) : mat(0x6a5a4c);
      for (const row of [0, 1]) art.part((p) => { for (let i = 0; i <= 7; i++) { const u = i / 7, x = lerp(-7.6 * b, 7 * b, u), y = 13.4 - row * 0.2 - Math.abs(u - 0.5) * 3.4; art.tube(p, [[...C(x, y + (row ? 1.4 : -0.6)), row ? 2.2 : 2.4], [...C(x + (u - 0.5) * 2 - 0.6, y - (row ? 0.4 : 2.6)), 0.6]], row ? m : darker(m, 0.2)); } });
      if (look.scale > 1.5) art.part((p) => { for (let i = 0; i < 5; i++) art.dot(p, C(-6 * b + i * 3.2, 12.6 - (i % 2) * 1.6), VOID, 1, 1.8); });
    },
  },
  plumage: {
    mid(k, { C }) {
      const b = k.look.bulk, w = Math.sin(k.t * 2) * 0.05 + k.lag * 0.03;
      for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) { const u = i / 6; feather(k, C(lerp(-6.4 * b, 6 * b, u), 13.4 - row * 0.4 - Math.abs(u - 0.5) * 2.4), -1.57 + (u - 0.5) * 1.5 - w, (row ? 6.4 : 10.4) - Math.abs(u - 0.4) * 2, 1.6, row ? mat(0x3c405a) : BLACK); }
    },
  },
  mantle: {
    mid(k, { C }) {
      const { art, look } = k, b = look.bulk, s = k.lag * 0.4 + k.walk * 1.6, m = look.head === 'ember' ? darker(look.cloth, 0.05) : look.cloth;
      const hem: Pt[] = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8; hem.push(C(lerp(7.6 * b, -9.4 * b, u) - s * u, 3.2 + Math.abs(u - 0.45) * 3 + (i % 2 ? 2 : 0))); }
      plate(k, [C(-3.6 * b, 14), C(3.8 * b, 14), C(7 * b, 10.6), ...hem, C(-8 * b, 9.6)], m, (x, y) => Math.sin(x * 0.75 + y * 0.12) * 0.7);
      art.part((p) => { for (let i = 0; i < 8; i++) art.line(p, hem[i], hem[i + 1], look.trim.tones[i < 4 ? 2 : 3]); });
      art.part((p) => { art.blob(p, ...C(2, 11.6), 1.8, metalOf(look.trim)); art.dot(p, C(1.6, 12), look.glow, 1.2, 1.2); });
    },
  },
  pelt: {
    mid(k, { C }) {
      const { art, look } = k, b = look.bulk, m = mat(0x7a7068), s = k.lag * 0.3 + k.walk;
      art.part((p) => { for (let i = 0; i <= 6; i++) { const u = i / 6, x = lerp(-8 * b, 6.6 * b, u); art.tube(p, [[...C(x, 12.4 - Math.abs(u - 0.5) * 2), 2.6], [...C(x - s - 0.4, 7.4 - (i % 2) * 1.6), 0.5]], m); } });
      // Patas cruzadas no peito
      art.part((p) => { art.tube(p, [[...C(4.4, 11), 1.9], [...C(1.6, 6), 1.5], [...C(1, 3.6), 1.6]], m); art.dot(p, C(0, 2.4), BONE.tones[4], 1, 1.2); art.dot(p, C(1.6, 2.4), BONE.tones[4], 1, 1.2); });
    },
  },
  /** Rachaduras acesas no corpo; pulsam mais forte na fúria. */
  cracks: {
    body(k, { C, T }) {
      const { art, look, t } = k, b = look.bulk, hot = Math.sin(t * 3.2) * 0.5 + 0.5, c = mix(look.glow, 0xfff0b0, hot * 0.4 + k.rage * 0.3);
      const web: [Pt, Pt][] = [[C(-4 * b, 10), C(-1.4, 6)], [C(-1.4, 6), C(2.6, 7.6)], [C(2.6, 7.6), C(4.6 * b, 11)], [C(-1.4, 6), T(-0.4, 5)], [T(-0.4, 5), T(2.6, 2.6)]];
      if (k.rage || look.bulk > 1.4) web.push([C(-4 * b, 10), C(-6 * b, 6)], [C(2.6, 7.6), C(4 * b, 3)], [C(-1.4, 6), C(-4 * b, 2)], [T(-0.4, 5), T(-3 * b, 3)]);
      art.part((p) => { for (const [a, d] of web) art.line(p, a, d, c, 1 + k.rage * 0.4); });
      for (const [a] of web.slice(1, 4)) art.dot(k.pix, a, 0xfff0b0, 1.4 + k.rage, 1.4 + k.rage);
      if (look.bulk > 1.4) { const [x, y] = C(0.6, 6.4); art.orb(x, y, 3 + hot * 0.5 + k.rage, look.glow); art.orb(x, y, 1.7 + k.rage, 0xfff0b0); }
    },
  },
  stars: {
    body(k, { T }) {
      for (let i = 0; i < 13; i++) { const v = Math.sin(k.t * 1.8 + i * 1.9); if (v < -0.3) continue; const [x, y] = T(-5 + ((i * 37) % 11), 1 - ((i * 53) % 23)); k.art.dot(k.pix, [x - k.walk * 3, y], v > 0.75 ? 0xffffff : k.look.glow, v > 0.75 ? 1.3 : 1, 1); }
    },
  },

  // ---------- No cinto ----------
  heads: {
    body(k, { T }) {
      const { art, look } = k, b = look.bulk, big = look.armor === 'flesh';
      for (const [x, l, ph] of [[-4.4 * b, 3.4, 0], [-0.8 * b, 5, 1.6]]) { const [a, y] = strand(k, T(x, 0.6), l, 0.6, look.armor === 'cloth' ? BONE : GREY, ph, 0.6); skull(k, a, y - (big ? 2 : 1.6), big ? 2.8 : 2.1); }
      if (big) art.part((p) => art.line(p, T(-6 * b, 0.6), T(1, 0.4), IRON.tones[4]));
    },
  },
  keys: {
    body(k, { T }) {
      const { art } = k, [x, y] = strand(k, T(-3.4 * k.look.bulk, 0.6), 3.6, 0.6, IRON, 0.6, 0.6);
      art.part((p) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; art.dot(p, [x + Math.cos(a) * 2, y - 2 + Math.sin(a) * 2], GOLD.tones[3]); } });
      art.part((p) => { for (let i = 0; i < 3; i++) { const s = Math.sin(k.t * 2.6 + i) * 0.4; art.line(p, [x - 1.6 + i * 1.6, y - 3.6], [x - 2.4 + i * 2 + s, y - 9 + (i % 2)], GOLD.tones[i === 1 ? 4 : 3], 1.2); art.dot(p, [x - 1.4 + i * 2 + s, y - 8 + (i % 2)], GOLD.tones[4], 1.4, 1.2); } });
    },
  },
  vials: {
    body(k, { T, C }) {
      const { art, look } = k, b = look.bulk, tints: Color[] = [look.glow, 0xc04a5a, look.glow];
      tints.forEach((c, i) => { const [x, y] = T(-4.2 * b + i * 2.7, -0.4); art.part((p) => { art.dot(p, [x - 0.6, y], BROWN.tones[4], 1.4, 1); art.dot(p, [x - 1, y - 1], mix(c, 0x181420, 0.25), 2.2, 3.4); art.dot(p, [x - 1, y - 1.4], c, 1, 2.2); }); });
      art.part((p) => { for (let i = 0; i < 3; i++) art.dot(p, C(-3 * b + i * 2.6, 9 - i * 2.6), mix(look.glow, 0xffffff, 0.2), 1.3, 2); });
    },
  },
  lamp: {
    back(k, { C }) {
      const at = C(15, 26);
      k.art.part((p) => k.art.tube(p, [[...C(-9, 14), 1.2], [...C(-4, 27), 1.1], [...C(6, 31), 1], [...at, 0.8]], WOOD));
      const [x, y] = strand(k, at, 3, 0.5, IRON, 0.4, 0.5);
      lantern(k, x, y, 1.2);
    },
  },
  brazier: {
    body(k, { T }) {
      const [x, y] = strand(k, T(-5 * k.look.bulk, 0.4), 4, 0.5, IRON, 0, 0.5);
      lantern(k, x, y, 1);
    },
  },
  book: {
    top(k, { farHand }) {
      const { art, look, t } = k, x = farHand[0] + 3, y = farHand[1] + 4 + Math.sin(t * 1.8) * 1.2;
      // Páginas soltas em órbita
      for (let i = 0; i < 3; i++) { const a = t * 0.8 + i * 2.1, px = x + Math.cos(a) * 7, py = y + 7 + i * 3 + Math.sin(a) * 2; art.part((p) => art.flat(p, [[px, py], [px + 2 + Math.cos(a), py + 0.8], [px + 1.8 + Math.cos(a), py - 2.4], [px - 0.2, py - 3]], WHITE.tones[i % 2 ? 2 : 3])); }
      plate(k, [[x - 6, y + 2.6], [x, y + 0.2], [x + 6, y + 3], [x + 6, y - 1.4], [x, y - 3.4], [x - 6, y - 1.8]], look.cloth);
      art.part((p) => { art.flat(p, [[x - 5.4, y + 3.4], [x, y + 1.4], [x, y - 1.6], [x - 5.4, y - 0.4]], WHITE.tones[4]); art.flat(p, [[x, y + 1.4], [x + 5.4, y + 3.8], [x + 5.4, y], [x, y - 1.6]], WHITE.tones[2]); for (let i = 0; i < 2; i++) { art.line(p, [x - 4.2, y + 1.8 - i * 1.3], [x - 1.2, y + 0.8 - i * 1.3], look.glow); art.line(p, [x + 1.4, y + 0.8 - i * 1.3], [x + 4.4, y + 2 - i * 1.3], look.cloth.tones[2]); } });
    },
  },

  // ---------- Por cima ----------
  crow: {
    top(k, { near }) {
      const { art, look, t } = k, nod = Math.sin(t * 3.1) > 0.8 ? 0.8 : 0, hop = k.walk * Math.abs(Math.sin(t * 7)) * 2, m = mat(0x343a52);
      const x = near[0] - 5, y = near[1] + 6 + hop, F = frame([x, y], 0);
      art.part((p) => { art.line(p, F(-0.6, -1), F(-0.8, -4), GOLD.tones[1]); art.line(p, F(0.8, -1), F(0.8, -4), GOLD.tones[1]); });
      art.part((p) => art.tube(p, [[...F(1, 0.6), 2.6], [...F(-2.6, -1), 2], [...F(-7, -3.4), 0.9]], m));
      if (k.walk > 0.3) feather(k, F(-0.6, 1.4), 2.2 + Math.sin(t * 16) * 0.5, 9, 1.8, m); else art.part((p) => art.line(p, F(-0.4, 0.6), F(-5, -2), m.tones[4]));
      art.part((p) => { art.blob(p, ...F(1.8, 3.8 - nod), 1.9, m); art.flat(p, [F(3.4, 4.4 - nod), F(6.4, 3.2 - nod), F(3.4, 3 - nod)], GREY.tones[3]); art.dot(p, F(2, 4.4 - nod), look.glow); });
    },
  },
  candle: { top(k, { near }) { candle(k, near[0] - 3.2, near[1] + 5.4, 3.2); candle(k, near[0] + 0.2, near[1] + 6, 2); } },
  algae: {
    top(k, { near, far, hand, T, C }) {
      const m = k.look.scale > 1.5 ? MOSS : k.look.cloth === MOSS ? MOSS : mat(0x5c7a3a);
      strand(k, [near[0] - 3, near[1] + 1], 13, 1.2, m, 0); strand(k, [near[0] + 1, near[1] + 1], 9, 1, darker(m, 0.15), 1.4); strand(k, [far[0] + 1.6, far[1] + 1.4], 10, 1, darker(m, 0.2), 2.2);
      strand(k, T(-4, 1), 12, 1.1, m, 0.7); strand(k, [lerp(near[0], hand[0], 0.7), lerp(near[1], hand[1], 0.7) - 1.6], 6, 0.9, m, 2.9);
      // Gotas
      if (k.look.head === 'drowned') for (let i = 0; i < 6; i++) { const u = (k.t * 1.1 + i * 0.37) % 1, [x, y] = C(-8 + ((i * 5) % 17), 8 - (i % 3) * 5); k.art.dot(k.pix, [x, Math.max(0.5, y - u * u * 34)], i % 2 ? 0xa8d0c8 : 0x6a9a98, 1, 1.8); }
    },
  },
  wisps: {
    top(k, { C }) {
      for (let i = 0; i < 3; i++) { const a = k.t * 0.8 + i * 2.1, [x, y] = C(Math.cos(a) * 15 - 3, 12 + Math.sin(a * 1.4) * 9 + i * 3); if (Math.sin(a) > 0.3) continue; fire(k, x, y, 7, k.look.glow, 4); }
    },
  },
  braid: {
    top(k, { H }) {
      const { art } = k, m = mat(0xa8622e), [x, y] = H(-4.6, -4.6), n = 6, bones: Bone[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n; bones.push([x - 1 - u * 4 - (k.lag * 1.1 + k.walk * 10) * u * u + Math.sin(k.t * 2.4 - u * 3) * u, y - u * 17 * (1 - k.walk * 0.3), i % 2 ? 1.9 : 1.4]); }
      art.part((p) => art.tube(p, bones, m)); art.part((p) => { const [a, c] = bones[n]; art.dot(p, [a - 1, c + 1], GOLD.tones[4], 2, 1.2); });
    },
  },
  noose: {
    top(k, { H }) {
      const { art } = k, s = Math.sin(k.t * 2.2) * 1.4 - k.lag;
      art.part((p) => art.tube(p, [[...H(-2, -6), 0.9], [...H(-5, -2), 0.9], [...H(-7, 6), 0.9], [...H(-6.4 + s * 0.4, 14), 0.9], [...H(-8 + s, 20), 0.8]], TAN));
      art.part((p) => { const [x, y] = H(-8 + s, 20); for (const d of [-1.6, 0, 1.4]) art.line(p, [x, y], [x + d, y + 3], TAN.tones[4]); });
    },
  },
  blood: {
    top(k, { hand, farHand }) {
      const { art, pix } = k;
      for (const [i, q] of [hand, farHand].entries()) { art.part((p) => { art.dot(p, [q[0] - 1, q[1] + 1], 0xa81c26, 2, 2); }); const u = (k.t * 0.9 + i * 0.5) % 1; art.dot(pix, [q[0], Math.max(0.5, q[1] - 2 - u * u * 28)], 0xc0242e, 1, 1.8); }
    },
  },
  plume: {
    far(k, { H }) {
      const { art, look } = k, s = Math.sin(k.t * 2.6) * 0.8 + k.lag * 0.7 + k.walk * 3;
      art.part((p) => art.tube(p, [[...H(1, 7), 1.6], [...H(-3, 9.4), 2.7], [...H(-8 - s * 0.4, 7.4), 2.8], [...H(-11.6 - s, 1.6 + s * 0.4), 2], [...H(-13 - s * 1.3, -5 + s * 0.8), 0.7]], look.cloth));
      art.part((p) => { art.line(p, H(-2, 10), H(-8 - s * 0.4, 8.4), look.cloth.tones[4]); art.line(p, H(-7 - s * 0.4, 6), H(-11 - s, 0), look.cloth.tones[0]); });
    },
  },
  wingedHelm: {
    far(k, { H }) { for (let i = 0; i < 3; i++) feather(k, H(2, 4), 1.9 - i * 0.24, 13 - i * 2.6, 1.7, darker(WHITE, 0.35)); },
    top(k, { H }) { for (let i = 0; i < 4; i++) feather(k, H(-3.4, 1 + i * 0.6), 2.9 - i * 0.32, 8 + i * 2, 1.8, i % 2 ? WHITE : darker(WHITE, 0.1)); k.art.part((p) => k.art.blob(p, ...H(-3, 1), 1.8, GOLD)); },
  },
  // ---------- Marcas dos chefes ----------
  /** Buraco no peito do rei: costelas em volta de uma brasa que ainda pulsa. */
  wound: {
    body(k, { C }) {
      const { art, look, rage } = k, beat = Math.max(0, Math.sin(k.t * 2.6)) ** 3, [x, y] = C(1.2, 3.8);
      art.part((p) => art.flat(p, [C(-2.6, 5.4), C(-1.6, 7.6), C(0.6, 7), C(2.4, 8.4), C(4.4, 6.6), C(4.8, 2.8), C(3.4, -0.2), C(1.2, 0.6), C(-1, -0.8), C(-2.2, 2)], VOID));
      art.orb(x, y, 2.6 + beat * 0.7 + rage, mix(look.glow, 0x300808, 0.45)); art.orb(x, y, 1.6 + beat * 0.6 + rage, look.glow); art.orb(x, y, 0.7 + beat * 0.4, 0xffe8b0);
      art.part((p) => { for (const h of [6.4, 4.2, 2]) { art.tube(p, [[...C(-2.6, h), 0.6], [...C(-0.4, h - 1), 0.5]], BONE); art.tube(p, [[...C(4.8, h - 0.4), 0.6], [...C(2.8, h - 1.2), 0.5]], BONE); } });
    },
  },
  /** Espadas e lança que nunca foram arrancadas das costas. */
  impaled: {
    back(k, { C }) {
      const { art } = k, w = Math.sin(k.t * 1.5) * 0.02;
      for (const [i, [x, y, a, l]] of ([[-3, 4, 2.75, 24], [-4, 9, 2.35, 28], [-1, 12, 1.95, 23]] as const).entries()) {
        const s = C(x, y), c = Math.cos(a + w), n = Math.sin(a + w), P = (d: number, e = 0): Pt => [s[0] + c * d - n * e, s[1] + n * d + c * e], m = i === 1 ? RUST : IRON;
        art.part((p) => { art.flat(p, [P(0, 1.5), P(l - 8, 1.7), P(l - 8, 0), P(0, 0)], m.tones[3]); art.flat(p, [P(0, 0), P(l - 8, 0), P(l - 8, -1.7), P(0, -1.5)], m.tones[1]); });
        art.part((p) => { art.tube(p, [[...P(l - 7, -4), 0.9], [...P(l - 8, 0), 1.3], [...P(l - 7, 4), 0.9]], i === 1 ? GOLD : IRON); art.tube(p, [[...P(l - 7), 0.9], [...P(l - 1), 0.9]], BROWN); art.blob(p, ...P(l), 1.5, i === 1 ? GOLD : IRON); });
        // Farrapo amarrado ao cabo
        if (i !== 1) strand(k, P(l - 5), 9, 1.1, k.look.cloth, i * 2);
      }
    },
  },
  /** Lanternas penduradas nos galhos; em cada uma, um par de olhos. */
  lanterns: {
    back(k, { C }) {
      for (const [i, [x, y, l]] of ([[-17, 36, 6], [-27, 22, 7], [7, 34, 5]] as const).entries()) {
        const at = C(x, y), sway = Math.sin(k.t * 1.5 + i * 2) * 1.2 - k.lag * 0.6, e: Pt = [at[0] + sway, at[1] - l];
        k.art.part((p) => k.art.line(p, at, e, WOOD.tones[1]));
        lantern(k, e[0], e[1], 1.05);
        if ((k.t + i * 1.3) % 3.4 > 0.15) { k.art.dot(k.pix, [e[0] - 1, e[1] - 2.6], VOID, 0.8, 1.4); k.art.dot(k.pix, [e[0] + 0.8, e[1] - 2.6], VOID, 0.8, 1.4); }
      }
    },
  },
  /** Bocarra no ventre do Senhor do Abismo. */
  maw: {
    body(k, { T }) {
      const { art, look, rage } = k, open = 1.5 + Math.sin(k.t * 1.5) * 0.5 + rage * 1.4, b = look.bulk, n = 6;
      const up: Pt[] = [], low: Pt[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, h = (1 - u * u) * open; up.push(T(0.8 + u * 4 * b, 5 + h)); low.push(T(0.8 + u * 4 * b, 5 - h * 1.2)); }
      art.part((p) => art.flat(p, [...up, ...low.slice().reverse()], mix(look.glow, 0x400800, 0.35)));
      const [x, y] = T(0.8, 4.8);
      art.orb(x, y, open * 0.8, look.glow); art.orb(x, y, open * 0.4, 0xfff0b0);
      art.part((p) => { for (let i = 1; i < n; i++) { art.tube(p, [[...up[i], 0.8], [up[i][0] + 0.2, up[i][1] - open * 0.9, 0.2]], BONE); art.tube(p, [[low[i][0] + 0.6, low[i][1], 0.8], [low[i][0] + 0.6, low[i][1] + open * 0.8, 0.2]], BONE); } });
    },
  },

  // ---------- Miudezas que distinguem um inimigo do outro ----------
  bandage: {
    body(k, { C, T }) { const b = k.look.bulk; for (const [y, d] of [[2, 1.2], [4.4, -1], [6.6, 1]]) k.art.part((p) => k.art.tube(p, [[...C(-5 * b, y), 1], [...C(5 * b, y + d), 1]], WRAP)); k.art.dot(k.pix, C(1.4, 4.6), 0x7a1a20, 2.4, 1.8); strand(k, T(-4 * b, 4), 7, 0.9, WRAP, 1); },
  },
  moss: {
    mid(k, { near, C }) { const { art } = k, b = k.look.bulk; art.part((p) => { art.tube(p, [[near[0] - 3, near[1] + 1.6, 1.8], [near[0] + 1, near[1] + 3.4, 1.6]], MOSS); art.tube(p, [[...C(1, 11), 1.4], [...C(4 * b, 9.6), 1.2]], MOSS); }); strand(k, [near[0] - 3, near[1] + 1], 8, 1, MOSS, 2); },
  },
  pouch: {
    body(k, { T }) { const { art } = k, b = k.look.bulk, [x, y] = T(3.6 * b, -0.6); art.part((p) => { art.tube(p, [[x, y - 1, 1.9], [x, y - 2.6, 2.1]], TAN); art.line(p, [x - 1.8, y - 0.8], [x + 1.8, y - 0.8], TAN.tones[0]); }); art.part((p) => { art.line(p, [x - 4, y], [x - 5, y - 8], IRON.tones[3], 1.2); art.line(p, [x - 5.4, y - 1.6], [x - 3, y - 1.4], GOLD.tones[3]); }); },
  },
  // Só para feras (ver `figures.ts`).
  collar: {}, mane: {}, horns: {},
  sacs: {
    back(k, { C }) { const { art, look, t } = k; for (const [i, [x, y, r]] of ([[-8, 10, 4], [-11, 4, 3.4], [-7, -1, 3]] as const).entries()) { const s = r + Math.sin(t * 2 + i * 2) * 0.4; art.part((p) => { art.blob(p, ...C(x, y), s, mat(mix(look.glow, 0x203010, 0.45))); art.dot(p, C(x - 1, y + 1), look.glow, 1.8, 1.8); }); } },
  },

  // ---------- Zonas profundas e ascensões ----------
  icicles: {
    back(k, { C }) { for (const [x, y, tx, ty] of [[-5, 9, -13, 22], [-6, 5, -18, 13], [-3, 11, -5, 25]] as const) horn(k, C, [x, y], [tx, ty], 0, 2.1, darker(ICE, 0.12)); },
    mid(k, { near, far }) { for (const [q, n] of [[far, 2], [near, 4]] as const) for (let i = 0; i < n; i++) horn(k, (x, y) => [q[0] + x, q[1] + y], [-3 + i * 2, 1], [-3.4 + i * 2.2, -5 - (i * 7) % 4], 0, 1, ICE); },
  },
  /** Leque de braços mortos, cada um com sua pena. */
  hands: {
    back(k, { C }) {
      const { art, t, look } = k;
      for (const [i, [x, y]] of ([[-27, -2], [-29, 12], [-24, 25], [-14, 35], [-1, 39], [11, 34]] as const).entries()) {
        const w = Math.sin(t * 1.6 + i * 1.3) * 1.6, e = C(x * 0.56 - 3, y * 0.5 + 9 + w * 0.5), q = C(x + w, y + Math.cos(t * 1.3 + i) * 1.4), m = darker(BONE, i % 2 ? 0.3 : 0.1);
        art.part((p) => art.tube(p, [[...C(-4, 7), 1.5], [...e, 1]], m)); art.part((p) => { art.blob(p, ...e, 1.6, m); art.tube(p, [[...e, 0.9], [...q, 0.8]], m); });
        art.part((p) => { art.blob(p, ...q, 1.7, m); for (let f = -1; f < 2; f++) art.line(p, q, [q[0] + f * 1.9 + Math.sign(x) * 1.2, q[1] + 3.8], m.tones[4]); });
        if (i % 2) art.part((p) => { art.line(p, [q[0] + 2, q[1] - 3], [q[0] - 2, q[1] + 8], WHITE.tones[4]); art.tube(p, [[q[0] - 0.4, q[1] + 4, 0.8], [q[0] - 2.4, q[1] + 9, 1.5]], WHITE); }); else { art.part((p) => art.panel(p, [[q[0] - 3, q[1] + 3], [q[0] + 3, q[1] + 4], [q[0] + 2.4, q[1] + 9], [q[0] - 3, q[1] + 8.4]], WHITE)); art.line(k.pix, [q[0] - 1.6, q[1] + 6], [q[0] + 1.6, q[1] + 6.4], look.glow); }
      }
    },
  },
  /** Rostos pendurados na cintura e nos ombros. */
  masks: {
    body(k, { T }) {
      const { art, look } = k, b = look.bulk, tones = [mat(0xd0b8a0), mat(0xa88c70), mat(0xc4b494)];
      for (const [i, [x, l]] of ([[-5 * b, 4], [-1.4 * b, 6.4], [2.6 * b, 4.4]] as const).entries()) {
        const [a, y] = strand(k, T(x, 0.6), l, 0.5, BROWN, i * 1.7, 0.5), m = tones[i];
        art.part((p) => art.panel(p, [[a - 2, y + 1], [a + 2, y + 1], [a + 2, y - 2.4], [a, y - 4.6], [a - 2, y - 2.4]], m));
        art.part((p) => { art.dot(p, [a - 0.8, y - 0.8], VOID, 0.9, 1); art.dot(p, [a + 1, y - 0.8], VOID, 0.9, 1); art.dot(p, [a + 0.2, y - 2.8], VOID, i === 1 ? 1 : 1.8, i === 1 ? 1.6 : 0.8); });
      }
    },
  },
  /** Raios que saltam entre os ombros, a arma e o chão. */
  storm: {
    top(k, { near, hand, C }) {
      const { art, pix, look, t } = k, step = Math.floor(t * 11);
      for (const [i, [a, b]] of ([[near, hand], [C(-8, 12), near], [C(-9, -2), C(-13, -18)]] as const).entries()) {
        if ((step * 7 + i * 5) % 9 > 3) continue;
        let q: Pt = [a[0], a[1]];
        for (let s = 1; s <= 5; s++) { const u = s / 5, j = s === 5 ? 0 : (((step * 31 + s * 17 + i * 11) % 9) - 4) * 0.9, n: Pt = [lerp(a[0], b[0], u) + j, lerp(a[1], b[1], u) - j * 0.6]; art.line(pix, q, n, s % 2 ? 0xffffff : look.glow); q = n; }
      }
    },
  },
  smoke: {
    back(k, { C }) {
      const { art, look, t } = k;
      for (let i = 0; i < 12; i++) { const u = (t * 0.28 + i / 12) % 1, side = i % 3 - 1, [x, y] = C(-7 + side * 4, 4 + (i % 4) * 4); art.orb(x - u * (7 + k.lag * 2) - k.walk * u * 15 + Math.sin(t * 2 + i * 2) * 2 * u, y + u * 20, 2 + u * 3.6 * (1 - u * 0.5), mix(u < 0.14 ? look.glow : 0x6a6268, 0x242028, Math.min(1, u * 1.1))); }
    },
  },
  briars: {
    mid(k, { C }) {
      const { art } = k, b = k.look.bulk, m = as(mat(0x5a3430), 'bark');
      for (const [y, d] of [[9, -5], [3, 5], [-2, -3]]) { art.part((p) => art.tube(p, [[...C(-5.6 * b, y), 0.9], [...C(0, y + d * 0.5), 1], [...C(5.4 * b, y + d), 0.9]], m)); for (let i = 0; i < 4; i++) { const u = i / 3, [x, h] = C(lerp(-5, 5, u) * b, y + d * u); art.part((p) => art.line(p, [x, h], [x + (i % 2 ? 1 : -1), h + (i % 2 ? 2.6 : -2.4)], m.tones[4])); } }
    },
  },
  /** Partículas que sobem de quem veste um conjunto inteiro ou ascendeu. */
  aura: {
    back(k, { pelvis }) {
      const { art, pix, look, t } = k, c = look.flare ?? look.glow;
      for (let i = 0; i < 12; i++) { const u = (t * (0.3 + (i % 3) * 0.08) + i * 0.37) % 1, x = pelvis[0] + Math.sin(i * 2.4 + t * 0.8) * (17 - u * 7), y = 3 + u * 62; art.dot(pix, [x, y], u < 0.3 ? 0xffffff : mix(c, 0x201828, Math.max(0, u - 0.55) * 1.6), i % 3 ? 1 : 1.5, u < 0.5 ? 2.4 : 1.2); }
    },
  },
  /** Cauda de lobo. */
  brush: {
    back(k, { T }) { const { art, look } = k, o = T(-3, 0), sw = Math.sin(k.t * 2.2) * 2; art.part((p) => art.tube(p, [[...o, 2], [o[0] - 7 - k.lag, o[1] - 5, 3.2], [o[0] - 13 - k.lag * 1.5 - k.walk * 4, o[1] - 13 + sw * 0.4 + k.walk * 5, 3.4], [o[0] - 17 - k.lag * 2 - k.walk * 7, o[1] - 21 + sw + k.walk * 9, 0.5]], look.skin)); },
  },
  /** Pira que arde nas costas. */
  pyreback: {
    back(k, { C }) { const grow = 1 + k.rage * 0.5; for (const [x, y, s] of [[-12, 1, 15], [-9, 8, 21], [-5, 13, 25], [-14, -6, 12], [1, 14, 17]] as const) { const [a, b] = C(x, y); fire(k, a, b, s * grow, k.look.glow, 7); } },
  },
};

const WRAP = as(mat(0x9a8c78), 'fur');

export function wear(k: Kit, j: Joints, layer: keyof Piece) {
  for (const name of k.look.props ?? []) PROPS[name][layer]?.(k, j);
}

/** Ombreira própria de cada traje, sobre o ombro de perto ou o de longe. */
export function pauldron(k: Kit, kind: Shoulder, at: Pt, C: Joints['C'], behind: boolean) {
  const { art, look } = k, s = behind ? 0.8 : 1, side = behind ? 1 : -1;
  const shade = (m: Mat) => (behind ? darker(m) : m), [x, y] = at, o = C(0, 0), u = C(0, 1), up: Pt = [u[0] - o[0], u[1] - o[1]];
  switch (kind) {
    case 'gold':
      for (let i = 2; i >= 0; i--) { const w = (5.6 - i * 0.5) * s, cy = y + 1 - i * 2.6; art.part((p) => { art.tube(p, [[x - w * 0.35, cy, w * 0.72], [x + w * 0.45, cy + 0.4, w * 0.66]], shade(look.body)); if (i < 2) art.line(p, [x - w * 0.9, cy - 1.8], [x + w * 0.9, cy - 1.4], i ? shade(look.body).tones[0] : shade(metalOf(look.trim)).tones[3]); }); }
      if (!behind) art.part((p) => art.blob(p, x, y + 2, 1.6, metalOf(look.trim)));
      break;
    case 'stone':
      plate(k, [[x - 6.6 * s, y - 4], [x - 7.4 * s, y + 2.6], [x - 3, y + 5.4], [x + 4 * s, y + 5], [x + 5.6 * s, y - 1], [x + 4 * s, y - 4.6]], shade(STONE));
      art.part((p) => { art.line(p, [x - 4, y + 3], [x - 1.4, y - 0.6], shade(STONE).tones[0]); art.line(p, [x - 1.4, y - 0.6], [x - 3, y - 3.6], shade(STONE).tones[0]); art.tube(p, [[x - 6 * s, y + 3.4, 1.2], [x - 2, y + 5.2, 1.3]], shade(MOSS)); });
      break;
    case 'crescent':
      art.part((p) => { art.tube(p, [[x + 1.2, y + 1, 4 * s], [x, y - 1.6, 4.4 * s]], shade(look.body)); art.line(p, [x - 3.6, y - 3.4], [x + 3.6, y - 3], shade(look.trim).tones[4]); });
      art.part((p) => { const moon: Bone[] = []; for (let i = 0; i <= 7; i++) { const a = Math.PI * (0.62 + i * 0.13) * 1 + (behind ? -0.9 : 0); moon.push([x + side * -1 + Math.cos(a) * 6.4 * s, y + 3 + Math.sin(a) * 6.4 * s, 0.35 + Math.sin((i / 7) * Math.PI) * 1.5]); } art.tube(p, moon, shade(look.trim)); });
      break;
    case 'skull':
      if (behind) art.part((p) => art.tube(p, [[x, y, 3.4]], shade(BONE)));
      else { skull(k, x - 2.6, y - 0.4, 4.6); horn(k, frame([x - 5, y + 2.4], 0), [0, 0], [-5, 7], 2, 1.3, BONE); art.part((p) => { for (let i = 0; i < 4; i++) art.dot(p, [x - 2.2 + i * 1.3, y - 5], BONE.tones[4], 1, 1.8); }); }
      break;
    case 'spikes':
      for (const [dx, a, l] of [[-3, 0.5, 7], [0, 0.12, 8.6], [2.6, -0.3, 6]]) art.part((p) => art.tube(p, [[x + dx * s, y + 2, 1.7 * s], [x + dx * s + up[0] * l - Math.sin(a) * l, y + 2 + up[1] * l * s, 0.3]], shade(look.trim.metal ? look.trim : IRON)));
      art.part((p) => { art.tube(p, [[x + 1.8, y + 0.4, 3.6 * s], [x - 0.6, y - 1.2, 4.6 * s]], shade(look.armor === 'plate' ? look.body : DARK)); art.line(p, [x - 4.4 * s, y - 3.2], [x + 4 * s, y - 2.6], shade(look.trim).tones[4]); });
      break;
    case 'thorns':
      art.part((p) => art.tube(p, [[x + 1.2, y, 3.2 * s], [x, y - 2, 3.6 * s]], shade(MOSS)));
      if (!behind) for (const [dx, dy, b] of [[-9, 9, 3], [-4, 13, 2], [-11, 2, 3]]) horn(k, frame([x - 1, y + 1], 0), [0, 0], [dx, dy], b, 1.2, WOOD, 3);
      break;
    case 'furnace':
      art.part((p) => { art.tube(p, [[x + 1.4, y + 0.8, 4 * s], [x - 0.4, y - 1, 4.8 * s]], shade(look.trim)); art.line(p, [x - 4.4 * s, y - 3.4], [x + 4 * s, y - 2.8], shade(look.trim).tones[4]); for (const d of [-2.6, 0.4, 3]) art.dot(p, [x + d, y - 1.4], shade(IRON).tones[0], 1.2, 1.2); });
      break;
    case 'plain':
      for (let i = 1; i >= 0; i--) art.part((p) => art.tube(p, [[x - 1.6 * s, y - i * 3, (4.6 - i * 0.5) * s], [x + 1.8 * s, y - i * 3 + 0.3, (4.2 - i * 0.5) * s]], shade(look.body)));
      art.part((p) => { art.dot(p, [x - 2, y + 1], shade(RUST).tones[0], 2, 1.4); art.dot(p, [x + 1, y - 2], shade(RUST).tones[4], 1.4, 1); });
  }
}

