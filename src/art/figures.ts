// Personagens esculpidos quadro a quadro sobre um esqueleto, em vista de três quartos, virados para a direita.
import { Pix, bayer, mix, type Color } from './pix';
import { Sculptor, darker, mat, type Bone, type Mat, type Pt } from './body';

const STEEL = mat(0x737b8c, true), IRON = mat(0x4a4a58, true), DARK = mat(0x2f2c3a, true), RUST = mat(0x74503f, true), GOLD = mat(0xa8803c, true);
const PALE = mat(0x9a9c88, true), COPPER = mat(0xa2502a, true), VIOLET = mat(0x5e4486, true), CRIMSON = mat(0x7c2a30, true);
const BONE = mat(0xb4a98c), SKIN = mat(0xb08670), DEAD = mat(0x7a8069), GREY = mat(0x807a78), ASH = mat(0x3a3034);
const BLACK = mat(0x2c2836), RED = mat(0x86262e), BLUE = mat(0x39496c), GREEN = mat(0x46573a), PURPLE = mat(0x523470), WHITE = mat(0xb6b4b4);
const EMBER = mat(0xa8441a), BROWN = mat(0x5c4232), TAN = mat(0x86694c), DEMON = mat(0x8a2a28);
const VOID = 0x08060c;

type Head = 'greathelm' | 'hood' | 'veil' | 'face' | 'skull' | 'sack' | 'crown' | 'horned' | 'plague' | 'halo' | 'hat';
type Weapon = 'greatsword' | 'sword' | 'staff' | 'bow' | 'scythe' | 'axe' | 'spear' | 'claws' | 'flame' | 'censer';
type Armor = 'plate' | 'leather' | 'cloth' | 'flesh';

export interface Look {
  kind: 'human' | 'beast';
  scale: number;
  armor: Armor;
  /** Armadura ou roupa principal. */
  body: Mat;
  /** Capa, saiote e detalhes. */
  cloth: Mat;
  skin: Mat; trim: Mat; blade: Mat;
  head: Head; weapon: Weapon;
  /** Comprimento da capa, de 0 a 1. */
  cape: number;
  /** Manto até os pés. */
  robe: boolean;
  shield: boolean;
  /** Sem pernas: flutua. */
  floats: boolean;
  wings: boolean;
  /** Largura dos ombros e grossura dos membros. */
  bulk: number;
  /** Curvatura das costas, em radianos. */
  hunch: number;
  /** Olhos e aura do personagem. */
  glow: Color;
  // Vindos dos equipamentos:
  /** Brilho da arma, quando difere do personagem. */
  flare?: Color;
  runes?: boolean;
  /** Gema no peito. */
  gem?: Color;
  /** Espinhos na ombreira. */
  spikes?: boolean;
  relic?: { color: Color; shards: number; ring: boolean };
}

const human = (look: Partial<Look>): Look => ({
  kind: 'human', scale: 1, armor: 'leather', body: IRON, cloth: BLACK, skin: SKIN, trim: BROWN, blade: STEEL, head: 'face', weapon: 'sword',
  cape: 0, robe: false, shield: false, floats: false, wings: false, bulk: 1, hunch: 0, glow: 0xffc070, ...look,
});
const beast = (look: Partial<Look>): Look => ({ ...human(look), kind: 'beast' });

export const LOOKS: Record<string, Look> = {
  knight: human({ armor: 'plate', body: STEEL, cloth: RED, trim: GOLD, head: 'greathelm', shield: true, cape: 0.95, bulk: 1.08, glow: 0xff5a40 }),
  'knight:a': human({ armor: 'plate', body: PALE, cloth: TAN, trim: GOLD, head: 'greathelm', shield: true, cape: 1, bulk: 1.2, glow: 0xffe8a0 }),
  'knight:b': human({ armor: 'plate', body: DARK, cloth: PURPLE, trim: VIOLET, head: 'horned', weapon: 'greatsword', blade: VIOLET, cape: 1, bulk: 1.12, glow: 0xc58cff }),
  priestess: human({ armor: 'cloth', body: WHITE, cloth: GREY, trim: GOLD, head: 'veil', weapon: 'censer', robe: true, cape: 0.6, bulk: 0.84, glow: 0xffe6a0 }),
  'priestess:a': human({ armor: 'cloth', body: WHITE, cloth: RED, trim: GOLD, head: 'halo', weapon: 'censer', robe: true, cape: 0.9, bulk: 0.86, glow: 0xff7a6a }),
  'priestess:b': human({ armor: 'cloth', body: BLACK, cloth: PURPLE, trim: GOLD, head: 'veil', weapon: 'staff', robe: true, cape: 0.9, bulk: 0.86, glow: 0xb98cff }),
  pyromancer: human({ armor: 'cloth', body: BROWN, cloth: EMBER, trim: TAN, head: 'hood', weapon: 'flame', robe: true, cape: 0.5, bulk: 0.92, glow: 0xff8a30 }),
  'pyromancer:a': human({ armor: 'cloth', body: RED, cloth: EMBER, trim: GOLD, head: 'horned', weapon: 'flame', robe: true, cape: 0.9, bulk: 0.98, glow: 0xff6a20 }),
  'pyromancer:b': human({ armor: 'plate', body: IRON, cloth: EMBER, trim: COPPER, head: 'hood', weapon: 'axe', blade: COPPER, cape: 0.6, bulk: 1.12, glow: 0xffb050 }),
  huntress: human({ body: BROWN, cloth: GREEN, trim: TAN, head: 'hood', weapon: 'bow', blade: TAN, cape: 0.8, bulk: 0.86, glow: 0xe8e0a0 }),
  'huntress:a': human({ body: BLACK, cloth: BLUE, trim: STEEL, head: 'plague', weapon: 'bow', cape: 1, bulk: 0.88, glow: 0x9cc8ff }),
  'huntress:b': human({ body: BROWN, cloth: GREEN, trim: BONE, head: 'plague', weapon: 'bow', blade: BONE, cape: 1, bulk: 0.88, glow: 0xa8d040 }),
  necromancer: human({ armor: 'cloth', body: BLACK, cloth: BLUE, skin: DEAD, trim: BONE, head: 'hood', weapon: 'scythe', robe: true, cape: 0.9, bulk: 0.92, hunch: 0.12, glow: 0x70e0d0 }),
  'necromancer:a': human({ armor: 'cloth', body: BLACK, cloth: TAN, skin: BONE, trim: BONE, head: 'horned', weapon: 'scythe', blade: BONE, robe: true, cape: 1, bulk: 1.02, hunch: 0.08, glow: 0xb8f0c0 }),
  'necromancer:b': human({ armor: 'cloth', body: PURPLE, cloth: BLACK, skin: DEAD, trim: VIOLET, head: 'hood', weapon: 'staff', robe: true, cape: 1, bulk: 0.92, hunch: 0.1, glow: 0xc070ff }),
  executioner: human({ armor: 'flesh', body: SKIN, cloth: BLACK, trim: IRON, head: 'sack', weapon: 'axe', bulk: 1.3, glow: 0xff5040 }),
  'executioner:a': human({ armor: 'flesh', body: SKIN, cloth: RED, trim: CRIMSON, head: 'sack', weapon: 'axe', blade: CRIMSON, cape: 0.8, bulk: 1.32, glow: 0xff3030 }),
  'executioner:b': human({ armor: 'plate', body: IRON, cloth: BLACK, trim: GOLD, head: 'greathelm', weapon: 'axe', blade: GOLD, cape: 0.95, bulk: 1.32, glow: 0xffd070 }),

  hollow: human({ body: RUST, cloth: TAN, skin: DEAD, trim: GREY, head: 'face', blade: RUST, cape: 0.3, bulk: 0.88, hunch: 0.3, glow: 0xff9040 }),
  hound: beast({ body: DEAD, cloth: BONE, glow: 0xff7040 }),
  archer: human({ body: BROWN, cloth: TAN, skin: DEAD, head: 'hood', weapon: 'bow', blade: BROWN, cape: 0.45, bulk: 0.82, hunch: 0.18, glow: 0xff9040 }),
  hanged: human({ armor: 'flesh', body: DEAD, cloth: BROWN, skin: DEAD, trim: TAN, head: 'sack', weapon: 'claws', bulk: 0.95, hunch: 0.36, glow: 0xc8d060 }),
  witch: human({ armor: 'cloth', body: GREEN, cloth: PURPLE, skin: DEAD, trim: BROWN, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 0.6, bulk: 0.86, hunch: 0.38, glow: 0xa8e050 }),
  leech: beast({ body: GREEN, cloth: PURPLE, glow: 0xc8e050 }),
  acolyte: human({ armor: 'cloth', body: WHITE, cloth: BLUE, trim: GOLD, head: 'hood', weapon: 'censer', robe: true, cape: 0.5, bulk: 0.9, glow: 0x9cc8ff }),
  wraith: human({ armor: 'cloth', body: BLUE, cloth: BLACK, skin: BONE, trim: BONE, head: 'skull', weapon: 'scythe', robe: true, floats: true, cape: 0.9, bulk: 0.88, hunch: 0.25, glow: 0x80d8ff }),
  sentinel: human({ scale: 1.1, armor: 'plate', body: STEEL, cloth: BLUE, trim: GOLD, head: 'greathelm', weapon: 'spear', shield: true, cape: 0.7, bulk: 1.22, glow: 0x8cc0ff }),
  ashborn: human({ armor: 'flesh', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'skull', blade: COPPER, cape: 0.4, bulk: 0.92, hunch: 0.2, glow: 0xff7a20 }),
  hellhound: beast({ scale: 1.1, body: ASH, cloth: EMBER, glow: 0xff6010 }),
  demon: human({ scale: 1.12, armor: 'flesh', body: DEMON, cloth: BLACK, skin: DEMON, trim: GOLD, head: 'horned', weapon: 'claws', bulk: 1.28, hunch: 0.2, wings: true, glow: 0xffa030 }),

  gravedigger: human({ scale: 1.15, body: BROWN, cloth: BLACK, skin: DEAD, trim: IRON, head: 'hood', weapon: 'spear', blade: IRON, cape: 0.5, bulk: 1.25, hunch: 0.3, glow: 0xffb060 }),
  drowned: human({ scale: 1.15, armor: 'plate', body: RUST, cloth: GREEN, skin: DEAD, trim: GREEN, head: 'greathelm', weapon: 'greatsword', blade: RUST, cape: 0.7, bulk: 1.25, hunch: 0.12, glow: 0xa8e050 }),
  bellringer: human({ scale: 1.18, armor: 'cloth', body: GREY, cloth: BLUE, trim: GOLD, head: 'sack', weapon: 'axe', blade: GOLD, robe: true, cape: 0.4, bulk: 1.35, hunch: 0.3, glow: 0x9cc8ff }),
  pyreknight: human({ scale: 1.18, armor: 'plate', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'horned', weapon: 'greatsword', blade: COPPER, cape: 0.9, bulk: 1.3, glow: 0xff7a20 }),

  bossKing: human({ scale: 1.75, armor: 'plate', body: IRON, cloth: RED, skin: BONE, trim: GOLD, head: 'crown', weapon: 'greatsword', blade: RUST, cape: 1, bulk: 1.24, hunch: 0.14, glow: 0xff6040 }),
  bossWitch: human({ scale: 1.75, armor: 'cloth', body: GREEN, cloth: PURPLE, skin: DEAD, trim: BONE, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 1, bulk: 1.08, hunch: 0.34, glow: 0xb0f050 }),
  bossSeraph: human({ scale: 1.8, armor: 'cloth', body: WHITE, cloth: BLUE, trim: GOLD, head: 'halo', weapon: 'scythe', robe: true, floats: true, wings: true, cape: 0.8, bulk: 0.92, glow: 0xa8d8ff }),
  bossDemon: human({ scale: 1.9, armor: 'flesh', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'horned', weapon: 'axe', blade: COPPER, wings: true, bulk: 1.42, hunch: 0.16, glow: 0xff7818 }),
};

