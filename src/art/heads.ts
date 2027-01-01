// Cabeças: elmos, capuzes, máscaras e rostos. Origem no centro do crânio, olhando para a direita.
import { mix, type Pix } from './pix';
import { as, darker, mat, type Bone, type Mat } from './body';
import { ASH, BLACK, BONE, BROWN, CRIMSON, GOLD, GREY, ICE, IRON, MOSS, RUST, STONE, TAN, VOID, WHITE, type Head } from './looks';
import { bell, candle, fire, frame, horn, lerp, metalOf, strand, type Frame, type Kit } from './rig';

/** Olhos em brasa. Na fúria, crescem e deixam rastro. */
export function eyes(k: Kit, p: Pix, H: Frame, y: number, x1 = 1, x2 = 4) {
  const { art, look: { glow }, rage } = k;
  if (rage > 0) {
    const [ax, ay] = H(x1, y), l = 6 * rage + Math.sin(k.t * 13) * rage;
    art.line(p, [ax, ay], [ax - l, ay + l * 0.45], glow);
    art.dot(p, H(x1 - 0.4, y + 0.5), glow, 1.6 + rage * 0.8, 1.2 + rage * 0.8); art.dot(p, H(x2 - 0.3, y + 0.5), glow, 1.2 + rage * 0.6, 1.2 + rage * 0.8);
    art.dot(p, H(x1, y), 0xfff6d8, 1, 1); art.dot(p, H(x2, y), 0xfff6d8, 0.8, 1);
    return;
  }
  if ((k.t + (glow % 7)) % 4.7 < 0.11) return; // pisca
  art.dot(p, H(x1, y), glow, 1.3, 1);
  art.dot(p, H(x2, y), glow, 0.9, 1);
}

function cowl(k: Kit, H: Frame, m: Mat, peak = 0) {
  const { art } = k, back = k.lag * 0.3;
  art.part((p) => art.tube(p, [[...H(-5.4, -7.4), 3], [...H(0, -8.6), 3.2], [...H(4.6, -7.6), 2.6]], darker(m, 0.14)));
  if (peak) art.part((p) => art.tube(p, [[...H(-2, 4.5), 3.6], [...H(-5.6 - back * 0.5, 7 + peak * 0.2), 2.4], [...H(-8.4 - back, 6 + peak * 0.1), 1.3], [...H(-10.4 - back * 1.6, 3), 0.5]], m));
  art.part((p) => art.panel(p, [H(-5, -7), H(-6.4, -1), H(-6.6, 3), H(-4, 6.6), H(-0.4, 7.8), H(3.4, 6.4), H(5.4, 2.6), H(5.4, -1.6), H(3.6, -6.8)], m, (x, y) => Math.sin(x * 0.5 + y * 0.3) * 0.55));
  art.part((p) => art.flat(p, [H(0.2, 3.6), H(2.8, 4.8), H(4.8, 2.4), H(4.9, -1.4), H(3.4, -5.4), H(0.8, -5), H(-0.8, -1)], VOID));
  // Bainha iluminada em volta do rosto
  art.line(k.pix, H(0, 4.2), H(3, 5.4), m.tones[3]); art.line(k.pix, H(3, 5.4), H(5, 2.6), m.tones[3]);
}

/** Rosto descarnado ou caveira. */
function face(k: Kit, H: Frame, bare: boolean) {
  const { art, look } = k, m = look.skin;
  art.part((p) => {
    art.tube(p, [[...H(-1, 1.6), 4.9], [...H(0.8, 1.4), 4.7]], m);
    art.panel(p, [H(-1.8, -1), H(4.9, -0.4), H(4.6, -3.4), H(2.8, -5.8), H(0, -5.4)], m);
  });
  art.part((p) => {
    // Arcada, órbitas e nariz
    art.line(p, H(0, 1.7), H(5, 1.5), m.tones[4]);
    art.flat(p, [H(0, 1), H(2.6, 1), H(2.4, -1), H(0.4, -1)], VOID);
    art.flat(p, [H(3.8, 0.9), H(5.2, 0.8), H(5, -0.9), H(4, -0.9)], VOID);
    art.dot(p, H(3.2, -1.4), bare ? VOID : m.tones[4], 1, 1.4);
    eyes(k, p, H, 0.4, 1, 4.2);
    if (bare) { art.line(p, H(0.8, -4.4), H(4.2, -4.4), VOID); for (let i = 0; i < 4; i++) art.dot(p, H(1 + i, -3.4), i % 2 ? VOID : m.tones[4], 1, 1.3); }
    else { art.line(p, H(1.6, -3.6), H(4.2, -3.5), m.tones[0]); art.line(p, H(-0.4, -1.8), H(1, -3.4), m.tones[1]); }
  });
}

/** Rosto feminino pálido; `eye` diz o que há no lugar dos olhos. */
function maiden(k: Kit, H: Frame, eye: 'open' | 'tears' | 'bound') {
  const { art, look, rage } = k, s = look.skin;
  art.part((p) => art.tube(p, [[...H(0.8, 0.6), 4.3], [...H(1.8, -2), 3.4], [...H(2.6, -4), 1.9]], s));
  art.part((p) => {
    if (eye === 'bound') { art.flat(p, [H(-3, 1.6), H(5.2, 1.4), H(5.2, -0.8), H(-3, -0.8)], look.cloth.tones[1]); art.line(p, H(-3, 1.4), H(5, 1.2), look.trim.tones[3]); }
    else {
      art.line(p, H(0.6, 1.4), H(2, 1.6), s.tones[0]); art.line(p, H(3.6, 1.4), H(4.6, 1.2), s.tones[0]);
      if (rage) eyes(k, p, H, 0, 1.2, 4);
      else { art.dot(p, H(1, 0.2), s.tones[4], 2, 1); art.dot(p, H(1.6, 0.2), VOID, 1); art.dot(p, H(4, 0.2), VOID, 1); }
    }
    if (eye === 'tears') { art.line(p, H(1.4, -0.8), H(1.2, -2.6), 0xa8242c, 0.6); art.dot(p, H(4.2, -1), 0xa8242c, 0.7, 1.6); }
    art.dot(p, H(2.8, -3.4), 0x8a2c30, 1.4, 0.7);
    art.dot(p, H(3.2, -1.4), s.tones[4], 1);
  });
}

function veil(k: Kit, H: Frame, m: Mat, len = 13) {
  const s = Math.sin(k.t * 2) * 0.6 + k.lag * 0.8 + k.walk * 5;
  k.art.part((p) => k.art.panel(p, [H(-1, 6.4), H(-5.4, 3), H(-6.6 - s * 0.2, -3), H(-8.2 - s, -len), H(-5.6 - s, -len - 1.4), H(-3 - s * 0.7, -len + 1), H(2, -9), H(3, 2)], darker(m, 0.12), (x, y) => Math.sin(x * 0.9 + y * 0.15) * 0.8));
}

function wimple(k: Kit, H: Frame, m: Mat) {
  k.art.part((p) => k.art.panel(p, [H(-4.8, -4), H(-5.4, 2), H(-3.4, 5.8), H(0.6, 6.9), H(4, 5), H(4.9, 2.4), H(1.6, 3.4), H(-1.2, 1.6), H(-2, -4.4)], m));
}

function plateHelm(k: Kit, H: Frame, m: Mat) {
  k.art.part((p) => k.art.panel(p, [H(-4.6, -5.6), H(-5.4, 1), H(-3.6, 5.4), H(0.4, 6.6), H(4, 5), H(5.8, 1), H(4.8, -4), H(3, -7), H(0.4, -5.8)], m));
}

