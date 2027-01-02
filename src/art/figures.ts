// Personagens esculpidos quadro a quadro sobre um esqueleto, em vista de três quartos, virados para a direita.
// Os trajes moram em `looks.ts` (dados), `heads.ts`, `arms.ts` e `wear.ts`; aqui ficam a pose e o corpo.
import { Pix, bayer, type Color } from './pix';
import { Sculptor, as, darker, mat, type Bone, type Mat, type Pt } from './body';
import { ASH, BONE, BROWN, DEMON, GOLD, IRON, MOSS, SKIN, VOID, type Look } from './looks';
import { IDLE, bow, shield, weapon } from './arms';
import { castKeys, feralKeys, strikeKeys, twoHanded, type Death, type Gesture } from './moves';
import { drawHead } from './heads';
import { chain, clamp, ease, fire, frame, horn, joint, keys, lerp, reach, strand, type Frame, type Joints, type Kit } from './rig';
import { pauldron, wear } from './wear';

export { LOOKS, isRanged, lookFor, type Look } from './looks';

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
  /** Queda do corpo, de 0 (de pé) a 1 (no chão), e o jeito de cair. */
  fall?: number; death?: Death;
  /** Qual golpe da arma e qual gesto de conjuração. */
  move?: number; gesture?: Gesture;
  /** Dobra-se sobre a ferida em vez de recuar. */
  doubled?: boolean;
  /** Quanto do corpo ainda está debaixo da terra, em pixels. */
  sink?: number;
  /** Segunda fase dos chefes, de 0 a 1. */
  rage?: number;
}

export const REST: Pose = { time: 0, walk: 0, attack: -1, cast: -1, hit: 0, dissolve: 0 };

export class Figure {
  readonly pix: Pix;
  /** Ponto do chão, entre os pés. */
  readonly ox: number;
  readonly oy: number;
  /** Onde a arma ou mão brilha, em pixels do quadro. */
  tip: Pt = [0, 0];
  /** Altura do salto neste quadro: quem mostra a figura é que a ergue, e a sombra fica no chão. */
  hop = 0;
  /** Cor do filete de luz que o cenário lança na silhueta. */
  rim: Color = 0xffe0b0;
  private readonly art: Sculptor;
  /** Mola que persegue o tronco: a diferença é o atraso de capas, cabelos e correntes. */
  private readonly drag = { time: NaN, x: 0, v: 0, walk: 0 };

  /** `mirrored`: a figura será espelhada na tela, então a luz também precisa ser. */
  constructor(public look: Look, mirrored = false) {
    const s = look.scale, span = look.wings ? 6 : 0;
    this.pix = new Pix(Math.ceil((156 + span) * s), Math.ceil(112 * s));
    this.ox = Math.round((72 + span) * s);
    this.oy = this.pix.h - 5;
    this.art = new Sculptor(this.pix, this.ox, this.oy, s, mirrored ? 1 : -1);
  }

  get height() { return (this.look.kind === 'beast' ? 36 : 65) * this.look.scale; }

  draw(pose: Pose): HTMLCanvasElement {
    this.art.begin();
    if (this.look.kind === 'beast') this.beast(pose);
    else this.human(pose);
    this.art.finish(0x08060c, this.rim);
    if (pose.sink) this.bury(Math.round(pose.sink));
    if (pose.dissolve > 0) this.dissolve(pose.dissolve);
    return this.pix.flush();
  }

  /** Afunda a figura já desenhada, cortando-a na linha do chão. */
  private bury(rows: number) {
    const { data, w } = this.pix, ground = this.oy + 1;
    rows = Math.min(rows, ground);
    data.copyWithin(rows * w, 0, (ground - rows) * w);
    data.fill(0, 0, rows * w);
    data.fill(0, ground * w);
    this.tip = [this.tip[0], this.tip[1] + rows];
  }