export const isRanged = (look: Look) => ['staff', 'bow', 'flame', 'censer'].includes(look.weapon) && look.kind === 'human';
export const lookFor = (sprite: string, path?: string): Look => LOOKS[path ? `${sprite}:${path}` : sprite] ?? LOOKS[sprite];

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

/** Interpola listas de valores entre instantes: [instante, ...valores]. */
function keys(t: number, frames: number[][]): number[] {
  let i = 1;
  while (i < frames.length - 1 && t > frames[i][0]) i++;
  const a = frames[i - 1], b = frames[i], u = ease((t - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, k) => lerp(v, b[k + 1], u));
}

/** Mão (x, y), ângulo da arma, avanço do quadril e inclinação do tronco. */
type Grip = [number, number, number, number, number];

const IDLE: Record<Weapon, Grip> = {
  sword: [3, 34, 0.62, 0, 0.06], greatsword: [5, 36, 1.12, 0, 0.08], axe: [4, 32, 0.78, 0, 0.1], scythe: [8, 38, 1.42, 0, 0.06],
  spear: [5, 35, 1.16, 0, 0.05], staff: [11, 41, 1.52, 0, 0.03], censer: [11, 42, 1.5, 0, 0.02], flame: [14, 36, 1.57, 0, 0.05],
  bow: [6, 36, 0, 0, 0.05], claws: [9, 33, -0.7, 0, 0.12],
};

function strikeKeys(w: Weapon): number[][] {
  const rest = IDLE[w];
  if (w === 'spear') return [[0, ...rest], [0.26, -10, 45, 0.12, -4, -0.12], [0.42, 15, 45, -0.02, 8, 0.32], [0.58, 15, 45, -0.02, 8, 0.32], [1, ...rest]];
  if (w === 'claws') return [[0, ...rest], [0.26, -8, 60, 1.6, -4, -0.2], [0.44, 16, 42, -0.6, 8, 0.45], [0.6, 11, 30, -1.1, 7, 0.4], [1, ...rest]];
  if (w === 'staff' || w === 'censer' || w === 'flame') return [[0, ...rest], [0.3, 3, 52, 1.9, -2, -0.1], [0.46, 15, 48, 0.85, 3, 0.2], [0.62, 15, 48, 0.85, 3, 0.18], [1, ...rest]];
  // Golpe descendente: sobe por trás, passa sobre a cabeça e termina baixo à frente.
  return [[0, ...rest], [0.25, -8, 57, 2.5, -4, -0.2], [0.35, 4, 62, 1.45, 2, 0.08], [0.45, 15, 40, -0.14, 9, 0.36], [0.6, 12, 30, -0.55, 9, 0.4], [1, ...rest]];
}
const castKeys = (w: Weapon): number[][] => {
  const rest = IDLE[w];
  return [[0, ...rest], [0.32, 5, 58, 1.62, -2, -0.12], [0.66, 7, 59, 1.5, 1, -0.02], [1, ...rest]];
};

/** Meio de um membro de dois segmentos. `bend` 1 dobra como cotovelo; -1, como joelho. */
function joint(a: Pt, b: Pt, l1: number, l2: number, bend: number): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01) || 1e-6;
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
  return [a[0] + ux * along + uy * off, a[1] + uy * along - ux * off];
}
/** Limita o alvo ao alcance do membro. */
function reach(a: Pt, b: Pt, max: number): Pt {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return d <= max ? b : [a[0] + ((b[0] - a[0]) * max) / d, a[1] + ((b[1] - a[1]) * max) / d];
}
/** Sistema de coordenadas local: origem e inclinação para a frente. */
const frame = (o: Pt, lean: number) => {
  const c = Math.cos(lean), s = Math.sin(lean);
  return (x: number, y: number): Pt => [o[0] + x * c + y * s, o[1] + y * c - x * s];
};
type Frame = ReturnType<typeof frame>;

export class Figure {
  readonly pix: Pix;
  /** Ponto do chão, entre os pés. */
  readonly ox: number;
  readonly oy: number;
  /** Onde a arma ou mão brilha, em pixels do quadro. */
  tip: Pt = [0, 0];
  /** Cor do filete de luz que o cenário lança na silhueta. */
  rim: Color = 0xffe0b0;
  private readonly art: Sculptor;

  /** `mirrored`: a figura será espelhada na tela, então a luz também precisa ser. */
  constructor(public look: Look, mirrored = false) {
    const s = look.scale;
    this.pix = new Pix(Math.ceil(156 * s), Math.ceil(112 * s));
    this.ox = Math.round(72 * s);
    this.oy = this.pix.h - 5;
    this.art = new Sculptor(this.pix, this.ox, this.oy, s, mirrored ? 1 : -1);
  }

  get height() { return (this.look.kind === 'beast' ? 36 : 65) * this.look.scale; }