const DRAW: Record<Head, (k: Kit, H: Frame) => void> = {
  greathelm(k, H) {
    const { art, look: { body, trim } } = k;
    art.part((p) => art.panel(p, [H(-4.6, -5.4), H(-5.2, 0), H(-4.8, 3.6), H(-2.8, 6), H(0.6, 7), H(3.8, 5.8), H(5.6, 2.6), H(5.6, -2.4), H(4.2, -6), H(0.4, -6.8)], body));
    art.part((p) => { art.line(p, H(2.6, 6.2), H(3, -6), trim.tones[3]); art.line(p, H(-1.4, 2), H(5.4, 2), trim.tones[3]); art.line(p, H(-4.4, -4.6), H(-0.6, -5.6), trim.tones[2]); });
    art.part((p) => {
      art.flat(p, [H(-1, 1), H(5.6, 0.8), H(5.6, -0.7), H(-0.8, -0.5)], VOID);
      eyes(k, p, H, 0.4, 0.6, 4.2);
      for (let i = 0; i < 3; i++) { art.dot(p, H(0.6, -2.4 - i * 1.3), VOID); art.dot(p, H(4.4, -2.4 - i * 1.3), VOID); }
    });
  },
  /** Lápide com visor em cruz, velas derretidas no topo. */
  tomb(k, H) {
    const { art, look: { body } } = k;
    for (const [x, h] of [[-3, 2.4], [0.6, 3.8]]) { const [cx, cy] = H(x, 9.4); candle(k, cx, cy, h); }
    art.part((p) => art.panel(p, [H(-5.2, -6), H(-5.8, 7), H(5.8, 7.2), H(6.2, -2), H(4.8, -6.8), H(0, -7.4)], body));
    art.part((p) => art.panel(p, [H(-6.8, 6.4), H(-6.6, 9), H(-4, 10), H(4.6, 10.2), H(7, 9), H(7.2, 6.4)], STONE));
    art.part((p) => {
      art.flat(p, [H(-1.4, 2), H(6, 1.8), H(6, 0), H(-1.2, 0.2)], VOID); art.flat(p, [H(2, 4.6), H(3.6, 4.6), H(3.6, -5), H(2.2, -5)], VOID);
      eyes(k, p, H, 1.3, 0.6, 4.6);
      art.line(p, H(-4.6, 5), H(-2.6, 1.6), body.tones[0]); art.line(p, H(-2.6, 1.6), H(-3.4, -1.4), body.tones[0]);
    });
  },
  /** Elmo fechado com lua crescente de pé. */
  crescent(k, H) {
    const { art, look: { trim } } = k, body = mix(k.look.body.tones[2], 0x8078a8, 0.45), m = mat(body, true);
    const moon: Bone[] = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.02 + (i / 10) * 0.96); moon.push([...H(0.4 + Math.cos(a) * 7, 11.4 + Math.sin(a) * 6), 0.35 + Math.sin((i / 10) * Math.PI) * 1.7]); }
    art.part((p) => art.tube(p, moon, mat(0xc0b0dc, true)));
    plateHelm(k, H, m);
    art.part((p) => { art.flat(p, [H(-1.4, 2), H(2.6, 0.2), H(5.8, 1.6), H(5.4, -0.4), H(2.8, -1.6), H(-0.8, -0.2)], VOID); eyes(k, p, H, 0.5, 0.6, 4.2); });
    art.part((p) => { art.line(p, H(2.6, 6.2), H(2.8, 0.6), trim.tones[4]); art.line(p, H(2.8, -2.4), H(2.8, -6.4), m.tones[0]); art.line(p, H(-4.6, -3.6), H(-0.4, -4.8), trim.tones[3]); });
  },
  hood(k, H) {
    const { art, look } = k;
    cowl(k, H, look.cloth, 6);
    art.part((p) => art.panel(p, [H(0.4, -1.4), H(4.6, -1.2), H(3.6, -5.2), H(1.4, -5)], darker(look.skin, 0.12)));
    art.part((p) => { eyes(k, p, H, 0.6, 1.2, 3.8); art.line(p, H(2, -3.4), H(3.8, -3.4), look.skin.tones[0]); });
  },
  /** Coroa de ferro sobre o capuz em chamas. */
  ember(k, H) {
    const { art, look } = k;
    for (const [x, y, s] of [[-5, 4, 10], [-1.6, 6, 14], [2, 6, 11]]) { const [fx, fy] = H(x, y); fire(k, fx, fy, s, look.glow, 6); }
    cowl(k, H, darker(look.body, 0.15));
    art.part((p) => { art.panel(p, [H(0.2, -1.6), H(4.8, -1.4), H(3.6, -5.6), H(1.2, -5.2)], ASH); art.line(p, H(1.6, -3.6), H(4, -3.4), look.glow); });
    art.part((p) => eyes(k, p, H, 0.8, 1.2, 3.8));
    for (let i = 0; i < 4; i++) { const x = -5 + i * 3.1; art.part((p) => art.panel(p, [H(x - 1, 4), H(x + 1, 4.4), H(x + (i - 1.5) * 0.7, i === 2 ? 11.4 : 9.4)], look.trim)); }
    art.part((p) => { art.tube(p, [[...H(-6, 3.6), 1.1], [...H(0, 5), 1.2], [...H(5, 3.8), 1]], look.trim); art.dot(p, H(2.6, 5), look.glow, 1.4, 1.4); });
  },
  /** Ferreiro: máscara de solda rebitada, barba trançada. */
  forge(k, H) {
    const { art, look } = k, beard = mat(0x9a4a24);
    art.part((p) => art.tube(p, [[...H(-1, 1.4), 5], [...H(0.6, 1.2), 4.8]], look.skin));
    art.part((p) => art.panel(p, [H(-2.6, -2), H(5, -2.6), H(5, -7), H(3.4, -10.6), H(1, -12.4 + Math.sin(k.t * 2) * 0.3), H(-1, -8)], beard, (x, y) => Math.sin(x * 1.5 + y * 0.2) * 0.8));
    art.part((p) => art.tube(p, [[...H(2.4, -10), 1.5], [...H(2, -11.6), 1.3]], look.trim));
    art.part((p) => art.panel(p, [H(-1.6, 6), H(3, 6.6), H(6.2, 3.4), H(6.4, -2.6), H(4, -4.6), H(-0.6, -3.6), H(-2.2, 1)], look.trim));
    art.part((p) => { art.tube(p, [[...H(-5.4, 2.4), 0.8], [...H(-1.6, 3), 0.8]], BROWN); art.flat(p, [H(0.2, 1.8), H(6, 1.6), H(6, -0.2), H(0.4, 0)], VOID); art.line(p, H(0.8, 0.9), H(5.6, 0.8), look.glow); });
    art.part((p) => { for (const [x, y] of [[-0.6, 4.8], [4.6, 4.2], [-0.4, -2.6], [4.8, -3]]) art.dot(p, H(x, y), look.trim.tones[4]); });
    if (k.rage) eyes(k, k.pix, H, 1);
  },
  veil(k, H) { veil(k, H, k.look.body); maiden(k, H, 'open'); wimple(k, H, k.look.body); },
  /** Touca engomada de abas largas. */
  cornette(k, H) {
    const { art, look } = k, f = Math.sin(k.t * 2.2) * 0.8 - k.lag * 0.4 - k.walk * 2;
    veil(k, H, look.cloth, 14);
    art.part((p) => art.panel(p, [H(1, 5), H(8, 11 + f), H(13.4, 12 + f), H(12.6, 7.6 + f), H(5, 2.4)], darker(WHITE, 0.2)));
    maiden(k, H, 'open');
    wimple(k, H, WHITE);
    art.part((p) => art.panel(p, [H(3.4, 5.6), H(-0.6, 9), H(-8, 13 + f), H(-14.6, 12.6 + f), H(-13, 7.4 + f), H(-5.6, 2)], WHITE));
    art.part((p) => { art.line(p, H(-13.6, 12 + f), H(-1, 5), WHITE.tones[1]); art.line(p, H(-1.6, 3.4), H(4.8, 3), look.trim.tones[3]); art.dot(p, H(2.8, 4.6), look.glow, 1.4, 1.4); });
  },
  /** Coroa de espinhos e lágrimas de sangue. */
  sorrow(k, H) {
    const { art, look } = k;
    veil(k, H, look.cloth, 15);
    maiden(k, H, 'tears');
    wimple(k, H, look.body);
    for (let i = 0; i < 5; i++) art.part((p) => art.line(p, H(-4.6 + i * 2.2, 4), H(-5.6 + i * 2.6, 7 + (i % 2) * 1.4), BROWN.tones[3]));
    art.part((p) => { art.tube(p, [[...H(-5, 3.6), 1], [...H(0, 4.8), 1.1], [...H(5, 3.4), 0.9]], BROWN); for (let i = 0; i < 4; i++) art.dot(p, H(-4 + i * 2.6, 4.2), i % 2 ? BROWN.tones[4] : 0xb02028); });
  },
  /** Mitra negra com um olho que não pisca; o rosto está vendado. */
  oracle(k, H) {
    const { art, look } = k;
    veil(k, H, look.body, 16);
    maiden(k, H, 'bound');
    art.part((p) => art.panel(p, [H(-5.4, 1.6), H(-8.4, 13), H(-5.6, 18.4), H(-1, 15), H(4.6, 17.6), H(6.4, 12.6), H(5, 2.4), H(0.4, 3.2)], look.cloth, (x) => Math.sin(x * 0.7) * 0.4));
    art.part((p) => { art.line(p, H(-5.4, 2.4), H(5, 3.2), look.trim.tones[3], 1.3); art.line(p, H(-8, 13), H(-5.6, 18), look.trim.tones[3]); art.line(p, H(-5.6, 18), H(-1, 14.8), look.trim.tones[4]); art.line(p, H(-1, 14.8), H(4.6, 17.4), look.trim.tones[4]); });
    art.part((p) => { art.panel(p, [H(-3.4, 9), H(0, 11.8), H(3.6, 9.4), H(0, 6.8)], WHITE); art.blob(p, ...H(0.4 + Math.sin(k.t * 0.8) * 0.8, 9.2), 1.7, mat(look.glow)); art.dot(p, H(0.6 + Math.sin(k.t * 0.8) * 0.8, 9.6), VOID, 1, 1.4); });
  },
  face(k, H) { face(k, H, false); },
  /** Chapéu de ferro amassado sobre o rosto podre. */
  kettle(k, H) {
    const { art, look: { body } } = k;
    face(k, H, false);
    art.part((p) => art.panel(p, [H(-5.2, 2.4), H(-4.6, 6), H(-1.4, 8.4), H(2, 8), H(4.8, 5), H(5.2, 2.4)], body));
    art.part((p) => art.panel(p, [H(-9, 1), H(-5, 3.8), H(4.6, 4), H(9, 1.6), H(5, 1.8), H(-4.6, 1.6)], body));
    art.part((p) => { art.line(p, H(-1, 8), H(0.4, 5), VOID); art.line(p, H(-8, 1.8), H(-4.6, 3.6), body.tones[4]); });
    strand(k, H(-4, 1), 8, 0.6, GREY, 1);
  },
  skull(k, H) {
    const { art, look: { cloth } } = k;
    cowl(k, H, darker(cloth, 0.05), 7);
    face(k, H, true);
    art.part((p) => art.tube(p, [[...H(-4.6, -3), 1.8], [...H(-5, 3), 2], [...H(-2, 6.6), 1.9], [...H(2.6, 6.2), 1.4]], cloth));
  },
  /** Crânio queimado, com brasa saindo das rachaduras. */
  bare(k, H) {
    const { art, look } = k;
    const [x, y] = H(-2, 5);
    fire(k, x, y, 9, look.glow, 5);
    face(k, H, true);
    art.part((p) => { art.line(p, H(-4, 4), H(-1, 5), look.glow); art.line(p, H(-1, 5), H(0, 2.6), look.glow); art.line(p, H(-3.6, 0), H(-1.6, -1.6), look.glow); });
  },
  /** Coroa de costelas que se fecha sobre o crânio. */
  ribs(k, H) {
    const { art, look: { cloth } } = k;
    horn(k, H, [-3, 4], [-9, 17], -3, 1.4, darker(BONE, 0.25)); horn(k, H, [2.4, 5], [9, 15], 3, 1.4, darker(BONE, 0.25));
    cowl(k, H, darker(cloth, 0.2));
    face(k, H, true);
    for (const [x, tx, ty] of [[-4.6, -7.4, 13], [-1.6, -2.6, 16.6], [1.6, 2.4, 16], [4.2, 6.6, 11.6]]) horn(k, H, [x, 4], [tx, ty], x < 0 ? -1.6 : 1.6, 1.3, BONE);
    art.part((p) => { art.tube(p, [[...H(-5.8, 3.6), 1.5], [...H(0, 5.2), 1.6], [...H(5, 3.8), 1.3]], BONE); for (let i = 0; i < 4; i++) art.dot(p, H(-4.4 + i * 2.8, 4.4), BONE.tones[0]); });
  },
  /** Não há rosto: só um pedaço de noite dentro do capuz. */
  void(k, H) {
    const { art, look, t } = k, m = look.body;
    art.part((p) => art.tube(p, [[...H(-5.4, -7.4), 3], [...H(0, -8.6), 3.4], [...H(5, -7.6), 2.8]], look.cloth));
    art.part((p) => art.panel(p, [H(-5.4, -7), H(-7, 0), H(-6.8, 5), H(-3.6, 11), H(-0.4 - k.lag * 0.3, 17.6), H(2, 11), H(5.8, 5), H(6.4, 0), H(4.4, -7)], m, (x, y) => Math.sin(x * 0.6 + y * 0.2) * 0.6));
    art.part((p) => art.flat(p, [H(1.2, 8), H(4.6, 4), H(5.4, 0), H(3.8, -5.6), H(0.8, -5.6), H(-1.4, 0), H(-1.2, 4)], 0x07040f));
    art.part((p) => {
      for (let i = 0; i < 6; i++) if (Math.sin(t * 2.4 + i * 2.7) > -0.5) art.dot(p, H(-0.4 + ((i * 2.3) % 5), 5 - i * 1.8), i % 3 ? look.glow : 0xffffff);
      art.line(p, H(0.4, 0.6), H(4.4, 0.6), look.glow); art.dot(p, H(2, 1.4), 0xffffff, 1.4, 1.8);
      art.line(p, H(1.2, 8.4), H(5, 4), look.trim.tones[4]); art.line(p, H(5, 4), H(5.8, 0), look.trim.tones[4]);
    });
  },
  sack(k, H) {
    const { art } = k;
    art.part((p) => art.panel(p, [H(-3.8, -5.6), H(-5.2, -1), H(-5, 3), H(-2.4, 6), H(1, 6.4), H(4, 4.8), H(5.2, 1), H(4.6, -3.4), H(3, -6)], TAN, (x, y) => Math.sin(x * 0.7 + y * 0.8) * 0.45));
    art.part((p) => {
      art.flat(p, [H(0, 1.6), H(2, 1.4), H(1.8, -0.4), H(0.2, -0.2)], VOID); art.flat(p, [H(3.6, 1.4), H(4.9, 1.2), H(4.7, -0.5), H(3.8, -0.4)], VOID);
      eyes(k, p, H, 0.7, 0.7, 3.9);
      art.line(p, H(0.6, -3), H(4.4, -3), TAN.tones[0]);
      for (let i = 0; i < 4; i++) art.line(p, H(0.8 + i, -2.2), H(0.9 + i, -3.8), TAN.tones[0]);
      art.line(p, H(-3.6, 4), H(-2.4, 0.4), TAN.tones[1]);
    });
    art.part((p) => art.tube(p, [[...H(-3.6, -5.6), 1.3], [...H(3.2, -6), 1.2]], k.look.weapon === 'claws' ? BONE : BROWN));
  },
  /** Capuz rubro com focinheira de ferro. */
  hangman(k, H) {
    const { art, look } = k;
    art.part((p) => art.tube(p, [[...H(-6, -7), 3.4], [...H(0, -8.6), 3.4], [...H(5.4, -7.4), 2.8]], look.cloth));
    art.part((p) => art.panel(p, [H(-5, -7), H(-6, 0), H(-5.4, 5), H(-2.6, 8.2), H(1.6, 8.4), H(4.6, 5.4), H(5.6, 0), H(4.6, -7)], look.cloth, (x, y) => Math.sin(x * 0.6 + y * 0.35) * 0.5));
    art.part((p) => { art.flat(p, [H(-0.4, 2.2), H(2.2, 1.6), H(1.8, 0), H(0, 0.4)], VOID); art.flat(p, [H(3.6, 1.6), H(5.4, 2), H(5.2, 0.2), H(3.8, 0)], VOID); eyes(k, p, H, 1.2, 0.8, 4.3); });
    art.part((p) => { art.panel(p, [H(-0.8, -1.4), H(6, -1.4), H(5.4, -7), H(0, -7)], IRON); for (const x of [1, 3, 5]) art.line(p, H(x, -2.6), H(x - 0.2, -6), VOID); art.line(p, H(-5.4, -2), H(-0.6, -1.8), IRON.tones[3], 1.4); });
    art.part((p) => { art.line(p, H(2, 8), H(2.6, 3), CRIMSON.tones[0]); art.line(p, H(-3, 6), H(-2.6, 0), look.cloth.tones[3]); });
  },
  /** Elmo de juiz: lâminas de ouro que caem como peruca, venda gravada. */
  judge(k, H) {
    const { art, look: { body, trim } } = k;
    art.part((p) => art.panel(p, [H(-6.4, -9), H(-7, 2), H(-5.4, 6), H(-1, 6), H(-1, -9.6)], trim));
    plateHelm(k, H, body);
    art.part((p) => art.panel(p, [H(-5.6, 5), H(-5, 11), H(5, 11.4), H(6, 5.2)], body));
    art.part((p) => { art.tube(p, [[...H(-7.6, 4.8), 1.2], [...H(7.6, 5), 1.2]], trim); art.line(p, H(-4.8, 11), H(4.8, 11.4), trim.tones[4]); });
    art.part((p) => { art.flat(p, [H(-1.2, 2.6), H(5.8, 2.6), H(5.6, 0), H(-1, 0)], trim.tones[1]); art.line(p, H(-1, 2.6), H(5.6, 2.6), trim.tones[4]); eyes(k, p, H, 1.2, 0.8, 4); });
    for (let i = 0; i < 3; i++) art.part((p) => art.panel(p, [H(-6.6 + i * 0.4, 2 - i * 3.6), H(-1.8, 2.4 - i * 3.6), H(-1.8, -1.4 - i * 3.6), H(-7 + i * 0.4, -2 - i * 3.6)], trim));
    art.part((p) => { for (let i = 0; i < 3; i++) art.line(p, H(1 + i * 1.6, -2.4), H(1 + i * 1.4, -5), VOID); });
  },
  crown(k, H) {
    const { art, look } = k, s = Math.sin(k.t * 1.8) * 0.6 + k.lag * 0.4;
    art.part((p) => { for (let i = 0; i < 6; i++) art.line(p, H(-5.4 + i * 0.7, 2), H(-10.4 + i * 1.1 - s, -12 - (i % 2) * 3), GREY.tones[i % 2 ? 4 : 2], 1.2); });
    if (k.rage) for (const x of [-4, 0, 4]) { const [fx, fy] = H(x, 5); fire(k, fx, fy, 14 * k.rage, look.glow, 6); }
    face(k, H, true);
    // Barba que desce até o peito, presa por um anel
    art.part((p) => art.panel(p, [H(-0.4, -4.4), H(4.8, -4.6), H(4.2 - s * 0.3, -7.4), H(2.4 - s * 0.6, -11), H(1.4 - s * 0.8, -13.4), H(0.4 - s * 0.6, -10.6), H(-0.8, -7.4)], as(GREY, 'fur'), (x, y) => Math.sin(x * 1.6 + y * 0.2) * 0.8));
    art.part((p) => art.tube(p, [[...H(0.8 - s * 0.7, -10.8), 0.9], [...H(2.6 - s * 0.7, -10.8), 0.9]], look.trim));
    art.part((p) => { for (let i = 0; i < 4; i++) art.line(p, H(0.6 + i * 1.1, -5), H(0.2 + i * 0.9 - s * 0.6, -11 + Math.abs(i - 1.5) * 1.6), GREY.tones[i % 2 ? 3 : 2]); });
    for (let i = 0; i < 5; i++) { const x = -5 + i * 2.5; art.part((p) => art.panel(p, [H(x - 1.3, 4), H(x + 1.3, 4), H(x + (i - 2) * 0.7, i === 1 ? 8.4 : i % 2 ? 14 : 11.6)], look.trim)); }
    art.part((p) => { art.panel(p, [H(-6.2, 5.8), H(6, 5.6), H(6, 2.8), H(-6.2, 3)], look.trim); art.dot(p, H(2.4, 5), look.glow, 1.5, 1.5); for (const x of [-4.6, -1, 5]) art.dot(p, H(x, 4.6), CRIMSON.tones[4], 1, 1); });
  },
  horned(k, H) {
    const { look } = k;
    horn(k, H, [2.8, 3.6], [8.8, 13], -3, 2.1, darker(BONE, 0.28));
    face(k, H, false);
    k.art.part((p) => { for (let i = 0; i < 3; i++) k.art.dot(p, H(1.4 + i * 1.3, -4), BONE.tones[4], 1, i === 1 ? 1 : 2); k.art.line(p, H(-0.4, 2.8), H(5, 2.2), look.skin.tones[0]); });
    horn(k, H, [-2.6, 3.8], [-6, 16], 4, 2.4, BONE);
  },
  /** Pele de lobo por cima do rosto da caçadora. */
  wolf(k, H) {
    const { art, look } = k, fur = mat(0x7a7068), dark = darker(fur, 0.3);
    art.part((p) => art.panel(p, [H(1.4, 8), H(3.6, 13.4), H(5, 7)], dark));
    maiden(k, H, 'open');
    art.part((p) => art.panel(p, [H(3, 1), H(-1.4, 2), H(-2, -3), H(-1.6, -7.6), H(-7.4, -8.4), H(-7, 0), H(-6, 5), H(-2, 7.4), H(2, 7)], fur, (x, y) => Math.sin(x * 1.4 + y * 1.1) * 0.5));
    // Focinho e presas sobre a testa
    art.part((p) => art.tube(p, [[...H(-2.6, 4.6), 3.6], [...H(2, 5.4), 3.1], [...H(6, 4.4), 2.1], [...H(8.8, 3.6), 1.4]], fur));
    art.part((p) => { art.dot(p, H(9.6, 4.6), VOID, 1.4, 1.4); art.dot(p, H(3, 6.6), look.glow, 1.4, 1); for (let i = 0; i < 4; i++) art.dot(p, H(3.4 + i * 1.7, 2.6), BONE.tones[4], 1, i % 2 ? 1 : 1.8); });
    art.part((p) => { art.panel(p, [H(-4.6, 6), H(-3.8, 13.6), H(-0.6, 7.6)], fur); art.line(p, H(-3.4, 11.6), H(-2.6, 7.6), dark.tones[0]); });
  },
  /** Máscara de corvo sob o tricórnio. */
  corvid(k, H) {
    const { art, look } = k;
    cowl(k, H, look.body);
    art.part((p) => art.tube(p, [[...H(2.2, -0.4), 3], [...H(6, -1.4), 2.1], [...H(10, -3.4), 1.3], [...H(13, -6.4), 0.4]], look.trim));
    art.part((p) => { art.line(p, H(3.6, -2.4), H(12, -5.8), look.trim.tones[0]); art.blob(p, ...H(2, 0.9), 1.5, GOLD); art.dot(p, H(1.8, 1.2), look.glow, 1.4, 1.4); });
    art.part((p) => art.panel(p, [H(-4.6, 4), H(-4, 9.4), H(0, 10.4), H(3.8, 9), H(4.8, 3.8)], look.cloth));
    art.part((p) => art.panel(p, [H(-8.4, 8), H(-6.4, 3.4), H(-1, 2.6), H(6, 3), H(11, 6.4), H(5, 5), H(-1, 5), H(-5.4, 5.8)], look.cloth));
    art.part((p) => { art.line(p, H(-8, 7.6), H(-5.4, 5.6), look.trim.tones[4]); art.line(p, H(-5.4, 5.6), H(5, 4.8), look.trim.tones[3]); });
  },
  /** Máscara de gás, capuz de musgo e galhada. */
  antlers(k, H) {
    const { art, look } = k;
    horn(k, H, [2, 5], [9, 19], -3, 1.3, darker(BONE, 0.28), 3);
    cowl(k, H, look.cloth, 5);
    art.part((p) => art.panel(p, [H(-0.6, 3), H(4.8, 2.8), H(5.4, -2), H(3.4, -5.4), H(0, -4.6)], BROWN));
    art.part((p) => { art.tube(p, [[...H(4.4, -3), 2.2], [...H(7.4, -4.4), 2.1]], IRON); art.line(p, H(7, -2.4), H(7.8, -6.2), IRON.tones[4]); });
    art.part((p) => { art.blob(p, ...H(1.4, 0.8), 1.7, mat(look.glow)); art.blob(p, ...H(4.6, 0.8), 1.4, mat(look.glow)); art.dot(p, H(1, 1.4), 0xffffff); });
    horn(k, H, [-2.6, 6], [-8, 21], 3, 1.5, BONE, 4);
  },
  /** Faixas imundas no lugar dos olhos. */
  blind(k, H) {
    const { art, look } = k;
    face(k, H, false);
    art.part((p) => { art.panel(p, [H(-5, 3.4), H(5.4, 2.8), H(5.4, -1.4), H(-4, -1.6)], TAN, (x, y) => Math.sin(y * 1.9 + x * 0.3) * 0.6); });
    art.part((p) => { for (const x of [1.2, 4.2]) { art.dot(p, H(x, 1), 0x5a1418, 1.6, 1.6); art.line(p, H(x, 0), H(x, -3.4), 0x7a1a1e); } });
    strand(k, H(-4.6, 1), 9, 0.9, TAN, 2);
    art.part((p) => art.panel(p, [H(-4.4, -7), H(-6.4, -1), H(-6.4, 3.4), H(-3.6, 7), H(0.4, 7.8), H(4.6, 5.6), H(5.4, 3.4), H(-1, 4), H(-2.8, 0), H(-1.6, -7)], look.cloth, (x, y) => Math.sin(x * 0.6 + y * 0.4) * 0.5));
  },
  /** Rosto coberto por inteiro; velas acesas na cabeça. */
  candles(k, H) {
    const { art, look } = k;
    for (const [x, h] of [[-4, 3], [-0.6, 5], [3, 3.6]]) { const [cx, cy] = H(x, 6); candle(k, cx, cy, h); }
    veil(k, H, look.cloth, 14);
    const s = Math.sin(k.t * 2.1) * 0.5 - k.lag * 0.3;
    art.part((p) => art.panel(p, [H(-4.8, -6), H(-5.4, 2), H(-3, 6), H(1, 6.8), H(4.4, 4.6), H(5.6, 0), H(5.8 + s, -9), H(3 + s, -12), H(0 + s, -9.6)], look.body, (x, y) => Math.sin(x * 0.8 + y * 0.1) * 0.6));
    art.part((p) => { art.line(p, H(2.4, 1), H(3.4, -1), look.body.tones[1]); art.line(p, H(1.8, -6), H(4.4, -6), look.trim.tones[3]); art.line(p, H(3.2, -3.4), H(3.2, -8.4), look.trim.tones[3]); art.dot(p, H(1, 0.6), look.glow, 1.4); art.dot(p, H(4.4, 0.6), look.glow); });
    art.part((p) => art.tube(p, [[...H(-5.2, 4.4), 1.1], [...H(0, 6), 1.2], [...H(4.8, 4.6), 1]], look.trim));
  },
  /** Véu que cobre os olhos e cai em faixas; na fúria, o véu se foi. */
  halo(k, H) {
    const { art, look, rage } = k;
    veil(k, H, look.cloth, 17); veil(k, H, look.body, 13);
    maiden(k, H, 'tears');
    wimple(k, H, look.body);
    if (!rage) {
      const s = Math.sin(k.t * 1.9) * 0.5 - k.lag * 0.4;
      art.part((p) => art.panel(p, [H(-2.4, 4), H(5.2, 3.6), H(5.6 + s, -1), H(5.2 + s, -2.6), H(1.6 + s, -1.6), H(-2 + s, -2.8)], WHITE, (x) => Math.sin(x * 1.3) * 0.6));
      art.part((p) => { art.dot(p, H(1.4, 0.6), look.glow); art.dot(p, H(4.4, 0.6), look.glow); });
    }
    for (let i = 0; i < 5; i++) art.part((p) => art.panel(p, [H(-4.8 + i * 2.2, 4.4), H(-3 + i * 2.2, 4.4), H(-5 + i * 2.7, 9 + (i === 2 ? 3 : i % 2))], look.trim));
    art.part((p) => { art.line(p, H(-5, 4), H(5, 3.8), look.trim.tones[4], 1.3); art.dot(p, H(2.6, 5), look.glow, 1.4, 1.4); });
  },
  hat(k, H) {
    const { art, look } = k, { cloth, trim } = look, s = Math.sin(k.t * 1.8) * 0.5 + k.lag * 0.4 + k.walk * 1.5;
    art.part((p) => art.panel(p, [H(-5, 2), H(0.6, 1), H(-0.6, -7), H(-2.4 - s, -13.4), H(-3.8 - s, -10.4), H(-5.6 - s, -15), H(-7 - s, -10.6), H(-9 - s, -12)], GREY, (x, y) => Math.sin(x * 1.5 + y * 0.25)));
    face(k, H, false);
    art.part((p) => art.tube(p, [[...H(3.8, -0.2), 1.4], [...H(6.4, -1.4), 1.1], [...H(8, -3.4), 0.6]], look.skin));
    art.part((p) => art.panel(p, [H(-5, 3), H(-4.4, 9), H(-6, 13), H(-9, 16), H(-13.6 - s, 13 - s * 0.6), H(-9.6, 20), H(-3, 18.4), H(1.8, 12), H(4.8, 3.4)], cloth, (x, y) => Math.sin(y * 0.8 + x * 0.3) * 0.6));
    art.part((p) => art.panel(p, [H(-13.6, 1), H(-6, 5), H(5, 5.2), H(13, 1.4), H(5, 2.2), H(-5, 2)], cloth));
    art.part((p) => { art.line(p, H(-4.8, 5.6), H(4.6, 5.8), trim.tones[3], 1.4); art.line(p, H(-13, 1.4), H(-6, 4.8), cloth.tones[4]); });
    // Cogumelos na aba
    for (const [x, r] of [[-3.6, 1.7], [-6.2, 1.2]]) art.part((p) => { art.line(p, H(x, 5.4), H(x, 7.4), BONE.tones[3]); art.tube(p, [[...H(x - r * 0.7, 8), r * 0.7], [...H(x + r * 0.7, 8), r * 0.7]], mat(look.glow, false)); });
    if (k.rage) for (const x of [-5, 4]) { const [fx, fy] = H(x, 6); fire(k, fx, fy, 12 * k.rage, look.glow, 5); }
  },
  /** Um sino no lugar da cabeça. */
  bell(k, H) {
    const { art, look } = k;
    art.part((p) => art.tube(p, [[...H(0, -6), 4], [...H(0.6, -2), 4]], VOID_CLOTH));
    bell(k, H(0.4, 10.6), Math.sin(k.t * 1.3) * 0.05 - 0.04, 1.32, look.blade);
    art.part((p) => { art.dot(p, H(1, 3.4), look.glow, 1.4, 1.6); art.dot(p, H(4.4, 3.4), look.glow, 1.2, 1.6); });
    art.part((p) => art.tube(p, [[...H(-0.8, 11.6), 0.9], [...H(0.4, 13.4), 0.9], [...H(1.8, 11.6), 0.9]], IRON));
  },
  /** Elmo de grade enferrujada, cabeleira de algas. */
  drowned(k, H) {
    const { art, look } = k;
    for (let i = 0; i < 3; i++) strand(k, H(-4.6 + i * 1.4, 4), 15 - i * 2.4, 1.3, i % 2 ? MOSS : look.cloth, i * 1.7);
    art.part((p) => art.panel(p, [H(-5, -6), H(-5.8, 1), H(-4, 5.6), H(0, 7.6), H(4.4, 5.6), H(6.4, 1), H(5.6, -4.6), H(3, -7)], look.body));
    art.part((p) => { art.flat(p, [H(-0.6, 3), H(5.8, 2.6), H(5.2, -4), H(0.4, -4.4)], VOID); eyes(k, p, H, 0.8, 1, 4.2); });
    art.part((p) => { for (let i = 0; i < 4; i++) art.line(p, H(0.2 + i * 1.7, 3), H(0.8 + i * 1.4, -4.2), RUST.tones[i % 2 ? 2 : 3]); art.line(p, H(-0.6, -1), H(5.6, -1), RUST.tones[2]); });
    art.part((p) => art.tube(p, [[...H(-5, 3), 1.5], [...H(-2, 7), 1.9], [...H(3, 6.8), 1.3], [...H(4.6, 4.6), 0.7]], MOSS));
    strand(k, H(3.4, 6), 7, 0.9, MOSS, 3);
    // Cracas
    art.part((p) => { for (const [x, y] of [[-3.4, -1], [-2.4, -3.2], [-4, 1.4]]) { art.dot(p, H(x, y), BONE.tones[4], 1.4, 1.4); art.dot(p, H(x + 0.4, y - 0.4), VOID); } });
  },
  /** Elmo calcinado com labareda por penacho. */
  pyre(k, H) {
    const { art, look } = k;
    for (const [x, y, s] of [[-5, 2, 10], [-3, 5, 15], [0, 6, 12]]) { const [fx, fy] = H(x, y); fire(k, fx, fy, s, look.glow, 6); }
    horn(k, H, [3, 4], [9, 11], -2.4, 1.7, IRON);
    plateHelm(k, H, look.body);
    art.part((p) => { art.flat(p, [H(-1.2, 2), H(2.6, 0.4), H(6, 1.8), H(5.4, -0.8), H(2.8, -2), H(-0.6, -0.6)], 0x5a1406); eyes(k, p, H, 0.6, 0.6, 4.4); for (let i = 0; i < 3; i++) art.line(p, H(1.4 + i * 1.5, -3), H(1.6 + i * 1.3, -5.4), look.glow); });
    art.part((p) => { art.line(p, H(2.6, 6.4), H(2.8, 0.6), look.trim.tones[4]); art.line(p, H(-4, 4), H(-2, 1.4), look.glow); art.line(p, H(-2, 1.4), H(-3.4, -1.6), look.glow); });
    horn(k, H, [-2.6, 4.6], [-8, 13], 3, 2, IRON);
  },
  /** Senhor do abismo: quatro chifres, mandíbula de fornalha. */
  tyrant(k, H) {
    const { art, look, rage } = k, gape = Math.sin(k.t * 1.7) * 0.3 + rage * 1.6;
    for (const [x, y, s] of [[-6, 0, 12], [-4, 4, 15], [-1, 6, 11]]) { const [fx, fy] = H(x, y); fire(k, fx, fy, s * (1 + rage * 0.5), look.glow, 5); }
    horn(k, H, [3, 3.4], [13, 13.4], -5, 2.2, darker(BONE, 0.35)); horn(k, H, [3.6, 1], [9.6, 3.6], -1.6, 1.4, darker(BONE, 0.35));
    art.part((p) => art.panel(p, [H(-1.4, -2.6 - gape), H(6, -2.8 - gape), H(5, -7.4 - gape), H(1.6, -8 - gape)], look.skin));
    art.part((p) => { art.flat(p, [H(-0.4, -1), H(6, -1), H(5.8, -3.6 - gape), H(0.4, -3.6 - gape)], look.glow); art.flat(p, [H(1.4, -2), H(4.4, -2), H(4.2, -2.8 - gape), H(1.8, -2.8 - gape)], 0xffc860); });
    art.part((p) => { art.tube(p, [[...H(-1.4, 2), 5.2], [...H(1.2, 1.8), 4.9]], look.skin); art.panel(p, [H(-2, 1), H(6.2, 1.4), H(7, -1.2), H(3, -2), H(-1, -2.2)], look.skin); });
    art.part((p) => { art.flat(p, [H(0, 1.6), H(3, 0.6), H(2.6, -0.8), H(0.4, -0.2)], VOID); art.flat(p, [H(4.2, 0.6), H(6.4, 1.4), H(5.8, -0.6), H(4.4, -0.8)], VOID); eyes(k, p, H, 0.6, 1.2, 4.8); art.line(p, H(-1, 3), H(3, 1.4), look.skin.tones[4]); });
    art.part((p) => { for (let i = 0; i < 5; i++) { art.dot(p, H(0.4 + i * 1.4, -1), BONE.tones[4], 0.7, i % 2 ? 1 : 2.4); if (i % 2) art.dot(p, H(1 + i * 1.1, -2.8 - gape), BONE.tones[3], 0.7, 1.8); } });
    horn(k, H, [-3.4, 0.6], [-11, 1.4], -2.6, 1.7, BONE); horn(k, H, [-2.8, 4], [-11, 19], 6, 2.8, BONE);
  },
  /** Elmo feito do crânio de um dragão jovem. */
  wyrm(k, H) {
    const { art, look } = k;
    horn(k, H, [0, 5], [-9, 14], 2, 1.5, darker(BONE, 0.34));
    plateHelm(k, H, look.body);
    art.part((p) => { art.flat(p, [H(-0.6, 1.6), H(5.6, 1.2), H(5.4, -1), H(-0.4, -1)], VOID); eyes(k, p, H, 0.3, 0.8, 4.2); for (let i = 0; i < 3; i++) art.line(p, H(1 + i * 1.5, -2.6), H(1.1 + i * 1.4, -5.6), VOID); });
    art.part((p) => art.panel(p, [H(-6, 1), H(-5.4, 6.4), H(-1, 9), H(5, 7), H(10.6, 4), H(11.4, 2), H(5, 2), H(0, 2.4)], BONE));
    art.part((p) => { art.flat(p, [H(0.4, 5.8), H(3.6, 5.2), H(2.8, 3.6), H(0.6, 4)], VOID); art.dot(p, H(1.8, 4.8), look.glow, 1.4, 1.2); art.dot(p, H(9.4, 3.8), VOID, 1.4, 1); for (let i = 0; i < 5; i++) art.dot(p, H(4 + i * 1.6, 1.4), BONE.tones[4], 0.8, i % 2 ? 1.2 : 2.4); art.line(p, H(-4, 7), H(4, 7.2), BONE.tones[4]); });
    horn(k, H, [-3.4, 6], [-15, 13], 4, 2.2, BONE); horn(k, H, [-4.6, 3], [-12, 4], 2, 1.5, darker(BONE, 0.1));
  },
  /** Coroa de espinhos sobre o véu rasgado. */
  briar(k, H) {
    const { art } = k, thorn = as(mat(0x5a3430), 'bark');
    veil(k, H, darker(k.look.cloth, 0.15), 15);
    maiden(k, H, 'tears'); wimple(k, H, k.look.body);
    for (const [y, bow] of [[4.2, 0.8], [5.4, -0.8]]) art.part((p) => art.tube(p, [[...H(-5.6, y - 1.4), 0.9], [...H(-1, y + bow), 1.1], [...H(5.2, y - 0.8), 0.9]], thorn));
    for (const [x, y, a, b] of [[-5, 4, -8.4, 7], [-2.6, 6, -4, 11], [0.6, 6.2, 1.2, 11.4], [3.6, 5.4, 6, 9.6], [5, 3.8, 8.4, 5.4]]) horn(k, H, [x, y], [a, b], 0.3, 0.8, thorn);
    art.part((p) => { art.line(p, H(3, 3.6), H(3.2, 1.8), CRIMSON.tones[3]); art.line(p, H(-0.4, 3.6), H(-0.6, 2.4), CRIMSON.tones[3]); });
  },
  /** Respirador de mineiro e chapéu de abas queimadas. */
  soot(k, H) {
    const { art, look } = k;
    cowl(k, H, darker(look.cloth, 0.2));
    art.part((p) => art.panel(p, [H(-0.8, 3), H(5, 2.8), H(5.6, -2), H(3.6, -5.6), H(-0.4, -5)], look.trim));
    art.part((p) => { for (const [x, y] of [[4.6, -3.4], [1, -4.6]]) { art.blob(p, ...H(x, y), 2.3, IRON); art.dot(p, H(x + 0.2, y), look.glow, 1.4, 1.4); } });
    art.part((p) => { art.flat(p, [H(0, 2), H(2.4, 2), H(2.4, 0), H(0, 0)], look.glow); art.flat(p, [H(3.6, 2), H(5.2, 1.8), H(5, 0), H(3.6, 0)], look.glow); art.dot(p, H(0.8, 1.4), 0xfff6d8); });
    art.part((p) => art.panel(p, [H(-4.4, 4), H(-4.8, 11), H(3.6, 11.8), H(4, 4.4)], BLACK));
    art.part((p) => art.panel(p, [H(-10, 4), H(-5, 5.6), H(0, 5.6), H(5, 5.4), H(9.4, 3.2), H(5, 3.4), H(-4, 3.2)], BLACK));
    art.part((p) => { art.line(p, H(-4.6, 6.2), H(3.9, 6.6), look.glow, 1); art.dot(p, H(-9, 4), look.glow); art.dot(p, H(7.6, 3.8), look.glow); });
  },
  /** Cabeça de loba, sem rosto de gente por baixo. */
  feral(k, H) {
    const { art, look, rage } = k, fur = look.skin, dark = darker(fur, 0.32), gape = 0.6 + rage * 1.4 + Math.max(0, Math.sin(k.t * 1.9)) * 0.5;
    art.part((p) => art.panel(p, [H(1, 5), H(2.4, 12.6), H(4.4, 4.6)], dark));
    for (const [x, y, a, b] of [[-4, 1, -10, -3], [-4, -3, -9, -8.4], [-3.4, 4, -9.4, 3]]) art.part((p) => art.tube(p, [[...H(x, y), 3.2], [...H(a - k.lag * 0.4, b), 0.5]], fur));
    art.part((p) => art.tube(p, [[...H(1, -3), 2.3], [...H(6, -4.2 - gape), 1.5], [...H(9.4, -4 - gape), 0.8]], dark));
    art.part((p) => { art.flat(p, [H(2, -1.4), H(9.6, -1.4), H(9, -3.4 - gape), H(2.4, -3)], 0x4a1016); for (let i = 0; i < 4; i++) art.dot(p, H(4.2 + i * 1.5, -2.6 - gape), BONE.tones[4], 0.8, 1.6); });
    art.part((p) => art.tube(p, [[...H(-1.4, 1.4), 5.3], [...H(3, 1.2), 3.9], [...H(7, 0), 2.5], [...H(10.6, -0.6), 1.7]], fur));
    art.part((p) => { art.dot(p, H(12, 0), VOID, 1.8, 1.6); art.line(p, H(0.4, 3), H(4.4, 1.8), fur.tones[0]); for (let i = 0; i < 4; i++) art.dot(p, H(5 + i * 1.7, -2), BONE.tones[4], 0.8, i === 3 ? 2.6 : 1.4); eyes(k, p, H, 1.6, 2, 3.4); });
    art.part((p) => { art.panel(p, [H(-4.4, 4), H(-4.8, 13), H(0, 5.8)], fur); art.line(p, H(-3.8, 10.6), H(-2.2, 6), dark.tones[0]); });
  },
  /** Uma página cobre o rosto; o nome nela muda. */
  page(k, H) {
    const { art, look, t } = k, flap = Math.sin(t * 2.2) * 0.5 + k.lag * 0.4;
    cowl(k, H, look.cloth, 4);
    art.part((p) => art.panel(p, [H(-4.8, 6), H(-4.6, 9.6), H(3.6, 10), H(4.8, 6)], look.cloth));
    art.part((p) => art.panel(p, [H(-7, 9.4), H(0, 12.4), H(6.4, 9.8), H(0, 8)], look.cloth));
    art.part((p) => art.panel(p, [H(-0.6, 4.6), H(5.4, 4.2), H(5.8 - flap, -4), H(4.4 - flap, -7.6), H(-0.2 - flap * 0.6, -7)], WHITE));
    art.part((p) => { for (let i = 0; i < 5; i++) art.line(p, H(0.6 - flap * i * 0.1, 2.6 - i * 1.9), H(2 + ((i * 7 + Math.floor(t * 1.5)) % 3), 2.4 - i * 1.9), i === 2 ? CRIMSON.tones[3] : VOID); eyes(k, p, H, 1, 1, 4); });
    art.part((p) => { strand(k, H(5.6, 9.6), 6, 0.5, look.trim); art.dot(p, H(0, 10.4), look.trim.tones[4], 1.6); });
  },
  /** Gaiola fechada em volta da cabeça, com uma vela dentro. */
  caged(k, H) {
    const { art, look } = k;
    art.part((p) => { for (const x of [-4, 0, 4]) art.line(p, H(x, 8), H(x * 1.2, -6), IRON.tones[0]); });
    face(k, H, true);
    const [cx, cy] = H(-2, 5.4); candle(k, cx, cy, 1.4);
    const bar = mat(0x98a0b0, true);
    for (const x of [-6.8, -3, 6.4]) art.part((p) => art.line(p, H(x * 0.6, 9), H(x, 2), bar.tones[3], 1.3)); for (const x of [-6.8, -3, 6.4]) art.part((p) => art.line(p, H(x, 2), H(x * 0.95, -6), bar.tones[2], 1.3));
    for (const [y, w] of [[9, 4.6], [2.6, 7.2], [-6, 6.8]]) art.part((p) => art.tube(p, [[...H(-w, y), 0.8], [...H(0, y - 0.8), 0.9], [...H(w, y), 0.8]], bar));
    art.part((p) => { art.tube(p, [[...H(0, 9.4), 1.4], [...H(0, 11.8), 1]], look.body); art.panel(p, [H(4.6, -1), H(8.6, -1), H(8.6, -5), H(4.6, -5)], look.trim); art.dot(p, H(6.6, -2.8), VOID, 1, 1.8); });
  },
  /** Máscara de madeira pintada; o sorriso não é de ninguém. */
  mask(k, H) {
    const { art, look } = k, wood = as(mat(0xc8b490), 'bone');
    cowl(k, H, look.cloth, 3);
    art.part((p) => art.panel(p, [H(-1.8, 5.6), H(2.6, 6.8), H(6, 4.6), H(6.4, -1), H(4, -6.4), H(0.6, -6), H(-1.8, -1)], wood));
    art.part((p) => {
      art.flat(p, [H(-0.4, 2.6), H(2, 1.4), H(1.6, 0), H(0, 0.6)], VOID); art.flat(p, [H(3.4, 1.4), H(5.6, 2.4), H(5.2, 0.4), H(3.8, 0)], VOID); eyes(k, p, H, 1, 0.8, 4.4);
      art.line(p, H(0, -2.4), H(2.4, -4), VOID, 1.2); art.line(p, H(2.4, -4), H(5.2, -2.2), VOID, 1.2);
      art.line(p, H(0.8, 0), H(0.6, -2), CRIMSON.tones[3], 1); art.line(p, H(4.6, 0), H(4.8, -2), CRIMSON.tones[3], 1); art.line(p, H(2.6, 6.2), H(2.8, 3), CRIMSON.tones[2], 1.2);
    });
  },
  /** Gigante: a barba é uma geleira, a coroa são pingentes. */
  glacier(k, H) {
    const { art, look } = k, white = as(mat(0xc8dce8), 'fur');
    for (const [x, tx, ty] of [[-5, -10, 13], [-2, -4.4, 17], [1.4, 2.4, 18], [4.4, 8, 13]]) horn(k, H, [x, 4], [tx, ty], 0, 2, x === -5 ? darker(ICE, 0.2) : ICE);
    art.part((p) => art.tube(p, [[...H(-5, 0), 3.4], [...H(-7.6, -7), 2.6], [...H(-8.4 - k.lag * 0.4, -14), 0.8]], white));
    face(k, H, false);
    art.part((p) => art.panel(p, [H(-2.4, -1.6), H(1, -2.4), H(5.6, -1.8), H(7, -6), H(6, -13), H(4, -18 + Math.sin(k.t) * 0.4), H(2, -14), H(0, -19), H(-2, -12), H(-3.6, -6)], white, (x, y) => Math.sin(x * 1.2 + y * 0.2) * 0.7));
    for (const [x, l] of [[-1.6, 6], [1, 8], [3.6, 7], [5.6, 5]]) horn(k, H, [x, -10], [x + 0.2, -10 - l], 0, 1, ICE);
    art.part((p) => { art.tube(p, [[...H(-1.2, 2.6), 1.3], [...H(2, 2.2), 1.5], [...H(5.4, 2.8), 1.1]], white); eyes(k, p, H, 0.4, 1, 4.3); });
    art.part((p) => art.tube(p, [[...H(-6, 4.6), 1.6], [...H(0, 5.8), 1.8], [...H(5.8, 4.6), 1.5]], look.trim));
  },
  /** O rosto de Senna preso sobre o focinho; por baixo, a fera respira. */
  stolen(k, H) {
    const { art, rage } = k, slip = rage * 3.4, pale = mat(0xd8bcac);
    DRAW.feral(k, H);
    art.part((p) => art.panel(p, [H(-1 - slip, 6.6), H(3.6 - slip, 7.6), H(7 - slip, 4), H(7 - slip, -1), H(4.6 - slip, -4.6 - slip), H(1.4 - slip, -4), H(-1 - slip, 0)], pale));
    const F: Frame = (x, y) => H(x - slip, y);
    art.part((p) => {
      art.flat(p, [F(0.4, 2.8), F(2.8, 2.6), F(2.4, 1), F(0.8, 1)], VOID); art.flat(p, [F(4.4, 2.6), F(6.4, 2.8), F(6, 1), F(4.6, 1)], VOID); eyes(k, p, F, 1.8, 1.4, 5);
      art.line(p, F(2, -2), F(5.6, -2), CRIMSON.tones[2], 1); art.line(p, F(1.6, 0.8), F(1.4, -2), CRIMSON.tones[3]); art.line(p, F(0.4, 3.8), F(2.6, 4), pale.tones[0]); art.line(p, F(4.4, 4), F(6.2, 3.8), pale.tones[0]);
      for (let i = 0; i < 5; i++) art.line(p, F(-1 + i * 1.8, 6.4 + Math.min(i, 2) * 0.3), F(-1.4 + i * 1.8, 8.4), VOID);
    });
    for (const [x, l] of [[-3, 15], [-1, 12]]) strand(k, H(x, 6), l, 1.3, as(mat(0x7a5a3c), 'fur'), x);
  },
  /** Caveira sob uma mitra de livros empilhados e velas. */
  archive(k, H) {
    const { art, look } = k;
    cowl(k, H, look.cloth); face(k, H, true);
    for (const [i, c] of [look.cloth, CRIMSON, BROWN, look.body].entries()) {
      const y = 6.4 + i * 3.6, s = (i % 2 ? 0.8 : -0.6) + Math.sin(k.t * 1.3 + i) * 0.2 * i, w = 6.6 - i * 0.9;
      art.part((p) => art.panel(p, [H(s - w, y), H(s - w, y + 3.3), H(s + w, y + 3.3), H(s + w, y)], c, () => 0.2));
      art.part((p) => { art.flat(p, [H(s + w - 1.4, y + 0.7), H(s + w - 1.4, y + 2.6), H(s + w + 0.4, y + 2.6), H(s + w + 0.4, y + 0.7)], WHITE.tones[3]); art.line(p, H(s - w + 1.6, y + 0.2), H(s - w + 1.6, y + 3.1), look.trim.tones[4]); });
    }
    for (const [x, y, h] of [[-3, 20.6, 2], [0.6, 20.8, 4], [3.4, 20.4, 1.4]]) { const [a, b] = H(x, y); candle(k, a, b, h); }
  },
  /** O Primeiro Aceso: onde haveria rosto, só luz. */
  first(k, H) {
    const { art, look, rage } = k, pulse = Math.sin(k.t * 2) * 0.4 + rage;
    for (const [x, y, s] of [[-5, 2, 14], [-2, 6, 22], [2, 6, 17], [5, 4, 11]]) { const [fx, fy] = H(x, y); fire(k, fx, fy, s * (1 + rage * 0.4), look.glow, 7); }
    art.part((p) => art.panel(p, [H(-5, -7), H(-6.4, 0), H(-5.4, 5), H(-1, 7.4), H(3.6, 6.4), H(6, 2.4), H(5.6, -3), H(3.4, -8)], look.body));
    art.orb(...H(2.2, -0.2), 4.3 + pulse * 0.4, look.glow); art.orb(...H(2.4, 0), 3.2 + pulse * 0.4, 0xffe8a0); art.orb(...H(2.6, 0.2), 1.9 + pulse * 0.3, 0xffffff);
    art.part((p) => { for (const [a, b] of [[[-4, 4], [-1.6, 1.6]], [[-5.4, -2], [-2.4, -2.4]], [[3, 6], [2.8, 4.4]]] as const) art.line(p, H(a[0], a[1]), H(b[0], b[1]), look.glow); });
    for (const [x, tx, ty] of [[-4.6, -8, 11], [-1.4, -2.6, 15], [2, 2.8, 14.4], [5, 8, 10]]) horn(k, H, [x, 4.6], [tx, ty], 0, 1.5, look.trim);
    art.part((p) => art.tube(p, [[...H(-6.2, 3.8), 1.3], [...H(0, 6), 1.5], [...H(6, 3.8), 1.2]], look.trim));
  },
};