  /** Atraso do que pende, dado onde o tronco está agora. */
  private trail(x: number, pose: Pose): Pick<Kit, 'lag' | 'walk'> {
    const d = this.drag, dt = pose.time - d.time;
    if (!(dt >= 0 && dt < 0.5)) { d.x = x; d.v = 0; d.walk = pose.walk; }
    else {
      for (let left = Math.min(dt, 0.12); left > 1e-6; left -= 0.02) {
        const h = Math.min(0.02, left);
        d.v += ((x - d.x) * 130 - d.v * 11) * h;
        d.x += d.v * h;
      }
      d.walk += (pose.walk - d.walk) * (1 - Math.exp(-dt * 7));
    }
    d.time = pose.time;
    return { lag: Math.max(-9, Math.min(9, x - d.x)), walk: d.walk };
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
    const { time: t, walk, attack: atk, cast, death = 'kneel' } = pose;
    const b = look.bulk, thick = 0.55 + b * 0.45, big = look.scale > 1.5;
    const stride = t * 7.2;
    const still = 1 - walk;
    // Os grandes respiram fundo e devagar
    const breath = Math.sin(t * (big ? 1.5 : 2.1)) * still * (big ? 1.5 : 1), shift = Math.sin(t * 0.9) * still;
    const striking = atk >= 0, busy = striking || cast >= 0;
    // Os grandes ainda cambaleiam antes de cair
    const down = clamp(pose.fall ?? 0), reel = big && death !== 'vigil' ? Math.sin(clamp(down / 0.42) * Math.PI) : 0;
    const fall = big && death !== 'vigil' ? ease((down - 0.34) / 0.66) : ease(down);
    const doubled = !!pose.doubled && !reel, hit = Math.max(pose.hit, reel * 0.9);
    const rest = look.stance ?? IDLE[look.weapon];

    let [hx, hy, wa, push, lean0, rise = 0] = striking ? keys(atk, strikeKeys(look.weapon, rest, pose.move)) : cast >= 0 ? keys(cast, castKeys(look.weapon, rest, pose.gesture)) : rest;
    const hop = Math.max(0, rise), squat = Math.min(0, rise);
    this.hop = hop * look.scale;
    if (!busy) {
      // Cada arma espera do seu jeito
      const w = look.weapon, s = Math.sin(t * 1.7);
      if (w === 'sword' || w === 'broken' || w === 'mace') { hx += s * 0.8; hy += Math.cos(t * 1.7) * 0.8; wa += s * 0.05; }
      else if (w === 'flame') { hx += Math.sin(t * 1.3) * 0.9; hy += Math.sin(t * 2.6) * 1.2; }
      else if (w === 'claws') { hx += Math.sin(t * 2.6) * 1.2; hy += Math.cos(t * 2.2) * 1.4; wa += Math.sin(t * 5) * 0.12; }
      else if (w === 'axe' || w === 'scythe' || w === 'needle') { hy += s * 0.9; wa += Math.sin(t * 1.4) * 0.04; }
      else if (w === 'gavel' || (w === 'greatsword' && wa > 1.6)) { wa += Math.sin(t * 2.1) * 0.03; hy += breath * 0.5; }
    }
    const effort = clamp(Math.abs(push) / 9);

    // Quadril, tronco e cabeça
    const lift = look.floats ? (5 + Math.sin(t * 2) * 1.8) * (1 - fall) : 0;
    const F = FALLS[death];
    const pelvis: Pt = [push - hit * (doubled ? 3.4 : 6) + shift * 0.7 + fall * F.x, lerp(30 + lift + squat - effort * 3.4 - hit * (doubled ? 5 : 2.4) - Math.abs(Math.cos(stride)) * 2 * walk + breath * 0.3, F.y, fall)];
    const lean = lean0 + walk * 0.16 + hit * (doubled ? 0.4 : -0.36) + fall * F.lean;
    const T = frame(pelvis, lean);
    const C = frame(T(0, 7.5), lean + look.hunch + breath * 0.014 + fall * F.curl);
    const twist = Math.sin(stride) * walk * 1.8 + (striking ? push * 0.18 : 0);
    const near: Pt = C(-5 * b + twist, 10.2 + breath * 0.5), far: Pt = C(5.2 * b - twist * 0.6, 10.9 + breath * 0.5);
    const neck = C(0.6, 13.5);
    const H = frame(C(1.6 + look.hunch * 5, 19.4 - look.hunch * 5 + breath * 0.2), lean * lerp(0.45, F.neck, fall) + look.hunch * 0.35 + hit * (doubled ? 0.34 : -0.5) + fall * F.bow + Math.sin(t * 0.7) * 0.03 * still);
    const { lag, walk: gust } = this.trail(C(0, 6)[0], pose);
    const k: Kit = { art, pix: this.pix, look, t, walk: gust, lag, rage: clamp(pose.rage ?? 0) };

    // A mão acompanha o tronco; no fim, cai junto com ele
    const drift = { x: pelvis[0] + lean * 12 + look.hunch * 12, y: pelvis[1] - 30 - look.hunch * 6 };
    const planted = !busy && Math.sin(wa) < -0.9;
    let goal: Pt = [hx + drift.x - push + (striking ? push * 0.4 : 0) + Math.sin(stride) * walk * 2.4 - hit * 4, (planted ? hy : hy + drift.y + breath * 0.5) - hit * 3];
    let loose: Pt | null = null, spin = 0;
    if (fall > 0) {
      const flat = Math.round(wa / (Math.PI * 2)) * Math.PI * 2;
      if (death === 'vigil') {
        // Hastes ficam de pé; lâminas são cravadas à frente
        const pole = Math.sin(rest[2]) > 0.9, long = look.weapon === 'greatsword';
        const end = pole ? 1.52 : -1.5, turns = Math.round((wa - end) / (Math.PI * 2)) * Math.PI * 2;
        goal = [lerp(goal[0], pelvis[0] + 15, fall), lerp(goal[1], pole ? 36 : long ? 38 : 30, fall)];
        wa = lerp(wa, end + turns, fall);
      } else {
        goal = [lerp(goal[0], pelvis[0] + F.hand[0], fall), lerp(goal[1], F.hand[1], fall)];
        if (death === 'kneel') wa = lerp(wa, flat - 0.35, fall);
        else { loose = [pelvis[0], pelvis[1]]; spin = lerp(wa, flat + (death === 'back' ? Math.PI * 2 : 0) - 0.04, fall); }
      }
    }
    // Quem se apoia na arma a ergue para andar
    if (planted) wa += walk * 2.2;
    const hand = reach(near, goal, 20.5 * (0.9 + b * 0.1));
    // A arma escapa da mão, dá uma volta no ar e se deita no chão.
    if (loose) loose = [lerp(hand[0], death === 'back' ? 25 : 20, fall), Math.max(2.4, lerp(hand[1], 2.4, fall) + Math.sin(fall * Math.PI) * 15)];
    const farHand = this.farHand(hand, wa, far, C, pose);
    const j: Joints = { C, T, H, near, far, hand, farHand, pelvis };

    if (k.rage) this.aura(k, pelvis);
    if (look.wings) this.wings(C, t, effort + k.rage * 0.5, k);
    wear(k, j, 'far');
    if (look.cape) this.cape(k, C, pelvis, striking, b);
    wear(k, j, 'back');

    // Pernas: passada com apoio e balanço, joelhos sempre para a frente
    const step = (phase: number, base: number, lead: number, end: Foot): Foot => {
      const c = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
      const grounded = c < 0.55;
      const u = grounded ? c / 0.55 : (c - 0.55) / 0.45;
      const x = grounded ? lerp(13, -12, u) : lerp(-12, 13, ease(u));
      const y = grounded ? 0 : Math.sin(u * Math.PI) * 7;
      const pitch = grounded ? (u > 0.68 ? -(u - 0.68) * 2.4 : Math.max(0, 0.18 - u) * 2.2) : lerp(-0.8, 0.4, u);
      const at = lerp(base + lead * effort * Math.sign(push || 1), x, walk) + pelvis[0] * (1 - walk) * 0.35;
      // No ar, os pés se recolhem
      return { x: lerp(at, pelvis[0] + end.x, fall), y: lerp(y * walk + hop * 0.34, end.y, fall), pitch: lerp(pitch * walk - hop * 0.05, end.pitch, fall) };
    };
    const farFoot = step(stride + Math.PI, 7.5 + hit * 2, 9, F.far), nearFoot = step(stride, -7 - hit * 6, -5, F.near);
    const farHip = T(2.6 * b, 0.5), nearHip = T(-2.6 * b, 0);

    let bent: Pt | null = null;
    if (!look.floats) bent = this.leg(farHip, farFoot, thick, true);
    if (!look.shield || look.robe) this.arm(k, far, farHand, thick, true, C);
    if (!look.floats) this.leg(nearHip, nearFoot, thick, false);

    if (look.robe) this.robe(T, pelvis, [nearFoot, farFoot], bent, k, b);
    this.torso(T, C, b, pose, k);
    wear(k, j, 'body');
    // Gema da armadura, na fivela
    if (look.gem !== undefined) art.part((p) => { art.blob(p, ...T(1.8, 1.3), 2.8, look.trim); art.dot(p, T(1, 2.2), look.gem!, 2.2, 2.2); art.dot(p, T(1, 2.2), 0xffffff); });
    if (look.shield) {
      this.arm(k, far, farHand, thick, true, C);
      shield(k, farHand);
    }
    // Pescoço
    art.part((p) => art.tube(p, [[...neck, 2.4 * thick], [...H(-0.6, -3.4), 2.3 * thick]], darker(look.armor === 'plate' ? look.body : look.skin)));

    let tip: Pt;
    if (look.weapon === 'bow') { tip = bow(k, farHand, hand, pose.attack, pose.cast); this.hand(farHand, 0.92, true); }
    else tip = loose ? weapon(k, loose, spin) : weapon(k, hand, wa);
    this.tip = [art.X(tip[0]), art.Y(tip[1])];
    // Um brilho corre pelo fio de vez em quando
    if (look.blade.metal && GLEAM.has(look.weapon)) {
      const u = (t * 0.27) % 1 / 0.12;
      if (u < 1) { const q: Pt = [lerp(hand[0], tip[0], 0.25 + u), lerp(hand[1], tip[1], 0.25 + u)]; art.dot(this.pix, q, 0xffffff, 1.4, 1.4); if (u > 0.3 && u < 0.8) { art.dot(this.pix, [q[0] - 2, q[1]], look.blade.tones[4], 5 / look.scale, 0.6); art.dot(this.pix, [q[0], q[1] + 2], look.blade.tones[4], 0.6, 5 / look.scale); } }
    }
    if (twoHanded(look.weapon) && !loose) this.hand(farHand, thick, true);
    this.arm(k, near, hand, thick, false, C);
    if (look.spikes) for (const [x, y, l] of [[-1, 2.6, 7], [-3.4, 1, 6], [1.6, 3, 5]]) {
      const o = C(0, 0), d = C(x * 0.5, 1), base: Pt = [near[0] - 0.8 + x * 0.7, near[1] + y];
      art.part((p) => art.tube(p, [[...base, 1.5], [base[0] + (d[0] - o[0]) * l, base[1] + (d[1] - o[1]) * l, 0.3]], look.trim));
    }
    // Golas e a cabeça por último: nada passa na frente do rosto
    wear(k, j, 'mid');
    drawHead(k, H, b);
    wear(k, j, 'top');
    if (look.relic) this.relic(C, t);
  }