  draw(pose: Pose): HTMLCanvasElement {
    this.pix.clear();
    if (this.look.kind === 'beast') this.beast(pose);
    else this.human(pose);
    this.art.finish(0x08060c, this.rim);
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

  // ---------- Humanoides ----------

  private human(pose: Pose) {
    const { look, art } = this;
    const { time: t, walk, attack: atk, cast, hit } = pose;
    const b = look.bulk, thick = 0.55 + b * 0.45;
    const stride = t * 7.2;
    const breath = Math.sin(t * 2.1) * (1 - walk);
    const striking = atk >= 0;

    const [hx, hy, wa, push, lean0] = striking ? keys(atk, strikeKeys(look.weapon)) : cast >= 0 ? keys(cast, castKeys(look.weapon)) : IDLE[look.weapon];
    const effort = clamp(Math.abs(push) / 9);

    // Quadril, tronco e cabeça
    const lift = look.floats ? 5 + Math.sin(t * 2) * 1.8 : 0;
    const pelvis: Pt = [push - hit * 4, 30 + lift - effort * 3 - Math.abs(Math.cos(stride)) * 1.4 * walk + breath * 0.25];
    const lean = lean0 + walk * 0.14 - hit * 0.28;
    const T = frame(pelvis, lean);
    const C = frame(T(0, 7.5), lean + look.hunch + breath * 0.012);
    const twist = Math.sin(stride) * walk * 1.2 + (striking ? push * 0.14 : 0);
    const near: Pt = C(-5 * b + twist, 10.2 + breath * 0.3), far: Pt = C(5.2 * b - twist * 0.6, 10.9 + breath * 0.3);
    const neck = C(0.6, 13.5);
    const H = frame(C(1.6 + look.hunch * 5, 19.4 - look.hunch * 5), lean * 0.45 + look.hunch * 0.35 - hit * 0.3);

    // A mão acompanha o tronco
    const drift = { x: pelvis[0] + lean * 12 + look.hunch * 12, y: pelvis[1] - 30 - look.hunch * 6 };
    let hand = reach(near, [hx + drift.x - push + (striking ? push * 0.4 : 0) + Math.sin(stride) * walk * 1.5, hy + drift.y + breath * 0.4], 20.5 * (0.9 + b * 0.1));
    if (look.weapon === 'staff' && !striking && cast < 0) hand = reach(near, [hand[0], hand[1]], 20);

    if (look.wings) this.wings(C, t, effort);
    if (look.head === 'halo') this.halo(H, t);
    if (look.cape) this.cape(C, pelvis, pose, b);

    // Pernas: passada com apoio e balanço, joelhos sempre para a frente
    const step = (phase: number, base: number, lead: number): Foot => {
      const c = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
      const planted = c < 0.55;
      const u = planted ? c / 0.55 : (c - 0.55) / 0.45;
      const x = planted ? lerp(12, -11, u) : lerp(-11, 12, ease(u));
      const y = planted ? 0 : Math.sin(u * Math.PI) * 6;
      const pitch = planted ? (u > 0.72 ? -(u - 0.72) * 2.2 : Math.max(0, 0.16 - u) * 2) : lerp(-0.7, 0.35, u);
      return { x: lerp(base + lead * effort * Math.sign(push || 1), x, walk) + pelvis[0] * (1 - walk) * 0.35, y: y * walk, pitch: pitch * walk };
    };
    const farFoot = step(stride + Math.PI, 7.5, 9), nearFoot = step(stride, -7, -4);
    const farHip = T(2.6 * b, 0.5), nearHip = T(-2.6 * b, 0);
    const farHand = this.farHand(hand, wa, far, C, pose);

    if (!look.floats) this.leg(farHip, farFoot, thick, true);
    if (!look.shield || look.robe) this.arm(far, farHand, thick, true);
    if (!look.floats) this.leg(nearHip, nearFoot, thick, false);

    if (look.robe) this.robe(T, pelvis, [nearFoot, farFoot], pose, b);
    this.torso(T, C, b, pose);
    if (look.shield) {
      this.arm(far, farHand, thick, true);
      this.shield(farHand);
    }
    // Pescoço e cabeça
    art.part((p) => art.tube(p, [[...neck, 2.4 * thick], [...H(-0.6, -3.4), 2.3 * thick]], darker(look.armor === 'plate' ? look.body : look.skin)));
    this.head(H, t, b);

    if (look.weapon === 'bow') this.bow(farHand, hand, pose);
    else this.weapon(hand, wa, t);
    if (look.weapon !== 'bow' && this.twoHanded) this.hand(farHand, thick, true);
    this.arm(near, hand, thick, false);
    if (look.spikes) for (const [x, y, l] of [[-1, 2.6, 7], [-3.4, 1, 6], [1.6, 3, 5]]) {
      const o = C(0, 0), d = C(x * 0.5, 1), base: Pt = [near[0] - 0.8 + x * 0.7, near[1] + y];
      art.part((p) => art.tube(p, [[...base, 1.5], [base[0] + (d[0] - o[0]) * l, base[1] + (d[1] - o[1]) * l, 0.3]], look.trim));
    }
    if (look.relic) this.relic(C, t);
  }

  /** Fragmentos da relíquia que flutuam atrás do ombro. */
  private relic(C: Frame, t: number) {
    const { art } = this;
    const { color, shards } = this.look.relic!;
    const m = mat(color);
    for (let i = 0; i < shards; i++) {
      const a = t * 0.9 + (i / shards) * Math.PI * 2;
      const [x, y] = C(-13 + Math.cos(a) * (shards > 1 ? 4.5 : 0), 17 + Math.sin(a) * (shards > 1 ? 3.5 : 0) + Math.sin(t * 2) * 1.2);
      const k = i ? 0.65 : 1;
      art.part((p) => {
        art.flat(p, [[x, y + 4.6 * k], [x + 2.4 * k, y], [x, y - 4.6 * k], [x - 2.4 * k, y]], m.tones[2]);
        art.flat(p, [[x, y + 4.6 * k], [x, y], [x - 2.4 * k, y]], m.tones[4]);
        art.dot(p, [x, y], 0xffffff);
      });
    }
  }

  private get twoHanded() { return ['greatsword', 'axe', 'scythe'].includes(this.look.weapon); }

  /** Mão de trás: no cabo da arma, no escudo, no arco ou livre. */
  private farHand(hand: Pt, angle: number, shoulder: Pt, C: Frame, pose: Pose): Pt {
    const { look } = this;
    const max = 20 * (0.9 + look.bulk * 0.1);
    if (this.twoHanded) {
      const along = look.weapon === 'greatsword' ? -5 : 9;
      return reach(shoulder, [hand[0] + Math.cos(angle) * along, hand[1] + Math.sin(angle) * along], max);
    }
    if (look.weapon === 'bow') {
      const aim = pose.attack >= 0 ? keys(pose.attack, [[0, 0], [0.16, 1], [0.7, 1], [1, 0]])[0] : pose.cast >= 0 ? keys(pose.cast, [[0, 0], [0.2, 1], [0.75, 1], [1, 0]])[0] : 0;
      const low = C(13, -4), high = C(23, 11);
      return reach(shoulder, [lerp(low[0], high[0], aim), lerp(low[1], high[1], aim)], max);
    }
    if (look.shield) {
      const up = pose.cast >= 0 ? Math.sin(pose.cast * Math.PI) * 5 : 0;
      return reach(shoulder, C(13 + up * 0.4, 0.5 + up), max);
    }
    const swing = Math.sin(pose.time * 7.2 + Math.PI) * pose.walk * 4;
    if (pose.cast >= 0) { const [x, y] = keys(pose.cast, [[0, 9, -4], [0.32, 12, 17], [0.66, 17, 12], [1, 9, -4]]); return reach(shoulder, C(x, y), max); }
    if (look.weapon === 'claws' && pose.attack >= 0) { const [x, y] = keys(pose.attack, [[0, 12, -5], [0.35, 4, 18], [0.55, 21, 2], [1, 12, -5]]); return reach(shoulder, C(x, y), max); }
    if (look.weapon === 'flame') return reach(shoulder, C(14 + swing * 0.4, 3), max);
    return reach(shoulder, C((look.weapon === 'claws' ? 13 : 9) + swing, look.weapon === 'claws' ? -5 : -6), max);
  }

  private leg(hip: Pt, foot: Foot, k: number, behind: boolean) {
    const { look, art } = this;
    const shade = (m: Mat) => (behind ? darker(m) : m);
    const ankle: Pt = [foot.x, foot.y + 3.6 + Math.max(0, -foot.pitch) * 4];
    const at = reach(hip, ankle, 28.6);
    const knee = joint(hip, at, 14.6, 14.2, -1);
    const plate = look.armor === 'plate', flesh = look.armor === 'flesh';
    const thigh = shade(flesh ? look.cloth : plate ? darker(look.body, 0.25) : look.trim === GOLD || look.robe ? look.body : darker(look.body, 0.3));
    const boot = shade(plate ? look.body : flesh ? look.skin === SKIN ? BROWN : look.body : look.trim.metal ? BROWN : darker(look.trim, 0.2));
    const mid = (a: Pt, c: Pt, u: number): Pt => [lerp(a[0], c[0], u), lerp(a[1], c[1], u)];

    art.part((p) => art.tube(p, [[...hip, 4.5 * k], [...mid(hip, knee, 0.4), 4.2 * k], [...knee, 2.9 * k]], thigh));
    // Panturrilha saliente atrás, canela reta na frente
    const calf = mid(knee, at, 0.34);
    art.part((p) => {
      art.tube(p, [[...knee, 2.7 * k], [calf[0] - 0.9, calf[1], 3.3 * k], [...mid(knee, at, 0.75), 2.3 * k], [...at, 2 * k]], boot);
      // Pé com calcanhar e bico
      const F = frame(at, -foot.pitch);
      art.tube(p, [[...F(-1.2, -1.7), 1.8], [...F(1.6, -1.6), 1.9], [...F(5.4 + k, -2.3), 1.15]], boot);
    });
    if (plate) {
      art.part((p) => { art.blob(p, knee[0] + 0.7, knee[1], 2.9 * k, shade(look.body)); art.dot(p, [knee[0] + 0.4, knee[1] + 0.6], shade(look.trim).tones[3]); });
      const a = mid(hip, knee, 0.25), c = mid(hip, knee, 0.72);
      art.part((p) => art.tube(p, [[a[0] + 0.8, a[1], 3.5 * k], [c[0] + 0.7, c[1], 2.9 * k]], shade(look.body)));
    } else if (!flesh) {
      // Barra dobrada da bota
      const c = mid(knee, at, 0.16);
      art.part((p) => art.tube(p, [[c[0] - 1.8, c[1], 1.7 * k], [c[0] + 1.6, c[1] - 0.3, 1.6 * k]], shade(look.trim)));
    } else {
      for (const u of [0.35, 0.55, 0.75]) { const c = mid(knee, at, u); art.part((p) => art.line(p, [c[0] - 2.6, c[1] + 0.5], [c[0] + 2.2, c[1] - 0.4], shade(look.trim).tones[2])); }
    }
  }

  private arm(shoulder: Pt, hand: Pt, k: number, behind: boolean) {
    const { look, art } = this;
    const shade = (m: Mat) => (behind ? darker(m) : m);
    const elbow = joint(shoulder, hand, 10.6, 10.4, 1);
    const mid = (a: Pt, c: Pt, u: number): Pt => [lerp(a[0], c[0], u), lerp(a[1], c[1], u)];
    const plate = look.armor === 'plate', cloth = look.armor === 'cloth', flesh = look.armor === 'flesh';
    const upper = shade(plate ? darker(look.body, 0.25) : look.body);
    const lower = shade(flesh ? look.body : plate ? look.body : cloth ? look.body : look.trim);

    art.part((p) => art.tube(p, [[...shoulder, 3.5 * k], [...mid(shoulder, elbow, 0.5), 3.1 * k], [...elbow, 2.2 * k]], upper));
    if (cloth) {
      // Manga larga que cai do antebraço
      const w = mid(elbow, hand, 0.86);
      art.part((p) => art.panel(p, [[elbow[0] - 1.8, elbow[1] + 1.4], [elbow[0] + 1, elbow[1] + 2.4], [w[0] + 0.4, w[1] + 2.6], [w[0] + 0.6, w[1] - 1.8], [w[0] - 3.4, w[1] - 6.6], [elbow[0] - 2.4, elbow[1] - 2.2]], lower, (x, y) => Math.sin(x * 1.1 + y * 0.5)));
      art.part((p) => art.line(p, [w[0] + 0.4, w[1] + 2.2], [w[0] - 3, w[1] - 6.2], shade(look.trim).tones[2]));
    } else {
      art.part((p) => art.tube(p, [[...elbow, 2.2 * k], [...mid(elbow, hand, 0.35), 2.75 * k], [...hand, 1.7 * k]], lower));
      if (!flesh) { const w = mid(elbow, hand, 0.72); art.part((p) => art.tube(p, [[...w, 2.5 * k], [...mid(elbow, hand, 0.82), 2.3 * k]], shade(plate ? look.trim : darker(look.trim, 0.25)))); }
    }
    this.hand(hand, k, behind);

    // Ombreira
    const out: Pt = [shoulder[0] + (behind ? 0.8 : -0.8), shoulder[1] + 0.9];
    if (plate) {
      for (let i = 2; i >= 0; i--) art.part((p) => art.tube(p, [[out[0] + (behind ? 0.4 : -0.4) * i, out[1] - i * 2, (4.1 - i * 0.35) * k], [out[0] + 1.2, out[1] - i * 2 - 0.2, (3.9 - i * 0.35) * k]], shade(look.body)));
      if (!behind) art.part((p) => art.dot(p, [out[0] - 0.4, out[1] + 1.4], look.trim.tones[4]));
    } else if (cloth) art.part((p) => art.tube(p, [[out[0] + 1.4, out[1] + 0.6, 2.8 * k], [out[0], out[1] - 0.6, 3.3 * k], [out[0] - (behind ? -0.4 : 0.6), out[1] - 3.4, 3.1 * k]], shade(look.cloth)));
    else if (flesh) { if (look.trim.metal && !behind) art.part((p) => { art.tube(p, [[out[0] + 1.4, out[1] + 0.4, 3.3 * k], [out[0] - 0.4, out[1] - 1.4, 3.8 * k]], look.trim); art.line(p, [out[0] - 3, out[1] - 3], [out[0] + 3, out[1] - 2.2], look.trim.tones[4]); }); }
    else art.part((p) => { art.tube(p, [[out[0] + 1.4, out[1] + 0.3, 3 * k], [out[0], out[1] - 1.8, 3.6 * k]], shade(look.trim)); art.line(p, [out[0] - 3, out[1] - 3.6], [out[0] + 3, out[1] - 3], shade(look.trim).tones[0]); });
  }

  private hand(at: Pt, k: number, behind: boolean) {
    const { look, art } = this;
    const m = look.armor === 'plate' ? look.body : look.armor === 'leather' ? darker(BROWN, 0.2) : look.skin;
    art.part((p) => art.tube(p, [[at[0] - 0.5, at[1] + 0.2, 2.1 * k], [at[0] + 0.7, at[1] - 0.2, 1.9 * k]], behind ? darker(m, 0.25) : m));
  }

  private torso(T: Frame, C: Frame, b: number, pose: Pose) {
    const { look, art } = this;
    const { body, cloth, trim, armor } = look;
    const w = b;
    // Abdômen e quadril
    art.part((p) => art.panel(p, [T(-4.9 * w, -2), T(-4.3 * w, 4), C(-4 * w, 1), C(4 * w, 1), T(4.2 * w, 4), T(4.8 * w, -2)], armor === 'plate' ? darker(body, 0.35) : armor === 'flesh' ? body : darker(body, 0.12)));
    if (armor === 'flesh') for (const y of [0.4, 3.2]) art.part((p) => art.line(p, T(-1.4, y + 2), T(3.2, y + 2), body.tones[1]));

    // Caixa torácica: ombros largos, cintura estreita
    const chest: Pt[] = [C(-4.4 * w, 0), C(-6.4 * w, 5), C(-6.8 * w, 10), C(-3.6 * w, 13), C(3 * w, 13.2), C(6 * w, 10.4), C(6 * w, 5), C(4.2 * w, 0)];
    art.part((p) => art.panel(p, chest, body, armor === 'cloth' ? (x, y) => Math.sin(x * 0.9 - y * 0.25) * 0.7 : undefined));

    if (armor === 'plate') {
      // Quilha do peitoral, frisos e lâminas do abdômen
      art.part((p) => { art.line(p, C(1.6, 12), C(2, 1.4), body.tones[4]); art.line(p, C(2.6, 12), C(3, 1.4), body.tones[1]); });
      art.part((p) => { art.line(p, C(-5 * w, 12.2), C(1.4, 10.4), trim.tones[3]); art.line(p, C(1.4, 10.4), C(5 * w, 12), trim.tones[2]); });
      for (const y of [4.6, 2.2]) art.part((p) => art.tube(p, [[...T(-3.8 * w, y), 1.3], [...T(3.6 * w, y), 1.3]], body));
    } else if (armor === 'flesh') {
      // Peitorais e correias cruzadas
      art.part((p) => art.tube(p, [[...C(-3.6 * w, 7.8), 3 * w], [...C(-0.6, 7.2), 2.6 * w]], body));
      art.part((p) => art.tube(p, [[...C(2.6, 7.4), 2.4 * w], [...C(4.2 * w, 8), 2.2 * w]], body));
      if (look.body === ASH) for (const [a, c] of [[C(-4, 9), C(-1, 4)], [C(-1, 4), C(2.5, 6.5)], [C(-1, 4), T(0.5, 3)]]) art.part((p) => art.line(p, a, c, look.glow));
      else art.part((p) => { art.line(p, C(-5 * w, 12), C(4.6 * w, 1), cloth.tones[1], 1.8); });
    } else if (armor === 'leather') {
      art.part((p) => { art.line(p, C(-5 * w, 11), C(4 * w, 0.6), trim.tones[2], 1.7); art.dot(p, C(-0.4, 5.8), GOLD.tones[4]); });
      for (let i = 0; i < 4; i++) art.part((p) => art.line(p, C(1.6, 11 - i * 2.6), C(3.6, 10.4 - i * 2.6), body.tones[0]));
    } else {
      // Estola que desce do pescoço
      art.part((p) => art.panel(p, [C(-1.6, 13), C(1, 9), C(3.8, 13), C(4.6, 5), T(4.2, 4), T(0.6, 3.6), C(-0.4, 5)], cloth));
      art.part((p) => { art.line(p, C(-1.2, 12.6), C(1.2, 8.8), trim.tones[3]); art.line(p, C(1.2, 8.8), C(3.8, 12.6), trim.tones[2]); });
    }

    if (look.gem !== undefined) art.part((p) => { art.blob(p, ...C(1.8, 8.6), 2.1, trim); art.dot(p, C(1.2, 9.2), look.gem!, 1.6, 1.6); });

    // Saiote: tecido na frente, placas nas laterais
    const sway = Math.sin(pose.time * 2.3) * 0.7 - pose.walk * 3 - (pose.attack >= 0 ? 2 : 0);
    if (!look.robe) {
      const long = armor === 'flesh' ? 15 : 13;
      art.part((p) => art.panel(p, [T(-5.2 * w, 0.6), T(5 * w, 0.6), [T(5.4 * w, 0)[0] + sway * 0.4, T(0, -long * 0.62)[1]], [T(2.4, 0)[0] + sway, T(0, -long)[1]], [T(-0.6, 0)[0] + sway, T(0, -long + 3)[1]], [T(-3.4 * w, 0)[0] + sway, T(0, -long + 0.6)[1]], [T(-6.2 * w, 0)[0] + sway * 0.7, T(0, -long * 0.7)[1]]], cloth, (x) => Math.sin(x * 1.5 - sway)));
      if (armor === 'plate') for (const side of [-1, 1]) for (let i = 1; i >= 0; i--) {
        const x = side * 4.1 * w, y = -1.6 - i * 3.2;
        art.part((p) => art.panel(p, [T(x - 3 * w, y + 2.6), T(x + 3 * w, y + 2.6), T(x + 3.2 * w + side * 0.6, y - 1.2), T(x + side * 0.8, y - 2.6), T(x - 3.2 * w + side * 0.6, y - 1.2)], body));
      }
    }
    art.part((p) => { art.tube(p, [[...T(-4.8 * w, 1.3), 1.5], [...T(4.7 * w, 1.3), 1.5]], darker(trim.metal && armor !== 'plate' ? trim : BROWN, 0.1)); });
    art.part((p) => { art.blob(p, ...T(1.8, 1.3), 1.9, GOLD); });
  }

  private robe(T: Frame, pelvis: Pt, feet: Foot[], pose: Pose, b: number) {
    const { look, art } = this;
    const { time: t, walk } = pose;
    const left = Math.min(feet[0].x, feet[1].x) - 4.5, right = Math.max(feet[0].x, feet[1].x) + 4.5;
    const sway = Math.sin(t * 2.2) * 0.8 - walk * 2.5;
    const floats = look.floats;
    const l = floats ? pelvis[0] - 10 * b - 3 : left + sway, r = floats ? pelvis[0] + 7 * b - 3 : right + sway * 0.4;
    const points: Pt[] = [T(-4.6 * b, 2.5), T(4.6 * b, 2.5), [Math.max(T(6.6 * b, -6)[0], pelvis[0] + 7 * b + walk * 4), pelvis[1] - 7], [floats ? r - 1 : Math.max(r - 0.6, pelvis[0] + 8.5 + walk * 6), pelvis[1] * 0.45]];
    const teeth = 9;
    for (let i = 0; i <= teeth; i++) {
      const u = i / teeth, x = lerp(r, l, u);
      const wave = Math.sin(t * 3 + i * 1.3);
      points.push([x, floats ? 5 + (i % 2 ? 7 : -1) + wave * 1.4 - Math.sin(u * Math.PI) * 3 : 1.8 + (i % 2 ? 1.5 : 0) + wave * 0.3 + (walk > 0.2 ? Math.max(0, wave) * 0.8 : 0)]);
    }
    points.push([l + 1.6, pelvis[1] * 0.42], T(-6.6 * b, -6));
    const mid = (l + r) / 2;
    // Dobras que se abrem do quadril até a barra
    const fold = (x: number, y: number) => {
      const open = 0.35 + (1 - clamp(y / 30)) * 0.65;
      return Math.sin(((x - lerp(mid, pelvis[0], clamp(y / 30))) / open) * 0.95 + Math.sin(t * 2.2) * 0.3);
    };
    art.part((p) => art.panel(p, points, look.body, fold));
    // Faixa frontal com barra de metal
    const hem = floats ? 9 : 4.5, cx = lerp(mid, r, 0.42);
    art.part((p) => art.panel(p, [T(-0.6, 2), T(4 * b, 2), [cx + 3.4, hem], [cx - 2.4, hem - 0.8]], look.cloth, (x) => Math.sin(x * 1.1) * 0.5));
    art.part((p) => { art.line(p, [cx - 2.2, hem + 1.6], [cx + 3.2, hem + 2.4], look.trim.tones[3]); });
  }

  /** Capa em duas faces: ondula mais longe dos ombros e se desfaz na barra. */
  private cape(C: Frame, pelvis: Pt, pose: Pose, b: number) {
    const { look, art } = this;
    const { time: t, walk } = pose;
    const len = 46 * look.cape;
    const wind = 3 + walk * 17 + (pose.attack >= 0 ? 7 : 0);
    const n = 9;
    const l: Pt[] = [], r: Pt[] = [];
    const a = C(-7 * b, 11.5), c = C(5 * b, 11.5);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const wave = Math.sin(t * (2.6 + walk * 5) - u * 4.2) * u * (1.2 + walk * 3);
      const back = -u * wind * (0.45 + u * 0.75);
      const drop = len * u * (1 - walk * 0.16 * u);
      l.push([a[0] + back - u * 4 * b + wave, a[1] - drop + Math.sin(t * 3 - u * 3) * u * walk * 2]);
      r.push([lerp(c[0], pelvis[0] + 4 * b, Math.min(1, u * 1.6)) + back * 0.75 + wave * 0.7, c[1] - drop - u]);
    }
    const hem: Pt[] = [];
    for (let i = 1; i < 10; i++) {
      const u = i / 10;
      hem.push([lerp(l[n][0], r[n][0], u), lerp(l[n][1], r[n][1], u) - (i % 2 ? 3.4 + ((i * 5) % 3) : -1.2) + Math.sin(t * 4 + i) * 0.6]);
    }
    // A barra se arrasta no chão em vez de atravessá-lo.
    const rest = (q: Pt): Pt => [q[0], Math.max(q[1], -0.5)];
    const fold = (x: number, y: number) => Math.sin((x + (y - 40) * 0.12) * 0.95 + Math.sin(t * 2) * 0.4);
    art.part((p) => art.panel(p, [...l, ...hem, ...r.slice().reverse()].map(rest), darker(look.cloth, 0.12), fold));
  }

