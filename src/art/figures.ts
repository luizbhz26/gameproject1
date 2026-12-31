// Personagens desenhados quadro a quadro a partir de um esqueleto, sempre virados para a direita.
import { Pix, bayer, type Color, type Ramp } from './pix';

const ramp = (a: Color, b: Color, c: Color, d: Color): Ramp => [a, b, c, d];
const STEEL = ramp(0x24262f, 0x434755, 0x6f7584, 0xa9afba);
const IRON = ramp(0x1b1a21, 0x33323d, 0x555462, 0x7f7d8b);
const RUST = ramp(0x2a1a17, 0x4b2f27, 0x744a39, 0xa0715a);
const GOLD = ramp(0x3d2a16, 0x6d4d25, 0xa5803f, 0xdcc07a);
const BONE = ramp(0x3a352e, 0x6f6758, 0xa89e86, 0xdcd4ba);
const SKIN = ramp(0x4a3230, 0x7d5850, 0xb48a78, 0xdcb8a0);
const DEAD = ramp(0x2c302c, 0x4d5549, 0x788069, 0xa3a88b);
const BLACK = ramp(0x0f0d14, 0x1c1924, 0x2e2a39, 0x474255);
const RED = ramp(0x2b0d13, 0x541620, 0x86252c, 0xb8443f);
const BLUE = ramp(0x131a2b, 0x23304a, 0x3c5070, 0x647c9c);
const GREEN = ramp(0x161d15, 0x2a3725, 0x47573a, 0x6d7d54);
const PURPLE = ramp(0x1b1128, 0x342049, 0x553673, 0x82599f);
const WHITE = ramp(0x3f4252, 0x74798b, 0xaeb2bd, 0xe6e5df);
const EMBER = ramp(0x2a120d, 0x5c2110, 0xa84316, 0xf59a3a);
const BROWN = ramp(0x1f1512, 0x3a2821, 0x5b4232, 0x846248);

type Head = 'greathelm' | 'hood' | 'veil' | 'bare' | 'skull' | 'sack' | 'crown' | 'horned' | 'plague' | 'halo' | 'hat';
type Weapon = 'greatsword' | 'sword' | 'staff' | 'bow' | 'scythe' | 'axe' | 'spear' | 'claws' | 'flame' | 'censer';

export interface Look {
  kind: 'human' | 'beast';
  scale: number;
  body: Ramp; cloth: Ramp; skin: Ramp;
  head: Head; weapon: Weapon; blade: Ramp;
  /** Comprimento da capa, de 0 a 1. */
  cape: number;
  /** Saia ou manto até os pés. */
  robe: boolean;
  shield?: boolean;
  /** Sem pernas: flutua. */
  floats?: boolean;
  wings?: boolean;
  bulk: number;
  glow: Color;
}

const human = (look: Partial<Look>): Look => ({
  kind: 'human', scale: 1, body: IRON, cloth: BLACK, skin: SKIN, head: 'bare', weapon: 'sword', blade: STEEL,
  cape: 0, robe: false, bulk: 1, glow: 0xffc070, ...look,
});
const beast = (look: Partial<Look>): Look => ({ ...human(look), kind: 'beast' });