  /** Segunda fase: labaredas e fagulhas sobem em volta do corpo. */
  private aura(k: Kit, pelvis: Pt) {
    const { art, look, t, rage } = k;
    for (let i = 0; i < 8; i++) fire(k, pelvis[0] - 21 + i * 5.6, 0.6, (7 + ((i * 7) % 5) * 2.2 + Math.sin(t * 5 + i * 2) * 1.6) * rage, look.glow, 6);
    for (let i = 0; i < 12; i++) { const u = (t * 0.6 + i * 0.29) % 1; art.dot(this.pix, [pelvis[0] - 24 + ((i * 17) % 50) + Math.sin(t * 3 + i) * 2, 4 + u * 66], u < 0.5 ? 0xfff0c0 : look.glow, 1, 1 + rage * 0.6); }
  }

  /** Fragmentos da relíquia que flutuam atrás do ombro. */
  private relic(C: Frame, t: number) {
    const { art } = this;
    const { color, shards } = this.look.relic!;
    const m = mat(color);
    for (let i = 0; i < shards; i++) {
      const a = t * 0.9 + (i / shards) * Math.PI * 2;
      const [x, y] = C(-18 + Math.cos(a) * (shards > 1 ? 4.5 : 0), 17 + Math.sin(a) * (shards > 1 ? 3.5 : 0) + Math.sin(t * 2) * 1.2);
      const k = i ? 0.65 : 1;
      art.part((p) => {
        art.flat(p, [[x, y + 4.6 * k], [x + 2.4 * k, y], [x, y - 4.6 * k], [x - 2.4 * k, y]], m.tones[2]);
        art.flat(p, [[x, y + 4.6 * k], [x, y], [x - 2.4 * k, y]], m.tones[4]);
        art.dot(p, [x, y], 0xffffff);
      });
    }
  }

  /** Mão de trás: no cabo da arma, no escudo, no arco ou livre. */
  private farHand(hand: Pt, angle: number, shoulder: Pt, C: Frame, pose: Pose): Pt {
    const { look } = this, w = look.weapon;
    const max = 20 * (0.9 + look.bulk * 0.1);
    if (twoHanded(w)) {
      const down = Math.sin(angle) < -0.6, along = w === 'greatsword' ? (down ? -4 : -5) : down ? -7 : 9;
      return reach(shoulder, [hand[0] + Math.cos(angle) * along, hand[1] + Math.sin(angle) * along], max);
    }
    if (w === 'bow') {
      const aim = pose.attack >= 0 ? keys(pose.attack, [[0, 0], [0.16, 1], [0.7, 1], [1, 0]])[0] : pose.cast >= 0 ? keys(pose.cast, [[0, 0], [0.2, 1], [0.75, 1], [1, 0]])[0] : 0;
      const low = C(13, -4), high = C(23, 11);
      return reach(shoulder, [lerp(low[0], high[0], aim), lerp(low[1], high[1], aim)], max);
    }
    if (look.shield) {
      // O escudo sobe na conjuração e abre no golpe
      const up = pose.cast >= 0 ? Math.sin(pose.cast * Math.PI) * 6 : pose.hit * 4, open = pose.attack >= 0 ? Math.sin(clamp(pose.attack / 0.6) * Math.PI) * 3 : 0;
      return reach(shoulder, C(13 + up * 0.4 - open, 0.5 + up + open), max);
    }
    const swing = Math.sin(pose.time * 7.2 + Math.PI) * pose.walk * 6 + Math.sin(pose.time * 1.6) * (1 - pose.walk) * 0.7, flail = pose.hit * 7;
    if (pose.cast >= 0) { const [x, y] = keys(pose.cast, [[0, 9, -4], [0.32, 12, 15], [0.66, 18, 10], [1, 9, -4]]); return reach(shoulder, C(x, y), max); }
    if (w === 'claws' && pose.attack >= 0) { const [x, y] = keys(pose.attack, [[0, 12, -5], [0.32, 3, 18], [0.5, 21, 1], [1, 12, -5]]); return reach(shoulder, C(x, y), max); }
    if (w === 'flame') return reach(shoulder, C(14 + swing * 0.4, 1 + flail), max);
    if (look.props?.includes('book')) return reach(shoulder, C(13, 0.5 + flail * 0.5), max);
    return reach(shoulder, C((w === 'claws' ? 13 : 9) + swing, (w === 'claws' ? -5 : -6) + flail), max);
  }