  // ---------- Cabeças ----------

  private halo(H: Frame, t: number) {
    const { art, look } = this;
    art.part((p) => {
      const n = 48;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.12, a2 = ((i + 1) / n) * Math.PI * 2 + t * 0.12;
        art.line(p, H(-0.5 + Math.cos(a) * 10.5, 1.5 + Math.sin(a) * 10.5), H(-0.5 + Math.cos(a2) * 10.5, 1.5 + Math.sin(a2) * 10.5), look.trim.tones[3]);
        if (i % 4 === 0) art.line(p, H(-0.5 + Math.cos(a) * 11.5, 1.5 + Math.sin(a) * 11.5), H(-0.5 + Math.cos(a) * (i % 8 ? 13.5 : 16), 1.5 + Math.sin(a) * (i % 8 ? 13.5 : 16)), look.trim.tones[4]);
      }
    });
  }

  private eyes(p: Pix, H: Frame, y: number, x1 = 1, x2 = 4) {
    this.art.dot(p, H(x1, y), this.look.glow, 1.3, 1);
    this.art.dot(p, H(x2, y), this.look.glow, 0.9, 1);
  }

  /** Rosto descarnado ou caveira. */
  private face(H: Frame, skull: boolean) {
    const { art, look } = this;
    const m = look.skin;
    art.part((p) => {
      art.tube(p, [[...H(-1, 1.6), 4.9], [...H(0.8, 1.4), 4.7]], m);
      art.panel(p, [H(-1.8, -1), H(4.9, -0.4), H(4.6, -3.4), H(2.8, -5.8), H(0, -5.4)], m);
    });
    art.part((p) => {
      // Arcada, órbitas e nariz
      art.line(p, H(0, 1.7), H(5, 1.5), m.tones[3]);
      art.flat(p, [H(0, 1), H(2.6, 1), H(2.4, -1), H(0.4, -1)], VOID);
      art.flat(p, [H(3.8, 0.9), H(5.2, 0.8), H(5, -0.9), H(4, -0.9)], VOID);
      art.dot(p, H(3.2, -1.4), skull ? VOID : m.tones[3], 1, 1.4);
      this.eyes(p, H, 0.4, 1, 4.2);
      if (skull) for (let i = 0; i < 4; i++) { art.dot(p, H(1 + i, -3.4), i % 2 ? VOID : m.tones[4], 1, 1.3); }
      else { art.line(p, H(1.6, -3.6), H(4.2, -3.5), m.tones[0]); art.line(p, H(-0.4, -1.8), H(1, -3.4), m.tones[1]); }
    });
  }

  private head(H: Frame, t: number, b: number) {
    const { art, look } = this;
    const { cloth, trim, body } = look;
    const cowl = (m: Mat) => {
      art.part((p) => art.tube(p, [[...H(-5.4, -7.4), 3], [...H(0, -8.6), 3.2], [...H(4.6, -7.6), 2.6]], darker(m, 0.1)));
      art.part((p) => art.panel(p, [H(-5, -7), H(-6.4, -1), H(-6.6, 3), H(-4, 6.6), H(-0.4, 7.8), H(3.4, 6.4), H(5.4, 2.6), H(5.4, -1.6), H(3.6, -6.8)], m, (x, y) => Math.sin(x * 0.55 + y * 0.35) * 0.7));
      art.part((p) => art.flat(p, [H(0.2, 3.6), H(2.8, 4.8), H(4.8, 2.4), H(4.9, -1.4), H(3.4, -5.4), H(0.8, -5), H(-0.8, -1)], VOID));
    };
    switch (look.head) {
      case 'greathelm': {
        const sway = Math.sin(t * 2.6) * 0.8;
        art.part((p) => art.tube(p, [[...H(0.6, 6.6), 1.5], [...H(-3, 8.4 + sway * 0.3), 2.3], [...H(-7.4, 6.4 + sway), 2.2], [...H(-10.4, 1.6 + sway * 1.6), 1]], cloth));
        art.part((p) => art.panel(p, [H(-4.6, -5.4), H(-5.2, 0), H(-4.8, 3.6), H(-2.8, 6), H(0.6, 7), H(3.8, 5.8), H(5.6, 2.6), H(5.6, -2.4), H(4.2, -6), H(0.4, -6.8)], body));
        art.part((p) => { art.line(p, H(2.6, 6.2), H(3, -6), trim.tones[3]); art.line(p, H(-1.4, 2), H(5.4, 2), trim.tones[2]); });
        art.part((p) => {
          art.flat(p, [H(-1, 1), H(5.6, 0.8), H(5.6, -0.7), H(-0.8, -0.5)], VOID);
          this.eyes(p, H, 0.4, 0.6, 4.2);
          for (let i = 0; i < 3; i++) { art.dot(p, H(0.6, -2.4 - i * 1.3), VOID); art.dot(p, H(4.4, -2.4 - i * 1.3), VOID); }
        });
        break;
      }
      case 'hood':
        cowl(cloth);
        art.part((p) => art.panel(p, [H(1, -2.6), H(4.4, -2.4), H(3.4, -5.2), H(1.6, -5)], darker(look.skin, 0.25)));
        art.part((p) => this.eyes(p, H, 0.6, 1.2, 3.6));
        break;
      case 'plague':
        cowl(cloth);
        art.part((p) => art.tube(p, [[...H(2.4, -0.8), 2.9], [...H(6, -2), 1.9], [...H(9.6, -3.8), 1.2], [...H(12, -5.8), 0.5]], BONE));
        art.part((p) => { art.line(p, H(4, -2.6), H(11, -5.4), BONE.tones[0]); art.blob(p, ...H(2, 0.8), 1.5, trim); art.dot(p, H(1.6, 1.2), look.glow, 1.2, 1.2); });
        break;
      case 'veil':
      case 'halo': {
        // Véu longo atrás, rosto pálido e tiara
        const s = Math.sin(t * 2);
        art.part((p) => art.panel(p, [H(-1, 6.4), H(-5.4, 3), H(-6.6, -3), H(-8.6 - s * 0.6, -13), H(-3, -12), H(2, -9), H(3, 2)], darker(body, 0.12), (x, y) => Math.sin(x * 1.1 + y * 0.2)));
        art.part((p) => { art.tube(p, [[...H(0.8, 0.6), 4.3], [...H(1.8, -2), 3.4], [...H(2.6, -4), 1.9]], look.skin); });
        art.part((p) => { art.dot(p, H(1.4, 0), look.skin.tones[0], 1.4); art.dot(p, H(4, 0), look.skin.tones[0], 1); art.dot(p, H(2.6, -3.2), 0x7a2a2c, 1.3); });
        art.part((p) => art.panel(p, [H(-4.8, -4), H(-5.4, 2), H(-3.4, 5.8), H(0.6, 6.9), H(4, 5), H(4.9, 2.4), H(1.6, 3.4), H(-1.2, 1.6), H(-2, -4.4)], body));
        art.part((p) => { art.line(p, H(-1.6, 3.4), H(4.8, 3), trim.tones[3]); art.dot(p, H(2.8, 4.6), look.glow, 1.2, 1.4); });
        break;
      }
      case 'sack':
        art.part((p) => art.panel(p, [H(-3.8, -5.6), H(-5.2, -1), H(-5, 3), H(-2.4, 6), H(1, 6.4), H(4, 4.8), H(5.2, 1), H(4.6, -3.4), H(3, -6)], TAN, (x, y) => Math.sin(x * 0.8 + y * 0.9) * 0.5));
        art.part((p) => {
          art.flat(p, [H(0, 1.6), H(2, 1.4), H(1.8, -0.4), H(0.2, -0.2)], VOID); art.flat(p, [H(3.6, 1.4), H(4.9, 1.2), H(4.7, -0.5), H(3.8, -0.4)], VOID);
          this.eyes(p, H, 0.7, 0.7, 3.9);
          for (let i = 0; i < 4; i++) art.line(p, H(0.8 + i, -2.4), H(0.9 + i, -3.8), TAN.tones[0]);
        });
        art.part((p) => art.tube(p, [[...H(-3.6, -5.6), 1.3], [...H(3.2, -6), 1.2]], look.weapon === 'claws' ? BONE : BROWN));
        if (look.weapon === 'claws') art.part((p) => art.tube(p, [[...H(-2, -6), 0.9], [...H(-4, -12), 0.9], [...H(-3.4 + Math.sin(t * 2.4), -20), 0.8]], BONE));
        break;
      case 'hat':
        art.part((p) => { for (let i = 0; i < 4; i++) art.line(p, H(-4 + i * 1.2, 0), H(-6.4 + i * 1.2 + Math.sin(t * 2 + i) * 0.5, -10), GREY.tones[i % 2 ? 2 : 1], 1.3); });
        this.face(H, false);
        art.part((p) => art.tube(p, [[...H(3.8, -0.4), 1.2], [...H(6.8, -2.2), 0.8]], look.skin));
        art.part((p) => art.panel(p, [H(-5, 3), H(-4, 9), H(-5.6, 14), H(-10.5 + Math.sin(t * 1.8) * 0.5, 17), H(-3, 17.4), H(1.6, 12), H(4.8, 3.4)], cloth, (x, y) => Math.sin(y * 0.9 + x * 0.3) * 0.7));
        art.part((p) => art.panel(p, [H(-12, 2), H(-6, 4.6), H(5, 4.8), H(11.5, 1.8), H(5, 2), H(-5, 1.8)], cloth));
        art.part((p) => art.line(p, H(-4.8, 5.2), H(4.6, 5.4), trim.tones[3], 1.3));
        break;
      case 'crown': {
        const s = Math.sin(t * 1.8) * 0.6;
        art.part((p) => { for (let i = 0; i < 5; i++) art.line(p, H(-4.8 + i, 2), H(-8 + i * 1.3 + s, -11 - (i % 2) * 2), GREY.tones[i % 2 ? 3 : 2], 1.2); });
        this.face(H, true);
        for (let i = 0; i < 5; i++) { const x = -4.6 + i * 2.35; art.part((p) => art.panel(p, [H(x - 1.2, 4), H(x + 1.2, 4), H(x + (i - 2) * 0.5, i % 2 ? 13 : 10.4)], trim)); }
        art.part((p) => { art.panel(p, [H(-5.6, 5.2), H(5.4, 5), H(5.4, 2.8), H(-5.6, 3)], trim); art.dot(p, H(2.4, 4.6), look.glow, 1.3, 1.2); });
        break;
      }
      case 'horned': {
        const horn = (x: number, dir: number, m: Mat) => {
          const bones: Bone[] = [];
          for (let i = 0; i <= 7; i++) { const u = i / 7; bones.push([...H(x + dir * Math.sin(u * 2.5) * 6.4, 3.4 + u * 11.5), 2.2 * (1 - u) + 0.35]); }
          art.part((p) => art.tube(p, bones, m));
        };
        horn(2.6, 1, darker(BONE, 0.3));
        if (look.armor === 'flesh' || look.skin === BONE) this.face(H, look.skin !== DEMON);
        else {
          const m = look.armor === 'plate' ? body : darker(look.cloth, 0.1);
          if (look.armor !== 'plate') cowl(m);
          else art.part((p) => art.panel(p, [H(-4.6, -5.6), H(-5.4, 1), H(-3.6, 5.4), H(0.4, 6.6), H(4, 5), H(5.8, 1), H(4.8, -4), H(3, -7), H(0.4, -5.8)], m));
          art.part((p) => { art.flat(p, [H(-0.6, 1.6), H(2.8, 0.2), H(5.6, 1.4), H(5.2, -0.6), H(2.8, -1.8), H(-0.4, -0.4)], VOID); this.eyes(p, H, 0.3, 0.8, 4); });
          if (look.armor === 'plate') art.part((p) => { art.line(p, H(2.8, 6.4), H(2.8, -0.4), m.tones[4]); art.line(p, H(2.8, -2.4), H(2.6, -6.4), m.tones[0]); });
        }
        horn(-2.4, -1, BONE);
        break;
      }
      case 'skull': cowl(darker(cloth, 0.05)); this.face(H, true); art.part((p) => art.tube(p, [[...H(-4.6, -3), 1.8], [...H(-5, 3), 2], [...H(-2, 6.6), 1.9], [...H(2.6, 6.2), 1.4]], cloth)); break;
      default:
        this.face(H, false);
        // Restos de elmo
        art.part((p) => art.panel(p, [H(-5.8, 0), H(-5.4, 4.4), H(-2, 6.8), H(2.4, 6.4), H(5.2, 3.4), H(5.2, 2), H(-1.6, 2.6), H(-2.4, -2.4), H(-5, -3)], body));
        art.part((p) => art.line(p, H(-5, 2.6), H(5, 2.4), body.tones[4]));
    }
    if (look.armor === 'plate' && look.head !== 'hood') art.part((p) => art.tube(p, [[...H(-4 * b, -7.6), 1.6], [...H(3.6 * b, -8), 1.5]], body));
  }

  // ---------- Armas ----------

  private shield(at: Pt) {
    const { art, look } = this;
    const S = frame([at[0] + 1.6, at[1] + 1], 0.06);
    const shape = (k: number): Pt[] => [[-6.4, 9.6], [0.6, 11.4], [7.2, 9.6], [7, 0], [4.6, -7], [0.6, -12.4], [-3.8, -7], [-6.4, 0]].map(([x, y]) => S(x * k, y * k));
    art.part((p) => art.panel(p, shape(1), look.body));
    art.part((p) => art.panel(p, shape(0.78), look.cloth));
    art.part((p) => { art.line(p, S(0.4, 8.4), S(0.4, -8.4), look.trim.tones[3], 1.4); art.line(p, S(-4.4, 3), S(5, 3), look.trim.tones[3], 1.4); });
    art.part((p) => art.blob(p, ...S(0.6, 3), 2.3, look.trim));
  }

  private weapon(hand: Pt, angle: number, t: number) {
    const { art, look } = this;
    const c = Math.cos(angle), n = Math.sin(angle);
    /** `along` segue o cabo; `side` é a perpendicular. */
    const P = (along: number, side = 0): Pt => [hand[0] + c * along - n * side, hand[1] + n * along + c * side];
    const m = look.blade;
    const pole = (from: number, to: number, r: number, k: Mat) => art.part((p) => art.tube(p, [[...P(from), r], [...P(to), r]], k));
    const wood = darker(BROWN, 0.12);
    const flare = look.flare ?? look.glow;
    /** Inscrições acesas ao longo da arma. */
    const runes = (from: number, to: number, side = 0) => {
      if (!look.runes) return;
      for (let a = from, i = 0; a <= to; a += 3, i++) art.dot(this.pix, P(a, side + (i % 2 ? 0.7 : -0.7)), Math.sin(t * 4 - i) > 0.2 ? 0xffffff : flare, 1.2, 1.2);
    };
    const mark = (q: Pt) => { this.tip = [art.X(q[0]), art.Y(q[1])]; };
    switch (look.weapon) {
      case 'sword':
      case 'greatsword': {
        const big = look.weapon === 'greatsword';
        const len = big ? 43 : 29, w = big ? 2.9 : 1.7;
        pole(big ? -9 : -4, 2, 1, wood);
        art.part((p) => {
          art.flat(p, [P(3, w), P(len - 5, w * 0.85), P(len, 0), P(3, 0)], m.tones[3]);
          art.flat(p, [P(3, 0), P(len, 0), P(len - 5, -w * 0.85), P(3, -w)], m.tones[1]);
          art.line(p, P(4, w), P(len - 5, w * 0.85), m.tones[4]);
          if (big) art.line(p, P(4), P(len * 0.7), m.tones[2], 1);
          if (look.flare !== undefined) art.line(p, P(5), P(len - 7), look.flare);
        });
        runes(7, len - 8);
        art.part((p) => art.tube(p, [[...P(2.4, -w - 3), 0.9], [...P(2.8), 1.4], [...P(2.4, w + 3), 0.9]], look.trim.metal ? look.trim : GOLD));
        art.part((p) => art.blob(p, ...P(big ? -10 : -5), 1.6, look.trim.metal ? look.trim : GOLD));
        mark(P(len - 8));
        break;
      }
      case 'axe':
        pole(-12, 27, 1.1, wood);
        art.part((p) => {
          art.panel(p, [P(16, -1), P(13, -8), P(11, -12), P(17, -14.5), P(24, -14.4), P(30, -11.5), P(27, -7), P(24.5, -1)], m);
          art.line(p, P(11, -12), P(17, -14.5), m.tones[4]); art.line(p, P(17, -14.5), P(24, -14.4), m.tones[4]); art.line(p, P(24, -14.4), P(30, -11.5), m.tones[4]);
        });
        art.part((p) => art.panel(p, [P(18, 1), P(17, 5), P(20.4, 9), P(23.6, 5), P(23, 1)], m));
        art.part((p) => art.tube(p, [[...P(16.5), 1.8], [...P(24.5), 1.8]], look.trim.metal ? look.trim : IRON));
        if (look.flare !== undefined) art.line(this.pix, P(15, -9), P(26, -9), look.flare);
        runes(14, 27, -6);
        mark(P(21, -8));
        break;
      case 'spear':
        pole(-24, 32, 0.95, wood);
        art.part((p) => { art.flat(p, [P(31, 0), P(35, 2.4), P(43, 0)], m.tones[4]); art.flat(p, [P(31, 0), P(35, -2.4), P(43, 0)], m.tones[2]); });
        art.part((p) => art.blob(p, ...P(31), 1.6, look.trim));
        mark(P(38));
        break;
      case 'scythe':
        pole(-30, 27, 1.05, wood);
        art.part((p) => {
          const outer: Pt[] = [], inner: Pt[] = [];
          for (let i = 0; i <= 12; i++) { const u = i / 12; outer.push(P(28 + Math.sin(u * 2.2) * 5 - u * u * 13, -u * 27)); inner.push(P(24 + Math.sin(u * 2.2) * 4 - u * u * 8.4, -u * 26.6)); }
          art.panel(p, [...outer, ...inner.slice().reverse()], m);
          for (let i = 0; i < 12; i++) art.line(p, inner[i], inner[i + 1], look.flare ?? m.tones[4]);
        });
        runes(8, 20);
        art.part((p) => art.tube(p, [[...P(22), 1.6], [...P(28), 1.8]], look.trim));
        mark(P(24, -14));
        break;
      case 'staff':
        pole(-34, 21, 1, look.blade === STEEL ? wood : look.blade);
        art.part((p) => { art.tube(p, [[...P(20), 1.2], [...P(24, 3.4), 1.1], [...P(29, 3), 0.5]], look.trim); art.tube(p, [[...P(20), 1.2], [...P(24, -3.4), 1.1], [...P(29, -3), 0.5]], look.trim); });
        art.part((p) => { art.tube(p, [[...P(25.4), 2.2]], mat(flare)); art.dot(p, P(25.8, 0.4), 0xffffff, 1, 1); });
        runes(5, 18);
        mark(P(25.4));
        break;
      case 'censer': {
        pole(-30, 20, 0.95, look.trim);
        art.part((p) => art.tube(p, [[...P(20), 1], [...P(24, -2), 1], [...P(23, -6), 0.8]], look.trim));
        const top = P(23, -6), sway = Math.sin(t * 2.4) * 2.6 - c * 3;
        const x = top[0] + sway, y = top[1] - 11;
        art.part((p) => art.line(p, top, [x, y + 3], look.trim.tones[3]));
        art.part((p) => { art.tube(p, [[x, y + 1.6, 1.8], [x, y - 1, 3], [x, y - 3, 1.6]], look.trim); art.dot(p, [x - 1.6, y], flare, 3, 1); art.dot(p, [x - 0.8, y - 1.6], flare, 1.6, 1); });
        runes(5, 18);
        for (let i = 0; i < 5; i++) { const u = (t * 0.5 + i / 5) % 1; art.dot(this.pix, [x + Math.sin(t * 2 + i * 2) * 2 * u, y + 4 + u * 12], WHITE.tones[u < 0.5 ? 2 : 1], 1 + (u < 0.5 ? 1 : 0), 1); }
        mark([x, y]);
        break;
      }
      case 'flame': {
        const [fx, fy] = P(4);
        for (let i = 0; i < 12; i++) {
          const u = (t * 1.5 + i / 12) % 1;
          const x = fx + Math.sin(t * 8 + i * 2.1) * (3.2 - u * 2), y = fy + u * 15;
          this.pix.disc(art.X(x), art.Y(y), Math.max(0.6, (3.9 - u * 3.4) * look.scale), u < 0.22 ? 0xfff2b8 : u < 0.5 ? (look.flare === undefined ? 0xffb444 : mix(look.flare, 0xffffff, 0.35)) : look.flare ?? 0xd8501c);
        }
        mark([fx, fy + 4]);
        break;
      }
      case 'claws':
        for (const k of [-1.8, 0, 1.8]) art.part((p) => art.tube(p, [[...P(1.6, k), 0.9], [...P(5.5, k * 1.5), 0.7], [...P(8.6, k * 1.3 - 1.4), 0.35]], BONE));
        mark(P(6));
        break;
    }
  }

  private bow(grip: Pt, hand: Pt, pose: Pose) {
    const { art, look } = this;
    const pull = pose.attack >= 0 ? keys(pose.attack, [[0, 0], [0.14, 0], [0.38, 1], [0.43, 0], [1, 0]])[0] : pose.cast >= 0 ? keys(pose.cast, [[0, 0], [0.16, 0], [0.48, 1], [0.53, 0], [1, 0]])[0] : 0;
    const aiming = (pose.attack >= 0 && pose.attack < 0.75) || (pose.cast >= 0 && pose.cast < 0.8);
    const B = frame(grip, aiming ? 0 : 0.42);
    const limb = (dir: number): Bone[] => Array.from({ length: 7 }, (_, i) => { const u = i / 6; return [...B(1.2 - u * u * (6 + pull * 4) + (u > 0.9 ? 1.4 : 0), dir * u * (21 - pull * 2)), 1.35 - u * 0.7] as Bone; });
    const up = limb(1), down = limb(-1);
    art.part((p) => { art.tube(p, up, look.blade); art.tube(p, down, look.blade); });
    if (look.flare !== undefined) for (const l of [up, down]) for (const i of look.runes ? [2, 3, 4, 5] : [3, 5]) art.dot(this.pix, [l[i][0], l[i][1]], look.flare, 1.4, 1.4);
    art.part((p) => art.tube(p, [[...B(1.2, 2.4), 1.5], [...B(1.2, -2.4), 1.5]], darker(BROWN, 0.2)));
    const a: Pt = [up[6][0], up[6][1]], b: Pt = [down[6][0], down[6][1]];
    if (aiming && pull > 0.02) {
      // A corda e a mão recuam até o rosto
      const nock: Pt = [lerp(a[0], hand[0] + 1, 1), grip[1]];
      art.line(this.pix, a, nock, 0xc8c0b0); art.line(this.pix, b, nock, 0xc8c0b0);
      art.part((p) => { art.line(p, nock, [grip[0] + 7, grip[1]], TAN.tones[4]); art.flat(p, [[grip[0] + 6, grip[1] + 1.8], [grip[0] + 11, grip[1]], [grip[0] + 6, grip[1] - 1.8]], look.flare ?? look.glow); });
    } else art.line(this.pix, a, b, 0xc8c0b0);
    this.hand(grip, 0.92, true);
    this.tip = [art.X(grip[0] + 6), art.Y(grip[1])];
  }

  private wings(C: Frame, t: number, effort: number) {
    const { art, look } = this;
    const feathers = look.head === 'halo';
    const skin = feathers ? look.body : look.skin === DEMON ? darker(DEMON, 0.2) : look.cloth;
    for (const back of [true, false]) {
      const flap = Math.sin(t * 1.9 + (back ? 0.5 : 0)) * 3 + effort * 5;
      const k = back ? 1.08 : 1, m = back ? darker(skin, 0.45) : skin;
      const root = C(back ? 1 : -3, 9);
      const elbow: Pt = [root[0] - 13 * k, root[1] + 17 + flap];
      const tips: Pt[] = [[-36, 23], [-38, 9], [-33, -5], [-24, -15], [-13, -17]].map(([x, y]) => [root[0] + x * k, root[1] + y + flap * 1.2]);
      if (feathers) {
        // Três fileiras de penas, das longas às curtas
        for (let row = 0; row < 3; row++) for (let i = 9; i >= 0; i--) {
          const u = i / 9, start: Pt = u < 0.5 ? [lerp(root[0], elbow[0], u * 2), lerp(root[1], elbow[1], u * 2)] : [lerp(elbow[0], tips[0][0] + 10, u * 2 - 1), lerp(elbow[1], tips[0][1], u * 2 - 1)];
          const len = (30 - row * 8) * (0.6 + u * 0.5), a = -1.9 - u * 0.95;
          const end: Pt = [start[0] + Math.cos(a) * len, start[1] + Math.sin(a) * len];
          art.part((p) => art.tube(p, [[...start, 2.2], [lerp(start[0], end[0], 0.7), lerp(start[1], end[1], 0.7), 2.1], [...end, 0.5]], row === 2 ? m : darker(m, 0.2 - row * 0.1)));
        }
      } else {
        const shape: Pt[] = [root, elbow];
        tips.forEach((e, i) => { shape.push(e); const nx = tips[i + 1]; if (nx) shape.push([lerp((e[0] + nx[0]) / 2, elbow[0], 0.24), lerp((e[1] + nx[1]) / 2, elbow[1], 0.24)]); });
        art.part((p) => art.panel(p, shape, darker(m, 0.25), (x, y) => Math.sin(Math.atan2(y - elbow[1], x - elbow[0]) * 12) * 0.8));
        for (const e of tips) art.part((p) => art.tube(p, [[...elbow, 1.3], [lerp(elbow[0], e[0], 0.5) - 1, lerp(elbow[1], e[1], 0.5) + 1, 1], [...e, 0.4]], m));
      }
      art.part((p) => art.tube(p, [[...root, 2.6], [lerp(root[0], elbow[0], 0.5) + 1, lerp(root[1], elbow[1], 0.5), 2.2], [...elbow, 1.8]], m));
      if (!feathers) art.part((p) => art.tube(p, [[...elbow, 1.2], [elbow[0] + 1, elbow[1] + 5, 0.4]], BONE));
    }
  }

  // ---------- Feras ----------

  private beast(pose: Pose) {
    const { look, art } = this;
    const { time: t, walk, attack: atk } = pose;
    const m = look.body, back = darker(m, 0.42);
    const stride = t * 10;
    const pounce = atk >= 0 ? keys(atk, [[0, 0], [0.26, -1], [0.44, 1], [0.6, 0.8], [1, 0]])[0] : pose.cast >= 0 ? keys(pose.cast, [[0, 0], [0.4, -0.7], [1, 0]])[0] : 0;
    const up = Math.max(0, pounce), low = Math.max(0, -pounce);
    const breath = Math.sin(t * 3) * 0.5 * (1 - walk);
    const push = pounce * 8 - pose.hit * 5;
    const bound = Math.sin(stride) * walk;
    const rump: Pt = [-15 + push, 22 + up * 3 + bound * 1.6 - low * 1];
    const chest: Pt = [9 + push, 23 + up * 10 - bound * 1.6 - low * 5 + breath];
    const spine: Pt = [(rump[0] + chest[0]) / 2, (rump[1] + chest[1]) / 2 + 2.4 + bound];

    const hind = (x: number, phase: number, c: Mat) => {
      const swing = Math.cos(phase) * walk;
      const paw: Pt = [rump[0] + x - 3 + swing * 9 - up * 9, 1.4 + Math.max(0, Math.sin(phase)) * 5 * walk + up * 1.5];
      const hip: Pt = [rump[0] + x * 0.5 + 1, rump[1] - 1];
      const hock: Pt = [paw[0] - 3.6 - up * 2, paw[1] + 8.6];
      const knee = joint(hip, hock, 9.6, 9.2, -1);
      art.part((p) => art.tube(p, [[...hip, 5.2], [lerp(hip[0], knee[0], 0.5), lerp(hip[1], knee[1], 0.5), 4.7], [...knee, 2.8]], c));
      art.part((p) => { art.tube(p, [[...knee, 2.5], [...hock, 1.6], [...paw, 1.4]], c); art.tube(p, [[...paw, 1.6], [paw[0] + 3.6, paw[1] - 0.2, 1.3]], c); });
      art.part((p) => { for (const k of [2.6, 4.2]) art.dot(p, [paw[0] + k, paw[1] - 0.4], BONE.tones[3]); });
    };
    const fore = (x: number, phase: number, c: Mat) => {
      const swing = Math.cos(phase) * walk;
      const paw: Pt = [chest[0] + x + swing * 9 + up * 12, 1.4 + Math.max(0, Math.sin(phase)) * 5 * walk + up * 11];
      const shoulder: Pt = [chest[0] + x * 0.4, chest[1] - 1.5];
      const elbow = joint(shoulder, [paw[0] - 0.6, paw[1] + 3], 10, 10.6, 1);
      art.part((p) => art.tube(p, [[...shoulder, 4.6], [...elbow, 2.7]], c));
      art.part((p) => { art.tube(p, [[...elbow, 2.4], [paw[0] - 0.4, paw[1] + 3.4, 1.6], [...paw, 1.5]], c); art.tube(p, [[...paw, 1.7], [paw[0] + 3.4, paw[1] - 0.2, 1.3]], c); });
      art.part((p) => { for (const k of [2.4, 4]) art.dot(p, [paw[0] + k, paw[1] - 0.4], BONE.tones[3]); });
    };

    // Cauda, patas de trás do lado oposto e tronco
    art.part((p) => art.tube(p, Array.from({ length: 8 }, (_, i): Bone => [rump[0] - 3 - i * 2.7, rump[1] + 1.5 - i * 0.9 + Math.sin(t * 4.5 - i * 0.6) * i * 0.45, 2.1 - i * 0.22]), m));
    hind(4, stride + 2.4, back);
    fore(5, stride + 0.7, back);
    art.part((p) => art.tube(p, [[...rump, 5.6], [spine[0] - 1, spine[1], 5], [chest[0] - 3, chest[1], 7], [chest[0] + 1.5, chest[1] - 0.5, 6.4]], m));
    // Costelas à mostra e barriga funda
    for (let i = 0; i < 5; i++) {
      const u = i / 5, x = lerp(spine[0] - 1, chest[0], u), y = lerp(spine[1], chest[1], u);
      art.part((p) => { art.line(p, [x, y + 3], [x + 1.6, y], m.tones[3]); art.line(p, [x + 1.6, y], [x + 0.8, y - 4], m.tones[3]); });
      art.line(this.pix, [x + 1.3, y + 2.6], [x + 2.6, y - 0.4], m.tones[0]);
    }
    // Crista de espinhos
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      const x = u < 0.5 ? lerp(rump[0], spine[0], u * 2) : lerp(spine[0], chest[0] + 3, u * 2 - 1), y = u < 0.5 ? lerp(rump[1], spine[1], u * 2) : lerp(spine[1], chest[1] + 2, u * 2 - 1);
      art.part((p) => art.panel(p, [[x - 1.8, y + 4.4], [x + 1.8, y + 4.6], [x - 2.8, y + 9 + Math.sin(u * Math.PI) * 4]], look.cloth));
    }
    hind(-1, stride, m);

    // Pescoço, crânio alongado e mandíbula
    const skull: Pt = [chest[0] + 12 + up * 3, chest[1] + 6.5 + breath + up * 2 - low * 3];
    const open = 0.18 + up * 0.75 + (pose.cast >= 0 ? 0.5 : 0) + Math.max(0, Math.sin(t * 3)) * 0.05;
    const J = frame([skull[0] + 1, skull[1] - 1.8], open);
    art.part((p) => art.tube(p, [[...J(0, 0), 2], [...J(6, -0.6), 1.3], [...J(9.6, -0.2), 0.8]], back));
    art.part((p) => art.flat(p, [[skull[0] + 2, skull[1] - 0.8], [skull[0] + 10, skull[1] - 1.4], J(8.4, 0.8), J(2, 1.4)], 0x3a0c10));
    art.part((p) => { for (let i = 0; i < 4; i++) art.dot(p, J(4 + i * 1.6, 2), BONE.tones[4], 1, 1.4); });
    fore(-1.5, stride + Math.PI, m);
    art.part((p) => art.tube(p, [[chest[0] + 1, chest[1] + 1, 6], [lerp(chest[0], skull[0], 0.6), lerp(chest[1], skull[1], 0.6) + 1, 4.8], [...skull, 4]], m));
    const S = frame(skull, -up * 0.2);
    art.part((p) => art.tube(p, [[...S(0, 0.6), 4.2], [...S(4.4, 0.2), 2.9], [...S(8, -0.4), 1.9], [...S(10.6, -0.6), 1.5]], m));
    art.part((p) => { for (let i = 0; i < 4; i++) art.dot(p, S(4.8 + i * 1.7, -2), BONE.tones[4], 1, i === 2 ? 2 : 1.4); art.dot(p, S(11, 0.6), VOID, 1, 1); });
    for (const [x, k] of [[-0.6, back], [-2.6, m]] as const) art.part((p) => art.panel(p, [S(x - 1.4, 3), S(x + 2, 3.6), S(x - 3.4, 9.4)], k));
    art.part((p) => { art.line(p, S(1.6, 2.4), S(5, 1.6), m.tones[0]); art.dot(p, S(2.6, 1.6), look.glow, 1.8, 1); });
    this.tip = [art.X(S(8, -1)[0]), art.Y(S(8, -1)[1])];
  }
}

interface Foot { x: number; y: number; pitch: number }