export const LOOKS: Record<string, Look> = {
  knight: human({ body: STEEL, cloth: RED, head: 'greathelm', weapon: 'sword', shield: true, cape: 0.9, bulk: 1.15, glow: 0xff5a40 }),
  'knight:a': human({ body: ramp(0x2a2c2b, 0x4c504b, 0x7a7f74, 0xb3b7a4), cloth: BONE, head: 'greathelm', weapon: 'sword', shield: true, cape: 1, bulk: 1.3, glow: 0xe8dca0 }),
  'knight:b': human({ body: BLACK, cloth: PURPLE, head: 'greathelm', weapon: 'greatsword', blade: PURPLE, cape: 1, bulk: 1.15, glow: 0xc58cff }),
  priestess: human({ body: WHITE, cloth: WHITE, head: 'veil', weapon: 'censer', blade: GOLD, robe: true, cape: 0.5, bulk: 0.85, glow: 0xffe6a0 }),
  'priestess:a': human({ body: WHITE, cloth: RED, head: 'halo', weapon: 'censer', blade: GOLD, robe: true, cape: 0.8, bulk: 0.85, glow: 0xff7a6a }),
  'priestess:b': human({ body: BLACK, cloth: PURPLE, head: 'veil', weapon: 'staff', blade: GOLD, robe: true, cape: 0.8, bulk: 0.85, glow: 0xb98cff }),
  pyromancer: human({ body: BROWN, cloth: EMBER, head: 'hood', weapon: 'flame', robe: true, cape: 0.4, bulk: 0.9, glow: 0xff8a30 }),
  'pyromancer:a': human({ body: EMBER, cloth: RED, head: 'horned', weapon: 'flame', robe: true, cape: 0.8, bulk: 0.95, glow: 0xff6a20 }),
  'pyromancer:b': human({ body: IRON, cloth: EMBER, head: 'hood', weapon: 'axe', blade: EMBER, robe: true, cape: 0.5, bulk: 1.1, glow: 0xffb050 }),
  huntress: human({ body: BROWN, cloth: GREEN, head: 'hood', weapon: 'bow', blade: BROWN, cape: 0.75, bulk: 0.85, glow: 0xd8e0a0 }),
  'huntress:a': human({ body: BLACK, cloth: BLUE, head: 'plague', weapon: 'bow', blade: STEEL, cape: 1, bulk: 0.85, glow: 0x9cc8ff }),
  'huntress:b': human({ body: GREEN, cloth: GREEN, head: 'plague', weapon: 'bow', blade: GREEN, cape: 0.9, bulk: 0.85, glow: 0xa8d040 }),
  necromancer: human({ body: BLACK, cloth: BLUE, skin: DEAD, head: 'hood', weapon: 'scythe', robe: true, cape: 0.8, bulk: 0.9, glow: 0x70e0d0 }),
  'necromancer:a': human({ body: BONE, cloth: BLACK, skin: BONE, head: 'horned', weapon: 'scythe', blade: BONE, robe: true, cape: 0.9, bulk: 1, glow: 0xb8f0c0 }),
  'necromancer:b': human({ body: PURPLE, cloth: BLACK, skin: DEAD, head: 'hood', weapon: 'staff', blade: PURPLE, robe: true, cape: 1, bulk: 0.9, glow: 0xc070ff }),
  executioner: human({ body: BROWN, cloth: BLACK, head: 'sack', weapon: 'axe', cape: 0.3, bulk: 1.35, glow: 0xff5040 }),
  'executioner:a': human({ body: RED, cloth: RED, head: 'sack', weapon: 'axe', blade: RED, cape: 0.8, bulk: 1.35, glow: 0xff3030 }),
  'executioner:b': human({ body: IRON, cloth: GOLD, head: 'greathelm', weapon: 'axe', blade: GOLD, cape: 0.9, bulk: 1.4, glow: 0xffd070 }),

  hollow: human({ body: RUST, cloth: BROWN, skin: DEAD, head: 'bare', weapon: 'sword', blade: RUST, cape: 0.25, bulk: 0.9, glow: 0xff9040 }),
  hound: beast({ body: DEAD, cloth: BROWN, glow: 0xff7040 }),
  archer: human({ body: BROWN, cloth: RUST, skin: DEAD, head: 'hood', weapon: 'bow', blade: BROWN, cape: 0.4, bulk: 0.8, glow: 0xff9040 }),
  hanged: human({ body: GREEN, cloth: BROWN, skin: DEAD, head: 'sack', weapon: 'claws', bulk: 1, robe: true, glow: 0xc8d060 }),
  witch: human({ body: GREEN, cloth: PURPLE, skin: DEAD, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 0.6, bulk: 0.85, glow: 0xa8e050 }),
  leech: beast({ body: GREEN, cloth: PURPLE, glow: 0xc8e050 }),
  acolyte: human({ body: WHITE, cloth: BLUE, head: 'hood', weapon: 'censer', blade: GOLD, robe: true, cape: 0.5, bulk: 0.9, glow: 0x9cc8ff }),
  wraith: human({ body: BLUE, cloth: BLUE, skin: BONE, head: 'skull', weapon: 'scythe', robe: true, floats: true, cape: 0.8, bulk: 0.85, glow: 0x80d8ff }),
  sentinel: human({ scale: 1.15, body: STEEL, cloth: BLUE, head: 'greathelm', weapon: 'spear', shield: true, cape: 0.6, bulk: 1.35, glow: 0x8cc0ff }),
  ashborn: human({ body: BLACK, cloth: EMBER, skin: EMBER, head: 'skull', weapon: 'sword', blade: EMBER, cape: 0.4, bulk: 0.95, glow: 0xff7a20 }),
  hellhound: beast({ scale: 1.1, body: BLACK, cloth: EMBER, glow: 0xff6010 }),
  demon: human({ scale: 1.2, body: RED, cloth: BLACK, skin: RED, head: 'horned', weapon: 'claws', bulk: 1.4, wings: true, glow: 0xffa030 }),

  bossKing: human({ scale: 2.1, body: IRON, cloth: RED, skin: BONE, head: 'crown', weapon: 'greatsword', blade: RUST, cape: 1, bulk: 1.25, glow: 0xff6040 }),
  bossWitch: human({ scale: 2.1, body: GREEN, cloth: PURPLE, skin: DEAD, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 1, bulk: 1.05, glow: 0xb0f050 }),
  bossSeraph: human({ scale: 2.1, body: WHITE, cloth: BLUE, head: 'halo', weapon: 'scythe', robe: true, floats: true, wings: true, cape: 0.9, bulk: 0.9, glow: 0xa8d8ff }),
  bossDemon: human({ scale: 2.3, body: BLACK, cloth: EMBER, skin: EMBER, head: 'horned', weapon: 'axe', blade: EMBER, wings: true, cape: 0.3, bulk: 1.5, glow: 0xff7818 }),
};

export const isRanged = (look: Look) => ['staff', 'bow', 'flame', 'censer'].includes(look.weapon) && look.kind === 'human';

export interface Pose {
  time: number;
  /** Intensidade da caminhada, de 0 a 1. */
  walk: number;
  /** Progresso do golpe, de 0 a 1, ou -1 fora de golpe. */
  attack: number;
  /** Progresso da conjuração, de 0 a 1, ou -1. */
  cast: number;
  /** Recuo por dano, de 0 a 1. */
  hit: number;
  /** Desintegração, de 0 (inteiro) a 1 (sumiu). */
  dissolve: number;
}