  /** Devolve o joelho, para o manto cobri-lo. */
  private leg(hip: Pt, foot: Foot, k: number, behind: boolean): Pt {
    const { look, art } = this;
    // A perna de trás recua para a sombra: é o que dá profundidade ao par
    const shade = (m: Mat) => (behind ? darker(m, 0.42) : m);
    const ankle: Pt = [foot.x, foot.y + 3.6 + Math.max(0, -foot.pitch) * 4];
    const at = reach(hip, ankle, 28.6);
    const knee = joint(hip, at, 14.6, 14.2, -1);
    const plate = look.armor === 'plate', flesh = look.armor === 'flesh';
    const thigh = shade(flesh ? look.cloth : plate ? as(darker(look.body, 0.3), 'mail') : look.trim === GOLD || look.robe ? look.body : darker(look.body, 0.3));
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
    const F = frame(at, -foot.pitch);
    if (monstrous(look)) {
      // Garras no lugar dos dedos e um esporão no calcanhar
      art.part((p) => { for (const x of [3.4, 5.2, 7]) art.tube(p, [[...F(x, -1.7), 1.1], [...F(x + 2.6, -3.2), 0.3]], shade(BONE)); });
      art.part((p) => art.tube(p, [[...F(-1.6, 0.4), 1], [...F(-4.6, 1.6), 0.3]], shade(BONE)));
    } else if (plate) {
      // Escarpe em lâminas
      art.part((p) => { for (const x of [1.4, 3.6]) art.line(p, F(x, 0), F(x + 0.6, -3), boot.tones[0]); });
    } else art.line(art.main, F(-2.4, -3.4), F(5 + k, -3.4), boot.tones[0]);
    if (plate) {
      art.part((p) => { art.blob(p, knee[0] + 0.7, knee[1], 2.9 * k, shade(look.body)); art.dot(p, [knee[0] + 0.4, knee[1] + 0.6], shade(look.trim).tones[3]); });
      // Asa da joelheira, quina da canela e punho da greva
      art.part((p) => art.panel(p, [[knee[0] - 1.4, knee[1] + 2 * k], [knee[0] - 5 * k, knee[1] + 0.8], [knee[0] - 1.4, knee[1] - 1.8 * k]], shade(look.trim)));
      const q = mid(knee, at, 0.24), e = mid(knee, at, 0.86);
      art.line(art.main, [q[0] + 1.4 * k, q[1]], [e[0] + 0.9 * k, e[1]], shade(look.body).tones[4]);
      art.part((p) => art.line(p, [e[0] - 2.2 * k, e[1] + 0.4], [e[0] + 2.2 * k, e[1] + 0.2], shade(look.trim).tones[2]));
      const a = mid(hip, knee, 0.25), c = mid(hip, knee, 0.72);
      art.part((p) => art.tube(p, [[a[0] + 0.8, a[1], 3.5 * k], [c[0] + 0.7, c[1], 2.9 * k]], shade(look.body)));
    } else if (!flesh) {
      // Barra dobrada da bota
      const c = mid(knee, at, 0.16);
      art.part((p) => art.tube(p, [[c[0] - 1.8, c[1], 1.7 * k], [c[0] + 1.6, c[1] - 0.3, 1.6 * k]], shade(look.trim)));
      // Correias com fivela
      for (const u of [0.46, 0.7]) { const q = mid(knee, at, u); art.part((p) => { art.line(p, [q[0] - 2.8 * k, q[1] + 0.4], [q[0] + 1.9 * k, q[1] - 0.2], boot.tones[0]); art.dot(p, [q[0] + 0.4, q[1]], shade(GOLD).tones[3]); }); }
    } else {
      for (const u of [0.35, 0.55, 0.75]) { const c = mid(knee, at, u); art.part((p) => art.line(p, [c[0] - 2.6, c[1] + 0.5], [c[0] + 2.2, c[1] - 0.4], shade(look.trim).tones[2])); }
    }
    return knee;
  }

  private arm(kit: Kit, shoulder: Pt, hand: Pt, k: number, behind: boolean, C: Frame) {
    const { look, art } = this;
    const shade = (m: Mat) => (behind ? darker(m, 0.26) : m);
    const elbow = joint(shoulder, hand, 10.6, 10.4, 1);
    const mid = (a: Pt, c: Pt, u: number): Pt => [lerp(a[0], c[0], u), lerp(a[1], c[1], u)];
    const plate = look.armor === 'plate', cloth = look.armor === 'cloth', flesh = look.armor === 'flesh';
    const upper = shade(plate ? as(darker(look.body, 0.3), 'mail') : look.body);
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
      else {
        // Bíceps e tendão, ou ataduras no punho
        const u = mid(shoulder, elbow, 0.55), w = mid(elbow, hand, 0.8), v = mid(elbow, hand, 0.55);
        art.line(art.main, [u[0] - 1.6 * k, u[1] - 1.4], [u[0] + 0.8 * k, u[1] - 2.2], upper.tones[1]);
        if (!monstrous(look)) art.part((p) => art.tube(p, [[...v, 2.5 * k], [...w, 2.2 * k]], shade(as(WRAP, 'fur'))));
        else art.part((p) => art.tube(p, [[...elbow, 1.5], [elbow[0] - 4.4, elbow[1] - 1.6, 0.3]], shade(BONE)));
      }
      // Cotoveleira
      if (plate) art.part((p) => { art.blob(p, elbow[0], elbow[1], 2.7 * k, shade(look.body)); art.dot(p, [elbow[0] - 0.3, elbow[1] + 0.3], shade(look.trim).tones[3], 1.2, 1.2); });
    }
    this.hand(hand, k, behind);