export function drawHead(k: Kit, H: Frame, b: number) {
  const { art, look } = k;
  DRAW[look.head](k, H);
  // Gorjal
  if (look.armor === 'plate' && !['judge', 'crown', 'glacier', 'caged', 'first'].includes(look.head)) art.part((p) => art.tube(p, [[...H(lerp(-4, -4.4, b - 1), -7.6), 1.6], [...H(3.6 * b, -8), 1.5]], look.body));
}

/** Auréola raiada; na fúria ela se parte. */
export function halo(k: Kit, H: Frame, blades: boolean) {
  const { art, look, t, rage } = k, m = metalOf(look.trim), F = frame(H(-0.5, 1.5), 0);
  const at = (a: number, r: number) => F(Math.cos(a) * r, Math.sin(a) * r);
  if (blades) {
    // Sete espadas cravadas atrás da santa
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      art.part((p) => { art.line(p, at(a, 6), at(a, 17), IRON.tones[4], 1.4); art.line(p, at(a - 0.13, 15), at(a + 0.13, 15), m.tones[4]); art.dot(p, at(a, 19), m.tones[4], 1.6, 1.6); art.line(p, at(a, 15.6), at(a, 18), m.tones[2]); });
    }
  }
  const r = blades ? 11 : 12.5, n = 40, spin = t * (0.12 + rage * 0.6);
  art.part((p) => {
    for (let i = 0; i < n; i++) {
      if (rage && i % 10 < 3) continue;
      const a = (i / n) * Math.PI * 2 + spin, b = ((i + 1) / n) * Math.PI * 2 + spin;
      art.line(p, at(a, r), at(b, r), m.tones[3], blades ? 1 : 1.3);
      if (!blades) art.line(p, at(a, r - 2.4), at(b, r - 2.4), m.tones[1]);
      if (!blades && i % 4 === 0) art.line(p, at(a, r + 1), at(a, r + (i % 8 ? 3.4 : 7 + rage * 4)), i % 8 ? m.tones[3] : rage ? look.glow : m.tones[4]);
    }
  });
}
const VOID_CLOTH = mat(0x2a2634);