export const REST: Pose = { time: 0, walk: 0, attack: -1, cast: -1, hit: 0, dissolve: 0 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Interpola entre valores-chave [instante, valor]. */
function keys(t: number, ...frames: [number, number][]): number {
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i][0]) return lerp(frames[i - 1][1], frames[i][1], ease((t - frames[i - 1][0]) / (frames[i][0] - frames[i - 1][0])));
  }
  return frames[frames.length - 1][1];
}

/** Articulação do meio de um membro com dois segmentos de comprimento `l`. */
function joint(x1: number, y1: number, x2: number, y2: number, l: number, bend: number): [number, number] {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1e-6;
  const off = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * bend;
  return [(x1 + x2) / 2 + (dy / d) * off, (y1 + y2) / 2 - (dx / d) * off];
}

export class Figure {
  readonly pix: Pix;
  /** Ponto do chão, entre os pés. */
  readonly ox: number;
  readonly oy: number;
  /** Onde a arma ou mão brilha, em pixels do quadro. */
  tip: [number, number] = [0, 0];

  constructor(public look: Look) {
    const s = look.scale;
    this.pix = new Pix(Math.ceil(112 * s), Math.ceil(82 * s));
    this.ox = Math.round(50 * s);
    this.oy = this.pix.h - 6;
  }

  get height() { return (this.look.kind === 'beast' ? 26 : 46) * this.look.scale; }

  draw(pose: Pose): HTMLCanvasElement {
    this.pix.clear();
    if (this.look.kind === 'beast') this.beast(pose);
    else this.human(pose);
    this.pix.outline(0x09080c);
    if (pose.dissolve > 0) this.dissolve(pose.dissolve);
    return this.pix.flush();
  }