    // Ombreira
    const out: Pt = [shoulder[0] + (behind ? 0.8 : -0.8), shoulder[1] + 0.9];
    if (look.shoulder) pauldron(kit, look.shoulder, out, C, behind);
    else if (plate) {
      for (let i = 2; i >= 0; i--) art.part((p) => art.tube(p, [[out[0] + (behind ? 0.4 : -0.4) * i, out[1] - i * 2, (4.1 - i * 0.35) * k], [out[0] + 1.2, out[1] - i * 2 - 0.2, (3.9 - i * 0.35) * k]], shade(look.body)));
      if (!behind) art.part((p) => art.dot(p, [out[0] - 0.4, out[1] + 1.4], look.trim.tones[4]));
    } else if (cloth) art.part((p) => art.tube(p, [[out[0] + 1.4, out[1] + 0.6, 2.8 * k], [out[0], out[1] - 0.6, 3.3 * k], [out[0] - (behind ? -0.4 : 0.6), out[1] - 3.4, 3.1 * k]], shade(look.cloth)));
    else if (flesh) { if (look.trim.metal && !behind) art.part((p) => { art.tube(p, [[out[0] + 1.4, out[1] + 0.4, 3.3 * k], [out[0] - 0.4, out[1] - 1.4, 3.8 * k]], look.trim); art.line(p, [out[0] - 3, out[1] - 3], [out[0] + 3, out[1] - 2.2], look.trim.tones[4]); }); }
    else art.part((p) => { art.tube(p, [[out[0] + 1.4, out[1] + 0.3, 3 * k], [out[0], out[1] - 1.8, 3.6 * k]], shade(look.trim)); art.line(p, [out[0] - 3, out[1] - 3.6], [out[0] + 3, out[1] - 3], shade(look.trim).tones[0]); });
  }

  private hand(at: Pt, k: number, behind: boolean) {
    const { look, art } = this;
    const m = look.armor === 'plate' ? look.body : look.armor === 'leather' ? darker(BROWN, 0.1) : look.skin, tone = behind ? darker(m, 0.2) : m;
    art.part((p) => {
      art.tube(p, [[at[0] - 0.6, at[1] + 0.2, 2.2 * k], [at[0] + 0.8, at[1] - 0.2, 2 * k]], tone);
      // Nós dos dedos
      art.dot(p, [at[0] + 0.6, at[1] + 0.8], tone.tones[4], 1.6, 1); art.dot(p, [at[0] + 1.4, at[1] - 0.8], tone.tones[0], 1, 1);
    });
  }

  private torso(T: Frame, C: Frame, b: number, pose: Pose, k: Kit) {
    const { look, art } = this;
    const { body, cloth, trim, armor } = look;
    const w = b;
    // Abdômen e quadril
    art.part((p) => art.panel(p, [T(-4.9 * w, -2), T(-4.3 * w, 4), C(-4 * w, 1), C(4 * w, 1), T(4.2 * w, 4), T(4.8 * w, -2)], armor === 'plate' ? as(darker(body, 0.35), 'mail') : armor === 'flesh' ? body : darker(body, 0.12)));
    if (armor === 'flesh') for (const y of [0.4, 3.2]) art.part((p) => art.line(p, T(-1.4, y + 2), T(3.2, y + 2), body.tones[1]));
    if (armor === 'flesh') art.line(art.main, T(1.4, 1.4), C(1, 1), body.tones[1]);

    // Caixa torácica: ombros largos, cintura estreita
    const chest: Pt[] = [C(-4.4 * w, 0), C(-6.4 * w, 5), C(-6.8 * w, 10), C(-3.6 * w, 13), C(3 * w, 13.2), C(6 * w, 10.4), C(6 * w, 5), C(4.2 * w, 0)];
    art.part((p) => art.panel(p, chest, body, armor === 'cloth' ? (x, y) => Math.sin(x * 0.9 - y * 0.25) * 0.7 : undefined));

    if (armor === 'plate') {
      // Quilha do peitoral, frisos e lâminas do abdômen
      art.part((p) => { art.line(p, C(1.6, 12), C(2, 1.4), body.tones[4]); art.line(p, C(2.6, 12), C(3, 1.4), body.tones[1]); });
      art.part((p) => { art.line(p, C(-5 * w, 12.2), C(1.4, 10.4), trim.tones[3]); art.line(p, C(1.4, 10.4), C(5 * w, 12), trim.tones[2]); });
      // Gravura e rebites
      art.part((p) => {
        for (const [x, y] of [[-5 * w, 9.4], [-4.6 * w, 6.6], [-3.8 * w, 3.8], [4.8 * w, 8.6]]) art.dot(p, C(x, y), body.tones[4]);
        art.line(p, C(-3.6 * w, 9), C(-1, 7.4), body.tones[1]); art.line(p, C(-1, 7.4), C(-3.2 * w, 5.4), body.tones[1]);
      });
      for (const y of [4.6, 2.2]) art.part((p) => art.tube(p, [[...T(-3.8 * w, y), 1.3], [...T(3.6 * w, y), 1.3]], body));
    } else if (armor === 'flesh') {
      // Peitorais e correias cruzadas
      art.part((p) => art.tube(p, [[...C(-3.6 * w, 7.8), 3 * w], [...C(-0.6, 7.2), 2.6 * w]], body));
      art.part((p) => art.tube(p, [[...C(2.6, 7.4), 2.4 * w], [...C(4.2 * w, 8), 2.2 * w]], body));
      if (!look.props?.length || look.body === SKIN) art.part((p) => { art.line(p, C(-5 * w, 12), C(4.6 * w, 1), cloth.tones[1], 1.8); });
      // Cicatriz costurada
      art.part((p) => { const a = C(-4.6 * w, 5.4), e = C(-1, 3); art.line(p, a, e, body.tones[0]); for (const u of [0.2, 0.5, 0.8]) art.dot(p, [lerp(a[0], e[0], u), lerp(a[1], e[1], u) + 0.6], body.tones[4], 1, 1); });
    } else if (armor === 'leather') {
      art.part((p) => { art.line(p, C(-5 * w, 11), C(4 * w, 0.6), trim.tones[2], 1.7); art.dot(p, C(-0.4, 5.8), GOLD.tones[4]); });
      for (let i = 0; i < 4; i++) art.part((p) => art.line(p, C(1.6, 11 - i * 2.6), C(3.6, 10.4 - i * 2.6), body.tones[0]));
    } else {
      // Estola que desce do pescoço
      art.part((p) => art.panel(p, [C(-1.6, 13), C(1, 9), C(3.8, 13), C(4.6, 5), T(4.2, 4), T(0.6, 3.6), C(-0.4, 5)], cloth));
      art.part((p) => { art.line(p, C(-1.2, 12.6), C(1.2, 8.8), trim.tones[3]); art.line(p, C(1.2, 8.8), C(3.8, 12.6), trim.tones[2]); });
    }

    // Saiote: tecido na frente, placas nas laterais
    const sway = Math.sin(pose.time * 2.3) * 0.7 - pose.walk * 3 - (pose.attack >= 0 ? 2 : 0) - k.lag * 0.6;
    if (!look.robe) {
      const long = armor === 'flesh' ? 15 : 13;
      art.part((p) => art.panel(p, [T(-5.2 * w, 0.6), T(5 * w, 0.6), [T(5.4 * w, 0)[0] + sway * 0.4, T(0, -long * 0.62)[1]], [T(2.4, 0)[0] + sway, T(0, -long)[1]], [T(-0.6, 0)[0] + sway, T(0, -long + 3)[1]], [T(-3.4 * w, 0)[0] + sway, T(0, -long + 0.6)[1]], [T(-6.2 * w, 0)[0] + sway * 0.7, T(0, -long * 0.7)[1]]], cloth, (x) => Math.sin(x * 1.5 - sway)));
      if (armor === 'plate') for (const side of [-1, 1]) for (let i = 1; i >= 0; i--) {
        const x = side * 4.1 * w, y = -1.6 - i * 3.2;
        art.part((p) => art.panel(p, [T(x - 3 * w, y + 2.6), T(x + 3 * w, y + 2.6), T(x + 3.2 * w + side * 0.6, y - 1.2), T(x + side * 0.8, y - 2.6), T(x - 3.2 * w + side * 0.6, y - 1.2)], body));
      }
    }
    art.part((p) => { art.tube(p, [[...T(-4.8 * w, 1.3), 1.5], [...T(4.7 * w, 1.3), 1.5]], darker(trim.metal && armor !== 'plate' ? trim : BROWN, 0.1)); });
    art.part((p) => { art.blob(p, ...T(1.8, 1.3), 1.9, GOLD); art.dot(p, T(1.8, 1.4), GOLD.tones[0]); });
    if (armor === 'leather') {
      // Bolsa no quadril e ponta solta do cinto
      art.part((p) => { art.tube(p, [[...T(-3.4 * w, -1.6), 2.1], [...T(-3.2 * w, -3), 2.2]], darker(BROWN, 0.05)); art.line(p, T(-5.2 * w, -1), T(-1.4 * w, -1.2), BROWN.tones[4]); art.dot(p, T(-3.2 * w, -2), GOLD.tones[4]); });
      art.part((p) => art.line(p, T(3, 0.4), [T(3.2, 0)[0] + sway * 0.5, T(0, -5.4)[1]], darker(BROWN, 0.1).tones[3], 1.2));
    }
  }

  private robe(T: Frame, pelvis: Pt, feet: Foot[], bent: Pt | null, k: Kit, b: number) {
    const { look, art } = this;
    const { t, walk, lag } = k;
    const left = Math.min(feet[0].x, feet[1].x) - 4.5, right = Math.max(feet[0].x, feet[1].x) + 4.5;
    const sway = Math.sin(t * 2.2) * 0.8 - walk * 2.5 - lag * 0.7;
    const floats = look.floats;
    const l = floats ? pelvis[0] - 10 * b - 3 : left + sway, r = floats ? pelvis[0] + 7 * b - 3 : right + sway * 0.4;
    const points: Pt[] = [T(-4.6 * b, 2.5), T(4.6 * b, 2.5), [Math.max(T(6.6 * b, -6)[0], pelvis[0] + 7 * b + walk * 4), pelvis[1] - 7], bent ? [Math.max(r - 0.6, bent[0] + 4.4), bent[1] - 1] : [r - 1, pelvis[1] * 0.45]];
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
    art.part((p) => { art.line(p, [cx - 2.2, hem + 1.6], [cx + 3.2, hem + 2.4], look.trim.tones[3]); art.line(p, T(-0.6, 0), [cx - 2, hem + 1.6], look.cloth.tones[3]); });
    // Bainha
    if (!floats && look.trim.metal) art.part((p) => { for (let i = 1; i < teeth; i++) { const q = points[4 + i], e = points[5 + i]; art.line(p, [q[0], q[1] + 2.4], [e[0], e[1] + 2.4], look.trim.tones[i < 4 ? 2 : 3]); } });
  }

  /** Capa: ondula mais longe dos ombros, atrasa em relação ao corpo e se desfaz na barra. */
  private cape(k: Kit, C: Frame, pelvis: Pt, striking: boolean, b: number) {
    const { look, art } = this;
    const { t, walk, lag, rage } = k;
    const len = 46 * look.cape;
    const wind = 7 + walk * 14 + (striking ? 6 : 0) + rage * 7;
    const n = 9;
    const l: Pt[] = [], r: Pt[] = [];
    const a = C(-7 * b, 11.5), c = C(5 * b, 11.5);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const wave = Math.sin(t * (2.6 + walk * 5 + rage * 3) - u * 4.2) * u * (1.2 + walk * 3 + rage * 2);
      const back = -u * wind * (0.45 + u * 0.75) - lag * u * u * 1.5;
      const drop = len * u * (1 - walk * 0.18 * u);
      l.push([a[0] + back - (u * 4 + Math.sin(u * Math.PI * 0.8) * 2.2) * b + wave, a[1] - drop + Math.sin(t * 3 - u * 3) * u * walk * 2]);
      r.push([lerp(c[0], pelvis[0] + 4 * b, Math.min(1, u * 1.6)) + back * 0.75 + wave * 0.7, c[1] - drop - u]);
    }
    const hem: Pt[] = [];
    for (let i = 1; i < 10; i++) {
      const u = i / 10, tear = 3.4 + ((i * 5) % 3) + rage * (6 + ((i * 7) % 4) * 3);
      hem.push([lerp(l[n][0], r[n][0], u), lerp(l[n][1], r[n][1], u) + (i % 2 ? tear : -1.2) + Math.sin(t * 4 + i) * 0.6]);
    }
    // A barra se arrasta no chão em vez de atravessá-lo.
    const rest = (q: Pt): Pt => [q[0], Math.max(q[1], -0.5)];
    const fold = (x: number, y: number) => Math.sin((x + (y - 40) * 0.12) * 0.8 + Math.sin(t * 2) * 0.4);
    const shape = [...l, ...hem, ...r.slice().reverse()].map(rest), m = darker(look.cloth, 0.12);
    art.part((p) => art.panel(p, shape, m, fold));
    // Forro à sombra junto ao corpo, faixa bordada e rasgos
    const across = (u: number, v: number): Pt => { const i = Math.min(n - 1, Math.floor(v * n)), f = v * n - i, q: Pt = [lerp(l[i][0], l[i + 1][0], f), lerp(l[i][1], l[i + 1][1], f)], e: Pt = [lerp(r[i][0], r[i + 1][0], f), lerp(r[i][1], r[i + 1][1], f)]; return rest([lerp(q[0], e[0], u), lerp(q[1], e[1], u)]); };
    if (look.trim.metal && look.cape > 0.55) {
      art.part((p) => { for (let i = 0; i < 6; i++) { art.line(p, across(i / 6, 0.86), across((i + 1) / 6, 0.86), look.trim.tones[2]); art.dot(p, across((i + 0.5) / 6, 0.8), look.trim.tones[i % 2 ? 3 : 1]); } });
      if (look.scale > 1.5) for (const v of [0.34, 0.5, 0.66]) art.part((p) => { const q = across(0.3, v); art.line(p, [q[0], q[1] + 2.4], [q[0], q[1] - 2.4], look.trim.tones[2]); art.line(p, [q[0] - 1.8, q[1]], [q[0] + 1.8, q[1]], look.trim.tones[2]); art.dot(p, q, look.trim.tones[4]); });
    } else for (const [u, v] of [[0.3, 0.62], [0.55, 0.8], [0.2, 0.86]]) { const q = across(u, v); art.part((p) => { art.dot(p, q, m.tones[0], 1.2, 2.6); }); }
    // Debrum na borda de fora e brasa na barra rasgada
    if (look.trim.metal) art.part((p) => { for (let i = 1; i < n; i++) art.line(p, rest([l[i][0] + 0.8, l[i][1]]), rest([l[i + 1][0] + 0.8, l[i + 1][1]]), look.trim.tones[i < 6 ? 1 : 2]); });
    if (rage) for (const i of [1, 4, 7]) { const [x, y] = rest(hem[i]); fire(k, x, y, 10 * rage, look.glow, 5); }
    else if (look.head === 'pyre' || look.head === 'ember') for (let i = 0; i < 8; i++) { const q = rest(hem[i]), e = rest(hem[i + 1]); art.line(this.pix, q, e, (i + Math.floor(t * 6)) % 3 ? look.glow : 0xffe090); }
  }

  private wings(C: Frame, t: number, effort: number, kit: Kit) {
    const { art, look } = this;
    const holy = look.head === 'halo', feathers = holy || look.head === 'corvid', { rage } = kit;
    const skin = feathers ? look.body : look.skin === DEMON ? darker(DEMON, 0.2) : darker(look.cloth, 0.2);
    // Par de baixo, recolhido
    if (feathers) for (let i = 7; i >= 0; i--) {
      const u = i / 7, start = C(-4 - u * 9, 5 + u * 4), a = -2 - u * 0.75 - effort * 0.1 + Math.sin(t * 1.6 + 1) * 0.04, len = 20 + u * 10;
      art.part((p) => art.tube(p, [[...start, 2], [start[0] + Math.cos(a) * len * 0.7, start[1] + Math.sin(a) * len * 0.7, 2.2], [start[0] + Math.cos(a) * len, start[1] + Math.sin(a) * len, 0.5]], darker(look.cloth, 0.05)));
    }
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
      // Asas do abismo: nervuras em brasa
      if (!feathers && (look.scale > 1.5 || rage)) for (const e of tips.slice(0, 4)) art.line(this.pix, [lerp(elbow[0], e[0], 0.25), lerp(elbow[1], e[1], 0.25)], [lerp(elbow[0], e[0], back ? 0.6 : 0.9), lerp(elbow[1], e[1], back ? 0.6 : 0.9)], look.glow, 1 + rage * 0.5);
      if (!back && rage && !feathers) for (const e of tips.slice(0, 3)) fire(kit, e[0], e[1], 11 * rage, look.glow, 4);
      // Olhos que se abrem entre as penas, cada um no seu tempo
      if (holy && !back) for (const [i, [u, d]] of ([[0.2, 7], [0.42, 12], [0.6, 6], [0.78, 13], [0.95, 7]] as const).entries()) {
        const at: Pt = u < 0.5 ? [lerp(root[0], elbow[0], u * 2), lerp(root[1], elbow[1], u * 2) - d] : [lerp(elbow[0], tips[0][0] + 10, u * 2 - 1), lerp(elbow[1], tips[0][1], u * 2 - 1) - d];
        const open = Math.max(rage, clamp(Math.sin(t * 0.7 + i * 1.7) * 3 + 1.4)) * 1.7;
        art.part((p) => {
          if (open < 0.3) { art.line(p, [at[0] - 2.4, at[1]], [at[0] + 2.4, at[1]], look.body.tones[0]); return; }
          art.panel(p, [[at[0] - 3, at[1]], [at[0], at[1] + open + 0.6], [at[0] + 3, at[1]], [at[0], at[1] - open - 0.3]], EYE);
          art.dot(p, [at[0] - 0.2, at[1] + open * 0.7], rage ? 0xe04438 : look.glow, 1.6, open * 1.3); art.dot(p, [at[0] + 0.2, at[1] + open * 0.4], VOID, 0.8, open * 0.8);
        });
      }
      if (!feathers) art.part((p) => art.tube(p, [[...elbow, 1.2], [elbow[0] + 1, elbow[1] + 5, 0.4]], BONE));
    }
  }

  // ---------- Feras ----------

  private beast(pose: Pose) {
    this.hop = 0;
    const { look, art } = this;
    const { time: t, walk, attack: atk } = pose;
    const kit: Kit = { art, pix: this.pix, look, t, ...this.trail(0, pose), rage: clamp(pose.rage ?? 0) };
    const has = (p: 'collar' | 'sacs' | 'mane' | 'horns') => look.props?.includes(p), fall = ease(pose.fall ?? 0);
    const m = look.body, back = darker(m, 0.42);
    const stride = t * 10;
    const [pounce, thrust, rear] = atk >= 0 ? keys(atk, feralKeys(pose.move)) : pose.cast >= 0 ? keys(pose.cast, [[0, 0, 0, 0], [0.4, -0.7, -5, 0], [1, 0, 0, 0]]) : [0, 0, 0];
    const up = Math.max(0, pounce), low = Math.max(0, -pounce);
    const breath = Math.sin(t * 3) * 0.5 * (1 - walk);
    const push = thrust - pose.hit * 5;
    const bound = Math.sin(stride) * walk;
    const rump: Pt = [-15 + push, lerp(22 + up * 3 + bound * 1.6 - low * 1 - rear * 4, 6.5, ease(fall * 1.5))];
    const chest: Pt = [9 + push, lerp(23 + up * 10 + rear * 15 - bound * 1.6 - low * 5 + breath - pose.hit * 2, 7, fall)];
    const spine: Pt = [(rump[0] + chest[0]) / 2, (rump[1] + chest[1]) / 2 + 2.4 + bound];

    const hind = (x: number, phase: number, c: Mat) => {
      const swing = Math.cos(phase) * walk;
      const paw: Pt = [rump[0] + x - 3 + swing * 9 - up * 9 - fall * 7, 1.4 + Math.max(0, Math.sin(phase)) * 5 * walk + up * 1.5];
      const hip: Pt = [rump[0] + x * 0.5 + 1, rump[1] - 1];
      const hock: Pt = [paw[0] - 3.6 - up * 2, paw[1] + 8.6];
      const knee = joint(hip, hock, 9.6, 9.2, -1);
      art.part((p) => art.tube(p, [[...hip, 5.2], [lerp(hip[0], knee[0], 0.5), lerp(hip[1], knee[1], 0.5), 4.7], [...knee, 2.8]], c));
      art.part((p) => { art.tube(p, [[...knee, 2.5], [...hock, 1.6], [...paw, 1.4]], c); art.tube(p, [[...paw, 1.6], [paw[0] + 3.6, paw[1] - 0.2, 1.3]], c); });
      art.part((p) => { for (const k of [2.6, 4.2]) art.dot(p, [paw[0] + k, paw[1] - 0.4], BONE.tones[3]); });
    };
    const fore = (x: number, phase: number, c: Mat) => {
      const swing = Math.cos(phase) * walk;
      const paw: Pt = [chest[0] + x + swing * 9 + up * 12 + rear * (x < 0 ? 13 : 7) + fall * 9, 1.4 + Math.max(0, Math.sin(phase)) * 5 * walk + up * 11 + rear * (x < 0 ? 27 : 18)];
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
    if (has('mane')) {
      // Rachaduras em brasa e crina de fogo
      for (const [x, y] of [[0.2, 1], [0.5, -1], [0.85, 0]]) { const a: Pt = [lerp(rump[0], chest[0], x) - 2, lerp(rump[1], chest[1], x) + y + 3]; art.line(this.pix, a, [a[0] + 2.6, a[1] - 3], look.glow); art.line(this.pix, [a[0] + 2.6, a[1] - 3], [a[0] + 1, a[1] - 6], look.glow); }
      for (let i = 0; i < 8; i++) { const u = i / 7; fire(kit, lerp(rump[0] + 2, chest[0] + 7, u), lerp(rump[1] + 4, chest[1] + 6, u) + Math.sin(u * 3) * 1.4, 8 + u * 7, look.glow, 5); }
      fire(kit, rump[0] - 21, rump[1] - 5, 9, look.glow, 5);
    }
    if (has('sacs')) {
      // Bolsas de pus e limo pendente
      for (const [x, y, r] of [[-0.05, 5, 3.4], [0.22, 6.4, 4.4], [0.5, 6, 3.6], [0.76, 7.4, 4]]) { const q: Pt = [lerp(rump[0], chest[0], x), lerp(rump[1], chest[1], x) + y], swell = r + Math.sin(t * 2.2 + x * 9) * 0.35; art.part((p) => { art.blob(p, q[0], q[1], swell, look.cloth); art.dot(p, [q[0] - 1, q[1] + 1], look.glow, 1.8, 1.8); art.dot(p, [q[0] + 1.2, q[1] - 0.6], look.glow); }); }
      for (const [x, l] of [[0.1, 9], [0.4, 12], [0.7, 8], [0.95, 13]]) strand(kit, [lerp(rump[0], chest[0], x), lerp(rump[1], chest[1], x) - 3], l, 1, MOSS, x * 9);
    }
    // Tufos de pelo no peito e na garupa
    if (!has('sacs')) for (const [i, [x, y]] of ([[-6, -4], [-2, -6], [2, -6.6], [5.6, -5]] as const).entries()) art.part((p) => art.tube(p, [[chest[0] + x, chest[1] + y + 2, 1.7], [chest[0] + x - 2 - kit.lag * 0.4 - walk * 1.6, chest[1] + y - 3.4 - (i % 2), 0.4]], m));
    // Crista de espinhos
    if (!has('sacs') && !has('mane')) for (let i = 0; i < 8; i++) {
      const u = i / 7;
      const x = u < 0.5 ? lerp(rump[0], spine[0], u * 2) : lerp(spine[0], chest[0] + 3, u * 2 - 1), y = u < 0.5 ? lerp(rump[1], spine[1], u * 2) : lerp(spine[1], chest[1] + 2, u * 2 - 1);
      art.part((p) => art.panel(p, [[x - 1.8, y + 4.4], [x + 1.8, y + 4.6], [x - 2.8, y + 9 + Math.sin(u * Math.PI) * 4]], look.cloth));
    }
    hind(-1, stride, m);

    // Pescoço, crânio alongado e mandíbula
    const skull: Pt = [chest[0] + 12 + up * 3, chest[1] + lerp(6.5, -1.6, fall) + breath + up * 2 - low * 3 + rear * 2];
    const open = 0.18 + up * 0.75 + (pose.cast >= 0 ? 0.5 : 0) + Math.max(0, Math.sin(t * 3)) * 0.05;
    const J = frame([skull[0] + 1, skull[1] - 1.8], open);
    art.part((p) => art.tube(p, [[...J(0, 0), 2], [...J(6, -0.6), 1.3], [...J(9.6, -0.2), 0.8]], back));
    art.part((p) => art.flat(p, [[skull[0] + 2, skull[1] - 0.8], [skull[0] + 10, skull[1] - 1.4], J(8.4, 0.8), J(2, 1.4)], 0x3a0c10));
    art.part((p) => { for (let i = 0; i < 4; i++) art.dot(p, J(4 + i * 1.6, 2), BONE.tones[4], 1, 1.4); });
    fore(-1.5, stride + Math.PI, m);
    art.part((p) => art.tube(p, [[chest[0] + 1, chest[1] + 1, 6], [lerp(chest[0], skull[0], 0.6), lerp(chest[1], skull[1], 0.6) + 1, 4.8], [...skull, 4]], m));
    if (has('collar')) {
      // Coleira de espinhos com o elo arrebentado
      const n: Pt = [lerp(chest[0], skull[0], 0.55), lerp(chest[1], skull[1], 0.55) + 1];
      art.part((p) => art.tube(p, [[n[0] - 2.4, n[1] + 4.4, 1.6], [n[0] + 0.4, n[1] + 0.4, 1.7], [n[0] + 2.4, n[1] - 4, 1.6]], IRON));
      for (const [x, y] of [[-2.6, 5], [0.2, 1], [2.6, -3.4]]) art.part((p) => art.tube(p, [[n[0] + x, n[1] + y, 0.9], [n[0] + x - 1.4, n[1] + y + 3.2, 0.3]], IRON));
      const end: Pt = [n[0] - 1 - kit.walk * 9 + Math.sin(t * 3) * 1, Math.max(2, n[1] - 17 + kit.walk * 5)];
      chain(kit, [n[0] + 2.4, n[1] - 5], end, 1);
    }
    const S = frame(skull, -up * 0.2);
    if (has('horns')) horn(kit, S, [1.6, 3], [9, 21], -4, 1.5, darker(BONE, 0.3), 3);
    art.part((p) => art.tube(p, [[...S(0, 0.6), 4.2], [...S(4.4, 0.2), 2.9], [...S(8, -0.4), 1.9], [...S(10.6, -0.6), 1.5]], m));
    art.part((p) => { for (let i = 0; i < 4; i++) art.dot(p, S(4.8 + i * 1.7, -2), BONE.tones[4], 1, i === 2 ? 2 : 1.4); art.dot(p, S(11, 0.6), VOID, 1, 1); });
    if (!has('sacs')) for (const [x, k] of [[-0.6, back], [-2.6, m]] as const) art.part((p) => art.panel(p, [S(x - 1.4, 3), S(x + 2, 3.6), S(x - 3.4, 9.4)], k));
    art.part((p) => { art.line(p, S(1.6, 2.4), S(5, 1.6), m.tones[0]); art.dot(p, S(2.6, 1.6), look.glow, 1.8, 1); });
    if (has('horns')) {
      // Galhada e crânio à mostra
      art.part((p) => art.panel(p, [S(0, 3.4), S(5, 2.8), S(11.4, 0.6), S(11, -1.6), S(5, -1.4), S(1, -0.4)], BONE));
      art.part((p) => { art.dot(p, S(3, 1.2), VOID, 2, 1.8); art.dot(p, S(3.2, 1.2), look.glow, 1, 1); art.dot(p, S(10, -0.2), VOID, 1.4, 1); });
      horn(kit, S, [-1.6, 3], [-7, 24], 5, 1.8, BONE, 4);
      for (const [x, l] of [[0.4, 8], [0.8, 11]]) strand(kit, [lerp(rump[0], chest[0], x), lerp(rump[1], chest[1], x) - 3], l, 1, MOSS, x * 9);
    }
    if (has('sacs')) {
      // Boca de lampreia
      art.part((p) => { art.tube(p, [[...S(5.6, -0.4), 4.2], [...S(9, -1), 5.4 + up]], m); });
      art.part((p) => art.blob(p, ...S(10.4, -1.2), 4.4 + up, mat(0x9a4a58)));
      art.part((p) => art.blob(p, ...S(10.8, -1.4), 2.4 + up, mat(0x1c0a14)));
      art.part((p) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + t * 0.4; art.dot(p, S(10.8 + Math.cos(a) * (3.4 + up), -0.6 + Math.sin(a) * (3.4 + up)), BONE.tones[4], 1, 1.3); } });
    }
    this.tip = [art.X(S(8, -1)[0]), art.Y(S(8, -1)[1])];
  }
}