  /** Some de cima para baixo, com uma linha incandescente na borda. */
  private dissolve(amount: number) {
    const { data, w, h } = this.pix;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!data[i]) continue;
      const noise = bayer(x, y) * 0.5 + (Math.sin(x * 1.7 + y * 2.3) + 1) * 0.12;
      const edge = (y / h) * 0.6 + noise * 0.7 - amount * 1.35;
      if (edge < 0) data[i] = 0;
      else if (edge < 0.07) this.pix.set(x, y, this.look.glow);
    }
  }

  private human(pose: Pose) {
    const { look, pix } = this;
    const s = look.scale;
    const { time: t, walk } = pose;
    const X = (v: number) => this.ox + v * s;
    const Y = (v: number) => this.oy - v * s;
    const limb = (a: number[], b: number[], r1: number, r2: number, c: Ramp) => pix.limb(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), r1 * s, r2 * s, c);
    const poly = (points: number[][], c: Parameters<Pix['poly']>[1]) => pix.poly(points.flatMap(([x, y]) => [X(x), Y(y)]), c);
    const dark = (c: Ramp): Ramp => [c[0], c[0], c[1], c[2]];

    const stride = t * 7.5;
    const breath = Math.sin(t * 2.2) * (1 - walk);
    const ranged = isRanged(look);
    const atk = pose.attack, cast = pose.cast;
    const swing = atk >= 0 && !ranged;

    // Tronco
    const bob = look.floats ? Math.sin(t * 2) * 1.6 + 3 : Math.abs(Math.sin(stride)) * 1.3 * walk;
    const lean = walk * 2.5 + (swing ? keys(atk, [0, 0], [0.28, -3.5], [0.45, 7], [1, 0]) : 0) - pose.hit * 4
      + (cast >= 0 ? keys(cast, [0, 0], [0.35, -2], [0.6, 2.5], [1, 0]) : 0);
    const crouch = swing ? keys(atk, [0, 0], [0.28, 1], [0.45, 3], [1, 0]) : 0;
    const hip = [lean * 0.25, 18 + bob - crouch];
    const chest = [lean, 30 + bob - crouch + breath * 0.5];
    const neck = [lean * 1.15 + 0.8, 34 + bob - crouch + breath * 0.6];
    const head = [neck[0] + 0.8, neck[1] + 4.2];
    const b = look.bulk;

    if (look.wings) this.wings(chest, t, X, Y);

    // Capa: ondula mais longe dos ombros e se desfaz na barra.
    if (look.cape) {
      const len = 30 * look.cape;
      const wind = 2.5 + walk * 8 + (swing ? 4 : 0);
      const spine = Array.from({ length: 9 }, (_, i) => {
        const u = i / 8;
        return [
          chest[0] - 2 - u * wind * (0.7 + u * 0.8) + Math.sin(t * (3 + walk * 3) - u * 4) * u * (1.6 + walk * 1.8),
          chest[1] + 3 - u * len * (1 - walk * 0.12),
          3.2 * b + u * 4.5,
        ];
      });
      const fold = (x: number, y: number) => {
        const v = Math.sin((x - this.ox) / (1.9 * s) + y * 0.06 + t * 1.5);
        return look.cloth[v > 0.55 ? 2 : v > -0.3 ? 1 : 0];
      };
      poly([...spine.map(([x, y, w]) => [x + w * 0.55, y]), ...spine.slice().reverse().map(([x, y, w]) => [x - w * 0.55, y])], fold);
      const [ex, ey, ew] = spine[8];
      for (let i = 0; i < 4; i++) {
        const x = ex - ew * 0.55 + (i * ew * 1.1) / 3.3;
        poly([[x - 1.2, ey + 0.5], [x + 1.6, ey + 0.5], [x - 0.6 + Math.sin(t * 4 + i) * 0.7, ey - 2.5 - ((i * 7) % 4)]], look.cloth[1]);
      }
    }

    // Pernas
    const foot = (phase: number, base: number): number[] => {
      const lunge = swing ? keys(atk, [0, 0], [0.28, -1], [0.45, base > 0 ? 6 : -4], [1, 0]) : 0;
      return [lerp(base, Math.cos(phase) * 7.5, walk) + lunge, Math.max(0, Math.sin(phase)) * 4.5 * walk + 1.2];
    };
    const drawLeg = (f: number[], c: Ramp, side: number) => {
      const from = [hip[0] + side, hip[1]];
      const k = joint(from[0], from[1], f[0], f[1], 9.2, 1);
      limb(from, k, 2.6 * b, 2 * b, c);
      limb(k, f, 2 * b, 1.6 * b, c);
      limb([f[0], f[1]], [f[0] + 2.8, f[1] - 0.2], 1.4, 1, c);
    };
    const legs = look.robe ? look.cloth : look.body;
    if (!look.floats) drawLeg(foot(stride + Math.PI, -3.5), dark(legs), -1);

    // Braço de trás, com escudo ou apoio
    const shoulderB = [chest[0] - 1.5, chest[1] + 1.5];
    let handB = [chest[0] + 6 + Math.sin(stride) * walk * 2, chest[1] - 7];
    if (look.weapon === 'bow') handB = [chest[0] + 11, chest[1] + 1];
    if (cast >= 0 && look.weapon !== 'bow') handB = [chest[0] + keys(cast, [0, 6], [0.35, 3], [0.6, 11], [1, 6]), chest[1] + keys(cast, [0, -7], [0.35, 7], [0.6, 3], [1, -7])];
    if (!look.shield) this.arm(limb, shoulderB, handB, 1.7 * b, dark(look.body), look.skin);

    if (!look.floats) drawLeg(foot(stride, 3.5), legs, 1);

    // Manto
    if (look.robe) {
      const sway = Math.sin(t * 2.4) * 0.8 - walk * 3;
      const hem = look.floats ? 1 : 4;
      const wide = 6.5 * b + 1.5;
      const points = [[hip[0] - 3.4 * b, hip[1] + 4], [hip[0] + 3.6 * b, hip[1] + 4], [hip[0] + wide * 0.85 + sway * 0.5 + (swing ? 2 : 0), hem + 1]];
      const teeth = 7;
      for (let i = 0; i <= teeth; i++) {
        const u = 1 - i / teeth;
        points.push([hip[0] - wide + u * wide * 1.85 + sway, hem + (i % 2 ? 2 : look.floats ? -5 - Math.sin(t * 3 + i) * 1.5 : -0.5)]);
      }
      poly(points, (x, y) => {
        const v = Math.sin((x - this.ox - sway * s) / (1.5 * s) + (y - this.oy) * 0.02 + walk * Math.sin(stride) * 0.8);
        return look.body[v > 0.6 ? 2 : v > -0.4 ? 1 : 0];
      });
    }

    // Tronco e cinto
    limb(hip, chest, 3.6 * b, 4.6 * b, look.body);
    poly([[hip[0] - 3.6 * b, hip[1] + 3], [hip[0] + 3.8 * b, hip[1] + 3], [hip[0] + 3.6 * b, hip[1] + 1], [hip[0] - 3.4 * b, hip[1] + 1]], look.cloth[1]);
    poly([[hip[0] - 0.6, hip[1] + 2], [hip[0] + 3, hip[1] + 2], [hip[0] + 2.4 - walk, hip[1] - 8], [hip[0] - 0.4 - walk * 2, hip[1] - 6]], look.cloth[2]);
    if (look.bulk > 1.05) for (let i = 0; i < 2; i++) {
      pix.line(X(chest[0] - 2.5 * b), Y(chest[1] - 3 - i * 3.5), X(chest[0] + 3 * b), Y(chest[1] - 3.5 - i * 3.5), look.body[0]);
    }

    this.head(head, look, X, Y, s, t);

    if (look.shield) {
      const up = cast >= 0 ? keys(cast, [0, 0], [0.4, 5], [1, 0]) : swing ? -2 : 0;
      const c = [chest[0] + 6.5 + up * 0.4, chest[1] - 5 + up];
      limb(shoulderB, c, 1.8 * b, 1.5 * b, dark(look.body));
      this.shield(poly, c, look);
    }

    // Braço da arma
    const shoulder = [chest[0] - 0.5, chest[1] + 2];
    let reach = 9, armAngle = -0.75 + breath * 0.04 + Math.sin(stride) * walk * 0.15, weaponAngle = 0.95 + breath * 0.03;
    if (look.weapon === 'staff' || look.weapon === 'censer' || look.weapon === 'scythe' || look.weapon === 'spear') { armAngle = -0.35; weaponAngle = 1.5; }
    if (look.weapon === 'greatsword' || look.weapon === 'axe') { armAngle = -0.8; weaponAngle = 1.15 + breath * 0.03; }
    if (swing) {
      const thrust = look.weapon === 'spear';
      armAngle = thrust ? keys(atk, [0, armAngle], [0.28, -0.9], [0.45, 0.1], [0.6, 0.1], [1, armAngle]) : keys(atk, [0, armAngle], [0.28, 2.3], [0.45, -0.35], [0.62, -0.7], [1, armAngle]);
      weaponAngle = thrust ? keys(atk, [0, weaponAngle], [0.25, 0.1], [0.6, 0], [1, weaponAngle]) : keys(atk, [0, weaponAngle], [0.28, 2.9], [0.45, -0.25], [0.62, -0.8], [1, weaponAngle]);
      reach = thrust ? keys(atk, [0, 9], [0.28, 4], [0.45, 13], [1, 9]) : 10;
    } else if (atk >= 0) {
      armAngle = keys(atk, [0, armAngle], [0.3, 1.2], [0.5, 0.15], [1, armAngle]);
      weaponAngle = keys(atk, [0, weaponAngle], [0.3, 1.9], [0.5, 0.7], [1, weaponAngle]);
    }
    if (cast >= 0) {
      armAngle = keys(cast, [0, armAngle], [0.35, 1.5], [0.7, 1.1], [1, armAngle]);
      weaponAngle = keys(cast, [0, weaponAngle], [0.35, 1.6], [0.7, 1.35], [1, weaponAngle]);
    }
    let hand = [shoulder[0] + Math.cos(armAngle) * reach, shoulder[1] + Math.sin(armAngle) * reach];
    if (look.weapon === 'bow') {
      const drawn = atk >= 0 ? keys(atk, [0, 0], [0.38, 1], [0.44, 0], [1, 0]) : cast >= 0 ? keys(cast, [0, 0], [0.5, 1], [0.56, 0], [1, 0]) : 0;
      hand = [handB[0] - 2 - drawn * 8, handB[1]];
      this.bow(handB, hand, drawn, look, X, Y, s);
    } else this.weapon(hand, weaponAngle, look, X, Y, s, t);
    this.arm(limb, shoulder, hand, 1.9 * b, look.body, look.skin);
    if (b > 1.05) limb([shoulder[0] - 1.2, shoulder[1] + 0.6], [shoulder[0] + 1, shoulder[1] + 0.4], 3 * b, 2.6 * b, look.body);
  }

  private arm(limb: (a: number[], b: number[], r1: number, r2: number, c: Ramp) => void, from: number[], to: number[], r: number, c: Ramp, skin: Ramp) {
    const elbow = joint(from[0], from[1], to[0], to[1], 6, -1);
    limb(from, elbow, r, r * 0.85, c);
    limb(elbow, to, r * 0.85, r * 0.75, c);
    limb(to, to, 1.3, 1.3, skin);
  }

  private shield(poly: (p: number[][], c: Color | ((x: number, y: number) => Color)) => void, c: number[], look: Look) {
    const shape = (k: number) => [[-3.4 * k, 7 * k], [0.5, 8 * k], [4 * k, 7 * k], [3.8 * k, -2 * k], [0.5, -8 * k], [-3 * k, -2 * k]].map(([x, y]) => [c[0] + x, c[1] + y]);
    poly(shape(1), look.body[2]);
    poly(shape(0.78), (x, y) => look.cloth[(x + y) % 5 === 0 ? 1 : 2]);
    poly([[c[0], c[1] + 5], [c[0] + 1, c[1] + 5], [c[0] + 1, c[1] - 5], [c[0], c[1] - 5]], look.body[3]);
    poly([[c[0] - 2, c[1] + 2.5], [c[0] + 3, c[1] + 2.5], [c[0] + 3, c[1] + 1.5], [c[0] - 2, c[1] + 1.5]], look.body[3]);
  }

  private head(h: number[], look: Look, X: (v: number) => number, Y: (v: number) => number, s: number, t: number) {
    const { pix } = this;
    const at = (x: number, y: number) => [X(h[0] + x), Y(h[1] + y)] as const;
    const ball = (x: number, y: number, r: number, c: Ramp) => { const [a, b] = at(x, y); pix.limb(a, b, a, b, r * s, r * s, c); };
    const poly = (p: number[], c: Color) => { const out: number[] = []; for (let i = 0; i < p.length; i += 2) out.push(...at(p[i], p[i + 1])); pix.poly(out, c); };
    const dot = (x: number, y: number, c: Color, size = 1) => { const [a, b] = at(x, y); pix.rect(a, b, Math.max(1, size * s), Math.max(1, s), c); };
    const hood = (c: Ramp) => {
      ball(-0.6, 0.6, 4.9, c);
      poly([-5, 1, -3, 5.5, -7.5, 2.5], c[1]);
      poly([-4.5, -1, 3, -3, 2, -5.5, -5, -5], c[1]);
      poly([0.6, 3.2, 4.4, 1.8, 4.2, -2.8, 1, -3.4], 0x08070b);
      dot(2.2, 0.6, look.glow, 1.4);
    };
    switch (look.head) {
      case 'greathelm': {
        ball(0, 0, 4.4, look.body);
        poly([-3.8, 2, 4.6, 2, 4.8, -4.2, -3.2, -4.6], look.body[1]);
        poly([1, 5, 2, 5, 2.2, -4.4, 1.2, -4.4], look.body[3]);
        poly([0, 1.4, 5, 1.2, 5, 0, 0, 0.2], 0x08070b);
        dot(2.8, 0.8, look.glow, 1.2);
        for (let i = 0; i < 3; i++) dot(3 + (i % 2), -1.6 - i, 0x08070b);
        // Penacho
        poly([-0.5, 4, 1.2, 5.6, -4, 6.6 + Math.sin(t * 3) * 0.6, -10, 1 + Math.sin(t * 3) * 1.4, -5, 3], look.cloth[2]);
        break;
      }
      case 'hood': hood(look.cloth); break;
      case 'plague':
        hood(look.cloth);
        poly([2, 1.6, 9.5, -2.4, 2.4, -2.2], BONE[2]);
        poly([2, -0.4, 9.5, -2.4, 2.4, -2.2], BONE[1]);
        dot(2.6, 1.4, look.glow, 1.4);
        break;
      case 'veil':
      case 'halo': {
        if (look.head === 'halo') {
          const [cx, cy] = at(-1, 3);
          for (let a = 0; a < 40; a++) {
            const r = (a % 5 === 0 ? 10 : 7.6) * s, ang = (a / 40) * Math.PI * 2 + t * 0.15;
            pix.line(cx + Math.cos(ang) * 7 * s, cy + Math.sin(ang) * 7 * s, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, a % 5 === 0 ? GOLD[3] : GOLD[2]);
          }
        }
        ball(0.4, 0, 3.9, look.skin);
        ball(-1.2, 1, 4.6, look.body);
        poly([0.8, 3.6, 4.4, 2, 4.4, 0.4, 0.8, 0.2], look.body[2]);
        poly([-5.4, 1, 0.5, 2, 0, -6, -5, -9, -7 - Math.sin(t * 2.4), -8], look.body[1]);
        poly([-3.4, 4.4, 4, 3.2, 4, 2.4, -3.8, 3.4], GOLD[2]);
        dot(3.4, -2, look.skin[0], 1);
        break;
      }
      case 'sack':
        ball(0, 0, 4.3, BROWN);
        poly([-3, -2.5, 3.5, -2.5, 4.4, -5, -4, -5], BROWN[1]);
        dot(1.4, 0.8, 0x08070b, 1.4); dot(3.6, 0.8, 0x08070b, 1);
        dot(1.8, 0.8, look.glow, 0.8);
        poly([-3.5, -3.2, 4, -3.2, 4, -4, -3.5, -4], BONE[1]);
        break;
      case 'hat':
        ball(0.4, -0.5, 3.8, look.skin);
        poly([4, 0, 8, -2, 3.6, -2], look.skin[2]);
        dot(2.4, 0.6, look.glow, 1.2);
        poly([-8, 1.4, 8.5, 2, 5, 3.6, -5, 3.6], look.cloth[1]);
        poly([-4.4, 3.2, 4.4, 3.2, 1, 9, -5 + Math.sin(t * 2) * 0.6, 14, -8, 13], look.cloth[2]);
        poly([-4.4, 4.2, 4.2, 4.2, 4.4, 3.2, -4.4, 3.2], look.blade[3]);
        break;
      default: { // bare, skull, crown, horned
        const c = look.head === 'horned' && look.skin === SKIN ? look.body : look.skin;
        ball(0, 0.6, 4, c);
        ball(1.6, -1.6, 2.7, c);
        dot(1.2, 1, 0x08070b, 2); dot(3.6, 1, 0x08070b, 1);
        dot(1.7, 1, look.glow, 1);
        dot(1.6, -2.4, c[0], 2.4);
        if (look.head === 'bare') { dot(-3, 3.4, c[0], 1.6); dot(-3.6, 0, c[1], 1.4); }
        if (look.head === 'crown') {
          for (let i = 0; i < 5; i++) poly([-4.2 + i * 1.8, 2.4, -2.6 + i * 1.8, 2.4, -3.7 + i * 2, i % 2 ? 9 : 6.5], GOLD[i % 2 ? 3 : 2]);
          poly([-4.4, 3.6, 4.2, 3.6, 4.2, 2, -4.4, 2], GOLD[1]);
          poly([-4, 0, -2.5, 0, -4, -9, -7, -8], BONE[1]);
        }
        if (look.head === 'horned') for (const k of [0, 1]) {
          const x = -2.4 + k * 3.6;
          let [px, py] = at(x, 3);
          for (let i = 1; i <= 7; i++) {
            const [nx, ny] = at(x + Math.sin(i * 0.42) * 4 * (k ? 1 : -1.3), 3 + i * 1.15);
            pix.line(px, py, nx, ny, BONE[k ? 2 : 1], Math.max(1, Math.round((2.6 - i * 0.28) * s)));
            [px, py] = [nx, ny];
          }
        }
      }
    }
  }

  private weapon(hand: number[], angle: number, look: Look, X: (v: number) => number, Y: (v: number) => number, s: number, t: number) {
    const { pix } = this;
    const c = Math.cos(angle), n = Math.sin(angle);
    /** `along` segue o cabo; `side` é a perpendicular. */
    const P = (along: number, side = 0): [number, number] => [X(hand[0] + c * along - n * side), Y(hand[1] + n * along + c * side)];
    const quad = (points: [number, number][], color: Color) => pix.poly(points.flatMap(([a, b]) => P(a, b)), color);
    const pole = (from: number, to: number, color: Color, w = 1) => pix.line(...P(from), ...P(to), color, Math.max(1, Math.round(w * s)));
    const m = look.blade;
    let tip = 0;
    switch (look.weapon) {
      case 'sword':
      case 'greatsword': {
        const big = look.weapon === 'greatsword';
        const len = big ? 31 : 20, w = big ? 2.3 : 1.2;
        pole(-4, 1, BROWN[2], 1.2);
        quad([[2, w], [len - 3, w * 0.8], [len, 0], [2, 0]], m[3]);
        quad([[2, 0], [len, 0], [len - 3, -w * 0.8], [2, -w]], m[2]);
        if (big) pole(3, len - 6, m[1]);
        quad([[1, w + 2], [2.4, w + 2], [2.4, -w - 2], [1, -w - 2]], GOLD[2]);
        tip = len - 4;
        break;
      }
      case 'axe':
        pole(-8, 21, BROWN[2], 1.4);
        quad([[11, 0], [9, -8], [15, -10], [22, -8], [20, 0]], m[2]);
        quad([[9, -8], [15, -10], [22, -8], [21, -6.6], [15, -8.4], [10, -6.6]], m[3]);
        quad([[13, 0], [14, 4], [18, 4], [18, 0]], m[1]);
        tip = 17;
        break;
      case 'spear':
        pole(-16, 24, BROWN[2], 1.1);
        quad([[23, 2], [31, 0], [23, -2]], m[3]);
        tip = 28;
        break;
      case 'scythe':
        pole(-20, 21, BROWN[1], 1.2);
        for (let i = 0; i < 12; i++) {
          const u = i / 12, v = (i + 1) / 12;
          quad([[21 - u * u * 9, -u * 19], [21 - v * v * 9, -v * 19], [18 - v * v * 7 + v * 1.2, -v * 18], [18 - u * u * 7 + u * 1.2, -u * 18]], i > 8 ? m[3] : m[2]);
        }
        tip = 18;
        break;
      case 'staff': {
        pole(-20, 17, m[1], 1.2);
        quad([[17, 3], [23, 4], [20, 1.4], [20, -1.4], [23, -4], [17, -3]], m[2]);
        pix.disc(...P(21), 2 * s, look.glow);
        pix.disc(...P(21), 1 * s, 0xffffff);
        tip = 21;
        break;
      }
      case 'censer': {
        pole(-18, 16, GOLD[1], 1);
        const top = P(16), sway = Math.sin(t * 2.6) * 2.4 * s;
        const bx = top[0] + 3 * s + sway, by = top[1] + 9 * s;
        pix.line(top[0], top[1], bx, by, GOLD[1]);
        pix.limb(bx, by, bx, by + s, 2.4 * s, 2.4 * s, GOLD);
        pix.rect(bx - s, by, 2 * s, s, look.glow);
        this.tip = [bx, by];
        return;
      }
      case 'flame': {
        const [fx, fy] = P(3);
        for (let i = 0; i < 9; i++) {
          const u = ((t * 1.8 + i / 9) % 1);
          const x = fx + Math.sin(t * 9 + i * 2.1) * (2.4 - u * 1.6) * s, y = fy - u * 10 * s;
          pix.disc(x, y, (2.7 - u * 2.2) * s, u < 0.25 ? 0xfff0b0 : u < 0.55 ? 0xffb040 : 0xd8501c);
        }
        this.tip = [fx, fy - 3 * s];
        return;
      }
      case 'claws':
        for (const k of [-1.4, 0, 1.4]) pix.line(...P(1, k), ...P(6, k * 1.7 - 1), BONE[3], Math.max(1, Math.round(s * 0.8)));
        tip = 5;
        break;
    }
    this.tip = P(tip);
  }

  private bow(grip: number[], hand: number[], drawn: number, look: Look, X: (v: number) => number, Y: (v: number) => number, s: number) {
    const { pix } = this;
    const curve = (u: number) => [grip[0] + 1 - u * u * (5 + drawn * 3), grip[1] + u * (14 - drawn * 1.5)];
    for (let i = -8; i < 8; i++) {
      const a = curve(i / 8), b = curve((i + 1) / 8);
      pix.line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), look.blade[Math.abs(i) > 5 ? 3 : 2], Math.max(1, Math.round(1.4 * s)));
    }
    const top = curve(1), bottom = curve(-1), nock = drawn > 0 ? hand : [top[0], grip[1]];
    pix.line(X(top[0]), Y(top[1]), X(nock[0]), Y(nock[1]), 0xb8b0a0);
    pix.line(X(bottom[0]), Y(bottom[1]), X(nock[0]), Y(nock[1]), 0xb8b0a0);
    if (drawn > 0.05) {
      pix.line(X(nock[0]), Y(nock[1]), X(nock[0] + 14), Y(nock[1]), BONE[3]);
      pix.rect(X(nock[0] + 13), Y(nock[1]) - 1, 2, 3, look.glow);
    }
    this.tip = [X(grip[0] + 4), Y(grip[1])];
  }

  private wings(chest: number[], t: number, X: (v: number) => number, Y: (v: number) => number) {
    const { look, pix } = this;
    const feathered = look.head === 'halo';
    const c = feathered ? look.body : look.cloth === BLACK ? look.body : look.cloth;
    for (const [k, shade] of [[1.15, 0], [1, 1]] as const) {
      const flap = Math.sin(t * 2 + k * 2) * 3;
      const root = [chest[0] - 2, chest[1] + 2];
      const elbow = [root[0] - 13 * k, root[1] + 13 + flap];
      const ends = [[-31, 16], [-31, 5], [-25, -5], [-16, -10], [-8, -8]].map(([x, y]) => [root[0] + x * k, root[1] + y * (feathered ? 1.2 : 1) + flap * 1.3]);
      const shape = [root, elbow];
      ends.forEach((e, i) => { shape.push(e); if (i < ends.length - 1) { const nx = ends[i + 1]; shape.push([(e[0] + nx[0]) / 2 + 5, (e[1] + nx[1]) / 2 + 3]); } });
      pix.poly(shape.flatMap(([x, y]) => [X(x), Y(y)]), c[shade]);
      for (const e of ends) pix.line(X(elbow[0]), Y(elbow[1]), X(e[0]), Y(e[1]), c[shade + 1], Math.max(1, Math.round(look.scale * 0.7)));
      pix.line(X(root[0]), Y(root[1]), X(elbow[0]), Y(elbow[1]), c[shade + 1], Math.max(1, Math.round(2 * look.scale)));
    }
  }

  private beast(pose: Pose) {
    const { look, pix } = this;
    const s = look.scale, { time: t, walk, attack: atk } = pose;
    const X = (v: number) => this.ox + v * s, Y = (v: number) => this.oy - v * s;
    const limb = (ax: number, ay: number, bx: number, by: number, r1: number, r2: number, c: Ramp) => pix.limb(X(ax), Y(ay), X(bx), Y(by), r1 * s, r2 * s, c);
    const stride = t * 10;
    const pounce = atk >= 0 ? keys(atk, [0, 0], [0.28, -1], [0.45, 1], [1, 0]) : pose.cast >= 0 ? keys(pose.cast, [0, 0], [0.5, -0.8], [1, 0]) : 0;
    const rise = Math.max(0, pounce) * 7, push = pounce * 6 - pose.hit * 4;
    const breath = Math.sin(t * 3) * 0.5 * (1 - walk);
    const back = [-10 + push, 13 + rise * 0.5 + Math.abs(Math.sin(stride)) * walk];
    const front = [7 + push, 15 + rise + breath + Math.abs(Math.cos(stride)) * walk];
    const dark: Ramp = [look.body[0], look.body[0], look.body[1], look.body[2]];
    const leg = (x: number, y: number, phase: number, c: Ramp, hind: boolean) => {
      const fx = x + (hind ? -1 : 2) + Math.cos(phase) * 6 * walk + Math.max(0, pounce) * (hind ? -6 : 7);
      const fy = 1 + Math.max(0, Math.sin(phase)) * 4 * walk + rise * (hind ? 0 : 0.8);
      const k = joint(x, y, fx, fy, 7.5, hind ? -0.8 : 0.8);
      limb(x, y, k[0], k[1], hind ? 3 : 2.3, 1.5, c);
      limb(k[0], k[1], fx, fy, 1.5, 1, c);
      limb(fx, fy, fx + 2, fy, 1.1, 0.8, c);
    };
    leg(back[0] + 1, back[1] - 1, stride + 2.5, dark, true);
    leg(front[0] - 1, front[1] - 2, stride + 0.6, dark, false);
    // Cauda
    let [tx, ty] = [back[0] - 2, back[1] + 2];
    for (let i = 1; i <= 7; i++) {
      const nx = back[0] - 2 - i * 2, ny = back[1] + 2 + i * 0.9 + Math.sin(t * 5 - i * 0.7) * i * 0.35;
      limb(tx, ty, nx, ny, 1.6 - i * 0.17, 1.4 - i * 0.17, look.body);
      [tx, ty] = [nx, ny];
    }
    limb(back[0], back[1], front[0], front[1], 4, 5.4, look.body);
    // Costelas e espinhos
    for (let i = 0; i < 4; i++) {
      const x = back[0] + 6 + i * 3, y = back[1] + 1 + i * 0.4;
      pix.line(X(x), Y(y + 2), X(x + 1), Y(y - 3.5), i % 2 ? look.body[0] : look.body[3]);
    }
    for (let i = 0; i < 6; i++) {
      const u = i / 5, x = lerp(back[0] - 1, front[0] + 1, u), y = lerp(back[1] + 3.5, front[1] + 5, u);
      pix.poly([X(x - 1.4), Y(y - 0.5), X(x + 1.4), Y(y - 0.5), X(x - 2), Y(y + 4 + (i % 2) * 1.6)], look.cloth[2]);
    }
    leg(back[0], back[1], stride, look.body, true);
    leg(front[0] + 1, front[1] - 1, stride + Math.PI, look.body, false);
    // Pescoço, cabeça e mandíbula
    const hx = front[0] + 9.5, hy = front[1] + 4 + breath + pounce * 1.5;
    const jaw = 1 + Math.max(0, pounce) * 4.5 + (pose.cast >= 0 ? 3 : 0);
    limb(front[0] + 1, front[1] + 1, hx, hy, 4, 3, look.body);
    limb(hx, hy - 1.2, hx + 7, hy - 1.6 - jaw, 1.7, 0.9, dark);
    limb(hx, hy + 0.4, hx + 8, hy - 0.6, 3, 1.4, look.body);
    for (let i = 0; i < 3; i++) pix.set(X(hx + 4 + i * 1.8), Y(hy - 2.2), BONE[3]);
    pix.poly([X(hx - 3), Y(hy + 2), X(hx), Y(hy + 2.5), X(hx - 4.5), Y(hy + 7)], look.body[1]);
    pix.rect(X(hx + 2), Y(hy + 1.6), Math.ceil(1.6 * s), Math.ceil(s), look.glow);
    this.tip = [X(hx + 4), Y(hy)];
  }
}

export const lookFor = (sprite: string, path?: string): Look => LOOKS[path ? `${sprite}:${path}` : sprite] ?? LOOKS[sprite];