/** Pele de demônio ou de cinza: garras no lugar de botas e ataduras. */
const monstrous = (look: Look) => look.armor === 'flesh' && (look.body === DEMON || look.body === ASH);
const GLEAM = new Set(['sword', 'greatsword', 'broken', 'cleaver']);
const WRAP = mat(0x9a8c78), EYE = mat(0xe8dccc);

/** Onde o corpo termina em cada queda: quadril, tronco, cabeça, mão e pés. */
interface Fall { x: number; y: number; lean: number; curl: number; neck: number; bow: number; hand: Pt; far: Foot; near: Foot }
const FALLS: Record<Death, Fall> = {
  kneel: { x: 2, y: 15.5, lean: 0.42, curl: 0.12, neck: 0.45, bow: 0.5, hand: [13, 17], far: { x: -11, y: 0.6, pitch: -1.1 }, near: { x: -16, y: 0.6, pitch: -1.1 } },
  back: { x: -10, y: 8, lean: -1.42, curl: 0.06, neck: 0.9, bow: 0, hand: [-24, 5], far: { x: 21, y: 0.6, pitch: 0.2 }, near: { x: 14, y: 0.6, pitch: 0 } },
  crumple: { x: 3, y: 9.5, lean: 0.95, curl: 0.42, neck: 0.7, bow: 0.5, hand: [24, 3], far: { x: -12, y: 0.6, pitch: -1.1 }, near: { x: -19, y: 0.6, pitch: -1.2 } },
  vigil: { x: 0, y: 18.5, lean: 0.12, curl: 0.14, neck: 0.45, bow: 0.62, hand: [15, 30], far: { x: 10, y: 0, pitch: 0 }, near: { x: -14, y: 0.6, pitch: -1.1 } },
};

interface Foot { x: number; y: number; pitch: number }
