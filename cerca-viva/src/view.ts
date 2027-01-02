// Palco: desenha a estrada ou o acampamento a partir do estado, sem nunca alterá-lo.
import { FOES, RES_NAME, type FoeDef, type Res, type Sky } from './data';
import { FENCE_X, RUN, VIEW, type Battle, type Ev, type Unit } from './battle';
import { WALK, BACK, away, formation, type State } from './engine';
import { fenceMax, PLACES } from './data';
import type { Person } from './gen';
import { play } from './audio';
import { Post } from './post';
import { FRAMES, SIZE, STRIDE, foeSprite, frameOf, personSprite, type Anim, type Sprite } from './art/figures';
import * as Art from './art/scene';

export type Mode = 'estrada' | 'acampamento';
const H = Art.H, FEET = 199, laneY = (l: number) => FEET + l * 8;
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; g: number; s: number; floor: number }
interface Word { x: number; y: number; s: string; c: string; t: number; big: boolean }
interface Shot { x1: number; y1: number; x2: number; y2: number; t: number; c: string }
/** Corpo no chão. `x` é no mundo: na estrada inclui a distância andada. */
interface Body { x: number; lane: number; dy: number; sp: Sprite; pose: number; flip: boolean; at: number; human: boolean; k: number }
interface Prop { kind: 'achado' | 'gente' | 'vizinhos'; x: number; seed: number }
/** Quanto tempo um corpo fica no chão, em segundos, e quanto disso ele leva sumindo. */
export const REST = 60, MELT = 5;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const RES_COLOR: Record<Res, string> = { comida: '#f2b04a', sucata: '#c3cfd0', municao: '#f5d35c', remedio: '#ff8f84', pecas: '#8fd3d6', molotov: '#ff9a4a' };

export class Stage {
  mode: Mode = 'estrada';
  private g: CanvasRenderingContext2D; private low = document.createElement('canvas'); private act = document.createElement('canvas');
  private lg: CanvasRenderingContext2D; private ag: CanvasRenderingContext2D;
  private light = document.createElement('canvas'); private gg: CanvasRenderingContext2D; private post: Post | null = null;
  private bodies: Record<Mode, Body[]> = { estrada: [], acampamento: [] }; private trip: State['trip'] = null; private props: Prop[] = []; private dist = 0; private sil = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private baking: { key: string; kind: Sky; steps: (() => void)[] } | null = null; private bolt = 0;
  /** Segundos de câmera lenta que o golpe grande ainda pede ao relógio do jogo. */
  hold = 0;
  private W = 420; private scale = 2; private time = 0; private cam = 0;
  private bits: Bit[] = []; private words: Word[] = []; private shots: Shot[] = []; private flash = new Map<number, number>(); private glows: { x: number; y: number; r: number; t: number; max: number }[] = [];
  private shake = 0; private fade = 1; private layers: { key: string; kind: Sky; mid: HTMLCanvasElement | null; sky: HTMLCanvasElement; far: HTMLCanvasElement; town: HTMLCanvasElement | null; road: HTMLCanvasElement; front: HTMLCanvasElement | null } | null = null;
  private yard: { key: string; base: string; back: HTMLCanvasElement; mid: HTMLCanvasElement; fence: HTMLCanvasElement } | null = null;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private el: HTMLCanvasElement, private lens: HTMLCanvasElement) {
    this.g = el.getContext('2d')!; this.lg = this.low.getContext('2d')!; this.ag = this.act.getContext('2d')!; this.gg = this.light.getContext('2d')!;
    const p = new Post(lens); this.post = p.ok ? p : null;
    new ResizeObserver(() => this.fit()).observe(el);
    this.fit();
  }
  private fit() {
    const w = this.el.clientWidth || 840, h = this.el.clientHeight || 472;
    this.W = Math.max(260, Math.min(Art.CAMP_W, Math.round((H * w) / h)));
    this.scale = Math.max(2, Math.min(4, Math.round((h * devicePixelRatio) / H)));
    this.el.width = this.W * this.scale; this.el.height = H * this.scale;
    this.lens.width = Math.min(2200, Math.round(w * devicePixelRatio)); this.lens.height = Math.round((this.lens.width * h) / w);
    for (const c of [this.low, this.act, this.light]) { c.width = this.W; c.height = H; }
  }
  setMode(m: Mode) { if (m !== this.mode) { this.mode = m; this.clear(); this.fade = 1; } }
  private clear() { this.bits = []; this.words = []; this.shots = []; this.glows = []; this.flash.clear(); this.hold = 0; }

  // ---------- Acontecimentos ----------

  private battle(s: State): Battle | null { return (this.mode === 'estrada' ? s.trip?.battle : s.raid.battle) ?? null; }
  private word(x: number, y: number, s: string, c: string, big = false) { this.words.push({ x, y, s, c, t: 0, big }); if (this.words.length > 30) this.words.shift(); }
  private spray(x: number, y: number, n: number, colors: string[], power: number, g = 190, floor = y + 30) {
    for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.5, life: 0, max: 0.4 + Math.random() * 0.6, c: colors[i % colors.length], g, s: Math.random() < 0.3 ? 2 : 1, floor }); }
  }
  events(s: State, list: Ev[]) {
    const camp = this.mode === 'acampamento';
    for (const e of list) {
      // O corpo fica registrado mesmo se o jogador estiver olhando o outro lugar.
      if (e.t === 'die' && e.unit.foe) this.lay(s, e.unit, e.camp);
      if ('camp' in e && e.camp !== camp) continue;
      if (e.t === 'hit') {
        const b = this.battle(s); if (!b) continue;
        const to = b.units.find((u) => u.id === e.to), from = b.units.find((u) => u.id === e.from); if (!to) continue;
        const k = to.foe ? this.sprite(to).look.k : 1, y = laneY(to.lane) - 30 * k;
        this.flash.set(to.id, 0.09);
        if (e.shot && from) {
          const d = from.side ? -1 : 1, fy = laneY(from.lane) - 31, tip = from.x + d * (e.shot === 'pistola' ? 21 : 29);
          this.shots.push({ x1: tip, y1: fy, x2: to.x, y2: y, t: 0, c: e.shot === 'besta' ? '#e8dcc0' : '#ffe9a0' });
          if (e.shot !== 'besta') { this.glows.push({ x: tip, y: fy, r: 46, t: 0, max: 0.1 }); this.spray(from.x + d * 8, fy, 1, ['#e0b94a'], 46, 260, laneY(from.lane)); }
          play(e.shot);
        } else if (from) play('soco');
        this.spray(to.x, y, e.crit ? 10 : 5, to.foe && !(FOES[to.foe] as FoeDef).human ? ['#7a1f1f', '#4f6b2a', '#a03028'] : ['#a82a24', '#7a1a1a'], e.crit ? 85 : 55, 210, laneY(to.lane) + 2);
        this.word(to.x + (Math.random() - 0.5) * 14, y - 20 * k, String(Math.max(1, Math.round(e.dmg))), to.side ? (e.crit ? '#ffd84a' : '#fff6e0') : '#ff8a7a', e.crit);
        if (e.crit && !this.calm) this.shake = Math.max(this.shake, 2);
      } else if (e.t === 'die') { play('queda'); this.spray(e.unit.x, laneY(e.unit.lane) - 20, 14, ['#7a1f1f', '#4f6b2a', '#2a2a2a'], 70, 220, laneY(e.unit.lane) + 2); if (e.unit.foe && 'boss' in FOES[e.unit.foe]) { this.shake = this.calm ? 0 : 7; this.hold = 0.14; } }
      else if (e.t === 'boom') { play('fogo'); this.shake = this.calm ? 0 : 5; this.glows.push({ x: e.x, y: FEET, r: 110, t: 0, max: 0.6 }); this.spray(e.x, FEET, 60, e.fire ? ['#ffe27a', '#ff9a3a', '#e0482a', '#5a3a34'] : ['#9ab04a', '#7a1f1f', '#c9c07a'], 130, e.fire ? 60 : 240, FEET + 24); }
      else if (e.t === 'cry') play('grito');
      else if (e.t === 'med') { const u = this.battle(s)?.units.find((x) => x.id === e.id); if (u) { this.word(u.x, laneY(u.lane) - 56, 'Curativo', '#a8e0b0'); this.spray(u.x, laneY(u.lane) - 30, 8, ['#a8e0b0', '#ffffff'], 40, -20); } }
      else if (e.t === 'fence' && camp) { play('cerca'); this.spray(FENCE_X + 6, FEET - 4, 4, ['#c8a878', '#6a4a32'], 50, 220, FEET + 20); if (!this.calm) this.shake = Math.max(this.shake, 1); }
      else if (e.t === 'tower' && camp) { const u = s.raid.battle?.units.find((x) => x.id === e.to); if (u) { this.shots.push({ x1: 323, y1: Art.GROUND - 66 - Math.min(18, s.builds.torre * 3), x2: u.x, y2: laneY(u.lane) - 26, t: 0, c: '#ffe9a0' }); play('rifle'); } }
      else if (e.t === 'got' && !camp) { const n = this.words.filter((w) => w.t < 0.5).length; this.word(206, 176 - n * 13, `+${e.n} ${RES_NAME[e.res as Res].toLowerCase()}`, RES_COLOR[e.res as Res], true); play('achou'); }
    }
  }

  // ---------- Quadro ----------

  private sprite(u: Unit): Sprite { return u.foe ? foeSprite(u.foe, u.seed) : personSprite(u.seed, this.jobs.get(u.who) ?? 'seguranca', u.weapon); }
  private jobs = new Map<number, Person['job']>();
  private put(sp: Sprite, anim: Anim, frame: number, x: number, y: number, flip: boolean, white = false, alpha = 1) {
    const z = SIZE(sp.look.k, anim === 'corpse'), g = this.ag, flat = anim === 'corpse' || anim === 'dead', f = Math.max(0, Math.min(FRAMES[anim] - 1, frame)), img = frameOf(sp, anim, f, white, flip);
    x = Math.round(x); y = Math.round(y);
    if (!flat && this.cast) { // Sombra comprida, para o lado contrário do sol
      const m = this.shadowOf(img); g.globalAlpha = alpha * this.cast; g.setTransform(flip ? -1 : 1, 0, 0.55, -0.3, x, y); g.drawImage(m, -z.x, -z.y); g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.globalAlpha = alpha * 0.34; g.fillStyle = '#05070c';
    const sw = flat ? 24 * sp.look.k : 12 * sp.look.k, side = flip ? 1 : -1; g.beginPath(); g.ellipse(x + (anim === 'corpse' ? side * 13 * sp.look.k : anim === 'dead' ? side * frame * 3 : 0), y + 1, anim === 'dead' ? 12 + frame * 3 : sw, flat ? 4 : 3, 0, 0, 7); g.fill();
    g.globalAlpha = alpha;
    if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(img, -z.x, y - z.y); g.restore(); } else g.drawImage(img, x - z.x, y - z.y);
    g.globalAlpha = 1;
  }
  private cast = 0;
  private shadowOf(img: HTMLCanvasElement) {
    let m = this.sil.get(img);
    if (!m) { m = document.createElement('canvas'); m.width = img.width; m.height = img.height; const c = m.getContext('2d')!; c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#05070c'; c.fillRect(0, 0, m.width, m.height); this.sil.set(img, m); }
    return m;
  }
  private lay(s: State, u: Unit, camp: boolean) {
    const list = this.bodies[camp ? 'acampamento' : 'estrada'], sp = this.sprite(u);
    if (!camp && s.trip && s.trip !== this.trip) this.enter(s);
    list.push({ x: u.x + ((u.id * 11) % 25) - 12 + (camp ? 0 : s.trip?.dist ?? this.dist), lane: u.lane, dy: (u.id * 5) % 11 - 4, sp, pose: (u.id * 7 + u.seed) % FRAMES.corpse, flip: true, at: this.time, human: !!(FOES[u.foe!] as FoeDef).human, k: sp.look.k });
    if (list.length > 70) list.shift();
  }
  private enter(s: State) { this.trip = s.trip; this.bodies.estrada = []; this.props = []; }
  /** Corpos ficam um minuto no chão, com a poça crescendo, e só então somem. */
  private corpses() {
    const mode = this.mode, off = this.cam + (mode === 'estrada' ? this.dist : 0), A = this.ag;
    for (const m of ['estrada', 'acampamento'] as const) if (this.bodies[m].length && this.time - this.bodies[m][0].at > REST) this.bodies[m].shift();
    const seen = this.bodies[mode].filter((b) => b.x - off > -80 && b.x - off < this.W + 80).sort((p, q) => p.lane * 8 + p.dy - q.lane * 8 - q.dy);
    for (const pass of [0, 1]) for (const b of seen) {
      const age = this.time - b.at, a = Math.max(0, Math.min(1, (REST - age) / MELT)), x = Math.round(b.x - off + Math.min(1, age * 5) * 5), y = laneY(b.lane) + b.dy;
      if (pass) { const f = Math.floor(age / 0.075); f < 5 ? this.put(b.sp, 'dead', f, x, y, b.flip) : this.put(b.sp, 'corpse', b.pose, x, y, b.flip, false, a); continue; }
      const grow = Math.min(1, Math.max(0, age - 0.35) / 4) ** 0.5; if (!grow) continue;
      const cx = x + 17 * b.k, w = (17 + b.pose * 3) * b.k * grow;
      for (let j = -3; j <= 4; j++) { const r = Math.round(w * Math.sqrt(Math.max(0, 1 - (j * j) / 17)) * (0.8 + 0.2 * Math.sin(j * 2.3 + b.pose * 2))); A.globalAlpha = a * 0.8; A.fillStyle = b.human ? '#6a1013' : '#4a1216'; A.fillRect(Math.round(cx - r + j), y + 1 + j, r * 2, 1); if (j === -1 || j === 1) { A.globalAlpha = a * 0.5; A.fillStyle = b.human ? '#b03030' : '#87302e'; A.fillRect(Math.round(cx - r * 0.55), y + 1 + j, Math.round(r * 0.5), 1); } }
      A.globalAlpha = 1;
    }
  }
  /** Quadro do passo preso ao chão percorrido, para o pé não deslizar. */
  private pace(x: number, stride: number, id = 0) { return ((Math.floor((x / stride) * 8 + id * 3) % 8) + 8) % 8; }
  private units(b: Battle) {
    this.corpses();
    const d = this.mode === 'estrada' ? this.dist : 0;
    for (const u of b.units.filter((v) => v.hp > 0 || !v.foe).sort((p, q) => (p.act === 'dead' ? -9 : p.lane) - (q.act === 'dead' ? -9 : q.lane))) {
      const age = b.t - u.since, sp = this.sprite(u);
      const hot = (this.flash.get(u.id) ?? 0) > 0, x = u.x - this.cam + (hot ? (u.side ? 3 : -2) : 0), y = laneY(u.lane), flip = u.side === 1, slow = Math.floor(this.time * 3 + u.id) % 4;
      if (u.act === 'dead') { const f = Math.floor(age / 0.09); this.put(sp, f < 5 ? 'dead' : 'corpse', f < 5 ? f : 0, x, y, flip); continue; }
      if (u.act === 'hit' && age < 0.36) { this.put(sp, 'hit', Math.floor(age / 0.072), x, y, flip, hot); continue; }
      const fast = u.side === 0 || u.speed > 60 || (!!u.foe && !!(FOES[u.foe] as FoeDef).human && u.speed > 30), go = u.act === 'walk' || (b.run && u.side === 0);
      if (go) this.put(sp, fast ? 'run' : 'walk', this.pace(flip ? -u.x - d : u.x + d, (fast ? STRIDE.run : STRIDE.shamble) * sp.look.k, u.id), x, y, flip, hot);
      else this.put(sp, 'idle', slow, x, y, flip, hot);
    }
  }
  private tile(img: HTMLCanvasElement, x: number, g = this.lg) { const w = img.width; let o = -(((x % w) + w) % w); o = Math.round(o); for (; o < this.W; o += w) g.drawImage(img, o, 0); }

  private load(kind: Sky, seed: number, place: keyof typeof PLACES | null) {
    const key = `${kind}${seed}${place}`, old = this.layers;
    if (old?.key === key) { this.baking = null; return old; }
    if (this.baking?.key !== key) {
      const a = { key, kind } as NonNullable<Stage['layers']>, W = Art.CAMP_W;
      this.baking = { key, kind, steps: [
        () => { a.sky = Art.sky(W, kind, seed); }, () => { a.far = Art.far(512, kind, seed); }, () => { a.mid = place ? Art.mid(720, kind, seed) : null; },
        () => { a.town = place ? Art.town(960, place, PLACES[place].sign, kind, seed) : null; }, () => { a.road = Art.road(place ? 800 : W + 32, kind, seed, !!place); },
        () => { a.front = place ? Art.front(900, kind, seed) : null; }, () => { if (this.layers) this.fade = 1; this.layers = a; this.baking = null; },
      ] };
    }
    // Uma camada por quadro: trocar de trecho não trava a corrida.
    const swap = !old || old.key.endsWith('null') !== key.endsWith('null');
    do this.baking!.steps.shift()!(); while (swap && this.baking);
    return this.layers!;
  }
  static campSky(time: number): Sky { const u = (time % 600) / 600; return u < 0.42 ? 'limpo' : u < 0.52 ? 'poente' : u < 0.88 ? 'noite' : 'neblina'; }

  draw(s: State, dt: number) {
    this.time += dt; this.fade = Math.max(0, this.fade - dt * 2.2); this.shake = Math.max(0, this.shake - dt * 14);
    for (const p of s.people) this.jobs.set(p.id, p.job);
    const L = this.lg, A = this.ag, W = this.W;
    L.globalAlpha = 1; L.globalCompositeOperation = 'source-over'; L.imageSmoothingEnabled = false;
    A.clearRect(0, 0, W, H);
    if (s.trip && s.trip !== this.trip) this.enter(s);
    if (s.trip) this.dist = s.trip.dist;
    const t = s.trip, onRoad = this.mode === 'estrada' && t, want: Sky = onRoad ? t.stage.sky : Stage.campSky(s.time);
    const a = onRoad ? this.load(want, t.stage.seed, t.stage.place) : this.load(want, 9, null), kind = a.kind, mood = Art.MOODS[kind];
    this.cast = kind === 'limpo' ? 0.26 : kind === 'poente' ? 0.36 : kind === 'noite' ? 0.2 : 0;
    let overlay: HTMLCanvasElement | null = null, over = 0;
    if (onRoad) {
      // Em tela estreita a câmera anda para a horda caber no quadro.
      this.cam += ((t.battle ? Math.max(0, Math.min(70, VIEW + 12 - W)) : 0) - this.cam) * 0.08; if (this.fade >= 1) this.cam = Math.max(0, this.cam);
      const d = t.dist + Math.round(this.cam);
      L.drawImage(a.sky, 0, 0); this.tile(a.far, d * 0.06 + this.time); if (a.mid) this.tile(a.mid, d * 0.24); if (a.town) this.tile(a.town, d * 0.55); this.tile(a.road, d);
      this.road(s);
      overlay = a.front; over = d * 1.5;
    } else this.camp(s, kind, a);
    // As pessoas recebem a mesma luz do cenário.
    if (mood.tint) { A.globalCompositeOperation = 'source-atop'; A.globalAlpha = mood.tint * 0.34; A.fillStyle = hex(mood.shade); A.fillRect(0, 0, W, H); A.globalAlpha = 1; A.globalCompositeOperation = 'source-over'; }
    L.drawImage(this.act, 0, 0);
    if (!onRoad && this.yard) L.drawImage(this.yard.fence, -this.cam, 0);
    this.particles(dt, L);
    if (overlay) this.tile(overlay, over);
    this.weather(kind, L);
    this.lights(s, kind, this.gg, dt, !!onRoad);

    const g = this.g, k = this.scale;
    if (this.shake > 0.5) L.drawImage(this.low, Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
    g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.clearRect(0, 0, W * k, H * k);
    if (this.post?.ok) {
      const sun = mood.sun;
      this.post.render(this.low, this.light, {
        fog: kind === 'neblina' ? 0.95 : kind === 'chuva' ? 0.34 : kind === 'noite' ? 0.26 : kind === 'poente' ? 0.16 : 0, fogColor: kind === 'neblina' ? 0xd3dac0 : mood.haze,
        wet: kind === 'chuva' ? 1 : kind === 'noite' ? 0.42 : 0, night: kind === 'noite' ? 1 : kind === 'chuva' ? 0.45 : 0, rays: kind === 'limpo' ? 0.36 : kind === 'poente' ? 0.9 : 0,
        sun: sun ? [sun[0] * Art.CAMP_W, sun[1]] : [0, 0], sunColor: mood.light, scroll: (onRoad ? t.dist : 0) + this.cam, time: this.calm ? 0 : this.time, grade: kind === 'noite' || kind === 'chuva' ? 0.7 : 1,
      });
    } else { L.globalCompositeOperation = 'lighter'; L.drawImage(this.light, 0, 0); L.globalCompositeOperation = 'source-over'; g.drawImage(this.low, 0, 0, W * k, H * k); }
    this.hud(s, dt, k);
    if (this.fade > 0) { g.globalAlpha = Math.min(1, this.fade); g.fillStyle = '#0c1712'; g.fillRect(0, 0, W * k, H * k); g.globalAlpha = 1; }
  }

  private road(s: State) {
    const t = s.trip!, c = Math.round(this.cam);
    this.things(t.dist + c);
    if (t.battle) { this.units(t.battle); return; }
    this.corpses();
    const team = formation(t.members.map((id) => s.people.find((p) => p.id === id)!).filter((p) => p.hp > 0 || t.wiped)), back = t.phase === 'back', node = t.stage.nodes[t.node];
    const ahead = t.phase === 'walk' ? (WALK - t.t) * RUN : 0, x = 212 + ahead - c, y = laneY(1);
    if (t.phase === 'stop' && node && node.kind !== 'horda' && this.props[this.props.length - 1]?.x !== t.dist + 212) { this.props.push({ kind: node.kind, x: t.dist + 212, seed: t.stage.seed }); if (this.props.length > 8) this.props.shift(); }
    if (!back && node && node.kind !== 'horda' && x < this.W + 30) {
      if (node.kind === 'achado') this.crate(x, y, t.phase === 'stop');
      else if (node.kind === 'gente') { this.flame(x - 18, y + 6, 0.7); if (t.phase === 'stop') { const g = s.gate[s.gate.length - 1]; if (g) this.put(personSprite(g.person.seed, g.person.job, null), t.t < 0.9 ? 'walk' : 'idle', Math.floor(this.time * (t.t < 0.9 ? 9 : 3)) % (t.t < 0.9 ? 8 : 4), x + 14 + Math.max(0, 0.9 - t.t) * 70, y, true); } }
      else this.outpost(x, y, t.stage.seed);
    }
    const stop = t.phase === 'stop';
    team.forEach((p, i) => { const px = (back ? 110 + i * 30 - Math.max(0, t.t - BACK + 1.1) * 190 : 122 - i * 27) - c; this.put(personSprite(p.seed, p.job, p.weapon?.type ?? null), stop ? 'idle' : t.wiped ? 'walk' : 'run', stop ? Math.floor(this.time * 3 + i) % 4 : this.pace(back ? -t.dist : t.dist, t.wiped ? STRIDE.walk : STRIDE.run, i), px, laneY(i % 4), back); });
    if (!stop && !this.calm && Math.random() < 0.4) this.spray(20 + c + Math.random() * 110, FEET + 20, 1, ['#a8a08a'], 12, -6);
  }
  /** O que o grupo já visitou continua no lugar quando ele segue viagem. */
  private things(off: number) {
    const here = this.trip?.phase === 'stop' ? this.trip.dist + 212 : NaN;
    for (const p of this.props) { const x = p.x - off; if (p.x === here || x < -90 || x > this.W + 30) continue; p.kind === 'achado' ? this.crate(x, laneY(1), false) : p.kind === 'gente' ? this.flame(x - 18, laneY(1) + 6, 0.7) : this.outpost(x, laneY(1), p.seed); }
  }
  /** Posto de outro grupo: bandeira, caixotes e um vigia. */
  private outpost(x: number, y: number, seed: number) {
    const A = this.ag; A.fillStyle = '#5f452e'; A.fillRect(x, y - 62, 3, 62); A.fillStyle = '#e8e0c4'; const w = Math.sin(this.time * 4) * 2; A.beginPath(); A.moveTo(x + 3, y - 61); A.lineTo(x + 27, y - 56 + w); A.lineTo(x + 3, y - 45); A.fill(); for (let i = 0; i < 3; i++) { A.fillStyle = ['#8a5030', '#4f747a', '#7a5a3c'][i]; A.fillRect(x + 8 + i * 13, y - 17, 11, 17); A.fillStyle = '#00000040'; A.fillRect(x + 8 + i * 13, y - 12, 11, 2); } this.put(personSprite(seed % 9973, 'mecanica', 'rifle'), 'idle', Math.floor(this.time * 3) % 4, x + 52, y - 2, true);
  }
  private crate(x: number, y: number, open: boolean) {
    const A = this.ag; x = Math.round(x); y = Math.round(y);
    for (const [dx, dy, w, h, c, c2] of [[0, 0, 24, 15, '#8a6238', '#c89a5e'], [20, 3, 17, 12, '#4f6b4a', '#7f9a6a'], [5, -14, 15, 12, '#a8433a', '#d8735e']] as const) { A.fillStyle = '#120f16'; A.fillRect(x + dx - 1, y + dy - h - 1, w + 2, h + 2); A.fillStyle = c; A.fillRect(x + dx, y + dy - h, w, h); A.fillStyle = c2; A.fillRect(x + dx, y + dy - h, w, 2); A.fillStyle = '#00000050'; A.fillRect(x + dx + w / 2 - 1, y + dy - h + 2, 2, h - 2); }
    if (open) { A.fillStyle = '#ffe9a0'; for (let i = 0; i < 4; i++) { const p = (this.time * 1.6 + i / 4) % 1; A.fillRect(x + 4 + i * 8, y - 20 - p * 22, 1, 3 - p * 2); } }
  }
  private flame(x: number, y: number, k = 1) {
    const A = this.ag; A.fillStyle = '#3a2a22'; A.fillRect(x - 8 * k, y - 2, 16 * k, 3); A.fillStyle = '#6a4a32'; A.fillRect(x - 6 * k, y - 4, 12 * k, 2);
    ([['#d8482a', 7, 15], ['#ff9a3a', 5, 11], ['#ffe27a', 2.5, 6]] as const).forEach(([c, w, h], i) => { A.fillStyle = c; for (let dx = -w * k; dx <= w * k; dx++) { const tall = h * k * (1 - Math.abs(dx) / (w * k + 1)) * (0.8 + Math.sin(this.time * (9 + i * 3) + dx * 0.9) * 0.28); A.fillRect(Math.round(x + dx), Math.round(y - 3 - tall), 1, Math.ceil(tall)); } });
    if (!this.calm && Math.random() < 0.12) this.bits.push({ x: x + this.cam, y: y - 14, vx: (Math.random() - 0.5) * 10, vy: -18, life: 0, max: 1.4, c: '#ffb050', g: -14, s: 1, floor: 999 });
  }

  private camp(s: State, kind: Sky, a: NonNullable<Stage['layers']>) {
    const L = this.lg, b = s.raid.battle, room = Art.CAMP_W - this.W;
    const want = room <= 0 ? room / 2 : b ? Math.min(room, Math.max(0, FENCE_X - this.W * 0.42)) : s.gate.length ? Math.min(room, 120) : Math.max(0, Math.min(room, 350 - this.W));
    this.cam += (want - this.cam) * 0.05; if (this.fade > 0.9) this.cam = want;
    const c = Math.round(this.cam), cracked = Math.round((s.fence / fenceMax(s.builds.cerca)) * 4) / 4, art = { builds: s.builds, fence: cracked, kind }, key = JSON.stringify(art), base = JSON.stringify({ ...art, fence: 0 });
    if (this.yard?.key !== key) { const f = Art.campFront(art); this.yard = { key, base, back: this.yard?.base === base ? this.yard.back : Art.camp(art), mid: f.back, fence: f.fence }; }
    L.drawImage(a.sky, 0, 0); this.tile(a.far, c * 0.3); this.tile(a.road, c); L.drawImage(this.yard.back, -c, 0); L.drawImage(this.yard.mid, -c, 0);
    const busy = new Set(b?.units.map((u) => u.who)), count: Record<string, number> = {}, tm = this.time;
    this.flame(196 - c, laneY(2));
    const list: { y: number; go: () => void }[] = [];
    for (const p of s.people) {
      if (away(s, p) || busy.has(p.id)) continue;
      const i = (count[p.hurt ? 'hurt' : p.task] = (count[p.hurt ? 'hurt' : p.task] ?? -1) + 1), armed = personSprite(p.seed, p.job, p.weapon?.type ?? null), bare = personSprite(p.seed, p.job, null), idle = Math.floor(tm * 3 + p.id) % 4;
      const add = (sp: Sprite, an: Anim, f: number, x: number, lane: number, flip: boolean) => list.push({ y: lane, go: () => this.put(sp, an, f, x - c, laneY(lane), flip) });
      if (p.hurt) add(bare, 'corpse', 0, 120 + i * 44, 0.3, false);
      else if (p.task === 'horta') add(bare, 'hit', Math.floor(tm * 3.2 + i) % 5, 34 + i * 27, 1.6 + (i % 2), i % 2 === 1);
      else if (p.task === 'guarda') add(armed, 'idle', idle, 316 - i * 23, (i * 2) % 4, false);
      else if (p.task === 'oficina') add(personSprite(p.seed, p.job, 'taco'), 'hit', Math.floor(tm * 4 + i) % 5, 252 - i * 20, 0.2 + i * 0.5, false);
      else if (p.task === 'enfermaria') add(bare, 'idle', idle, 152 + i * 18, 0.5, true);
      else if (p.task === 'busca') add(armed, 'idle', idle, [172, 220, 160, 234][i], [1, 1.4, 2.6, 2.8][i], i % 2 === 1);
      else { const u = (tm * 0.055 + i * 0.37) % 1, go = u < 0.5 ? u * 2 : 2 - u * 2; add(bare, 'walk', Math.floor(tm * 8 + i * 3) % 8, 120 + go * 170, 2.9, u >= 0.5); }
    }
    s.gate.forEach((g, i) => list.push({ y: 1.4, go: () => this.put(personSprite(g.person.seed, g.person.job, null), 'idle', Math.floor(tm * 3 + i) % 4, 368 + i * 27 - c, laneY(1.4), true) }));
    if (!(b && s.raid.foe !== null)) list.sort((x, y) => x.y - y.y);
    list.forEach((x) => x.go());
    if (b) this.units(b); else this.corpses();
  }

  private particles(dt: number, g: CanvasRenderingContext2D) {
    for (const [k, v] of this.flash) v - dt > 0 ? this.flash.set(k, v - dt) : this.flash.delete(k);
    this.bits = this.bits.filter((b) => (b.life += dt) < b.max);
    for (const b of this.bits) { b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.floor) { b.y = b.floor; b.vx = b.vy = 0; } g.globalAlpha = Math.min(1, (b.max - b.life) * 4); g.fillStyle = b.c; g.fillRect(Math.round(b.x - this.cam), Math.round(b.y), b.s, b.s); }
    g.globalAlpha = 1;
    this.shots = this.shots.filter((x) => (x.t += dt) < 0.09);
    for (const x of this.shots) { const k = x.t / 0.09, n = Math.hypot(x.x2 - x.x1, x.y2 - x.y1); g.fillStyle = x.c; for (let i = n * k * 0.7; i < n * Math.min(1, k * 0.7 + 0.35); i++) g.fillRect(Math.round(x.x1 + ((x.x2 - x.x1) * i) / n - this.cam), Math.round(x.y1 + ((x.y2 - x.y1) * i) / n), 1, 1); }
  }
  private weather(kind: Sky, g: CanvasRenderingContext2D) {
    const W = this.W, t = this.calm ? 0 : this.time;
    if (kind === 'chuva') {
      // Três planos de chuva inclinada e respingos no asfalto.
      g.fillStyle = '#c4dad8';
      for (let i = 0; i < 130; i++) { const z = i % 3, len = 5 + z * 4, y = (i * 53.7 + t * (300 + z * 110)) % (H + 20) - 10, x = (((i * 97.3 - y * 0.22 - this.cam) % (W + 20)) + W + 20) % (W + 20); g.globalAlpha = 0.1 + z * 0.1; for (let j = 0; j < len; j += 4) g.fillRect(Math.round(x - j * 0.22), Math.round(y + j), 1, 4); }
      for (let i = 0; i < 26; i++) { const p = (t * 2.4 + i * 0.37) % 1, n = Math.floor(t * 2.4 + i * 0.37), x = (i * 61 + n * 37) % W, y = 190 + ((i * 17 + n * 11) % 48); g.globalAlpha = 0.5 * (1 - p); g.fillRect(x - Math.round(p * 2), y - Math.round(p * 2), 1, 1); g.fillRect(x + Math.round(p * 2), y - Math.round(p * 2), 1, 1); }
    }
    if (kind === 'limpo' || kind === 'poente') { // Urubus em círculos e poeira no sol
      g.fillStyle = '#26303a'; g.globalAlpha = 0.8; for (let i = 0; i < 4; i++) { const a = t * 0.24 + i * 1.7, x = Math.round(W * 0.4 + Math.cos(a) * (40 + i * 13)), y = Math.round(42 + Math.sin(a) * 9 + i * 7), f = Math.sin(t * 2 + i) > 0.5 ? 1 : 0; g.fillRect(x - 3, y - 1 + f, 3, 1); g.fillRect(x, y, 2, 1); g.fillRect(x + 2, y - 1 + f, 3, 1); }
      g.fillStyle = '#fff0c0'; for (let i = 0; i < 18; i++) { g.globalAlpha = 0.25 + 0.3 * Math.sin(t + i); if (g.globalAlpha > 0) g.fillRect(Math.round((i * 71 + t * (4 + (i % 3) * 3)) % W), Math.round(100 + ((i * 37) % 110) + Math.sin(t * 0.7 + i) * 5), 1, 1); }
    }
    g.globalAlpha = 1;
  }
  private glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, c = '255,178,84') {
    const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(0.45, `rgba(${c},${a * 0.35})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  private lights(s: State, kind: Sky, g: CanvasRenderingContext2D, dt: number, onRoad: boolean) {
    const night = kind === 'noite', dim = Art.MOODS[kind].lamps;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, this.W, H); g.globalCompositeOperation = 'lighter';
    if (kind === 'chuva' && !this.calm) { // Relâmpago distante, suave e raro
      if (this.bolt <= 0 && Math.random() < dt / 11) this.bolt = 0.5;
      if (this.bolt > 0) { this.bolt -= dt; g.fillStyle = `rgba(150,180,200,${Math.max(0, this.bolt) * 0.5})`; g.fillRect(0, 0, this.W, 178); }
    }
    if (!onRoad) {
      this.glow(g, 196 - this.cam, laneY(2) - 8, (night ? 105 : 46) + Math.sin(this.time * 9) * 3, night ? 0.5 : 0.18);
      if (night && s.builds.torre) { const a = -0.1 + Math.sin(this.time * 0.5) * 0.25, x = 326 - this.cam, y = Art.GROUND - 66 - Math.min(18, s.builds.torre * 3), gr = g.createLinearGradient(x, y, x + 150, y + 90); gr.addColorStop(0, 'rgba(255,240,180,.42)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 170, y + 60 + a * 140); g.lineTo(x + 150, y + 130 + a * 140); g.fill(); }
    } else if (dim) {
      // Lanterna de quem vai na frente.
      const x = 134 - this.cam, y = laneY(0) - 30, gr = g.createLinearGradient(x, y, x + 190, y); gr.addColorStop(0, 'rgba(255,238,190,.3)'); gr.addColorStop(1, 'rgba(255,238,190,0)');
      if (s.trip!.phase !== 'back') { g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 190, y - 34); g.lineTo(x + 190, y + 52); g.fill(); }
    }
    if (onRoad) for (const p of this.props) if (p.kind === 'gente') { const x = p.x - this.dist - this.cam - 18; if (x > -60 && x < this.W + 60) this.glow(g, x, laneY(1) - 4, 52, dim ? 0.45 : 0.16); }
    this.glows = this.glows.filter((x) => (x.t += dt) < x.max);
    for (const x of this.glows) this.glow(g, x.x - this.cam, x.y, x.r, 0.62 * (1 - x.t / x.max));
    g.globalCompositeOperation = 'source-over';
  }

  private hud(s: State, dt: number, k: number) {
    const g = this.g, b = this.battle(s);
    const bar = (x: number, y: number, w: number, v: number, c: string) => { g.fillStyle = '#0d1411cc'; g.fillRect((x - w / 2) * k - 2, y * k - 2, w * k + 4, 3 * k + 2); g.fillStyle = c; g.fillRect((x - w / 2) * k, y * k, w * k * Math.max(0, Math.min(1, v)), 3 * k - 2); };
    if (b) for (const u of b.units) if (u.hp > 0) {
      const boss = u.foe && 'boss' in FOES[u.foe], h = u.foe ? this.sprite(u).look.k * 54 : 54;
      if (u.side === 0 || u.hp < u.max) bar(u.x - this.cam, laneY(u.lane) - h - 3, boss ? 46 : 20, u.hp / u.max, u.side ? '#e0452f' : u.hp < u.max * 0.35 ? '#f2c230' : '#7fd08a');
    }
    const aim = b?.mark === undefined ? null : b.units.find((u) => u.id === b.mark && u.hp > 0);
    if (aim) { // Colchetes em volta do alvo marcado
      const z = this.sprite(aim).look.k, w = 15 * z, top = laneY(aim.lane) - 50 * z, low = laneY(aim.lane) + 3, x = aim.x - this.cam, q = 6, p = 2; g.fillStyle = '#ffd84a';
      for (const [a, c] of [[-1, top], [1, top], [-1, low], [1, low]]) { const ex = x + a * w; g.fillRect((a < 0 ? ex : ex - q) * k, c * k, q * k, p * k); g.fillRect((a < 0 ? ex : ex - p) * k, (c === top ? c : c - q + p) * k, p * k, q * k); }
    }
    if (this.mode === 'acampamento' && b) bar(FENCE_X + 4 - this.cam, 128, 40, s.fence / fenceMax(s.builds.cerca), '#f2c230');
    g.textAlign = 'center'; g.lineJoin = 'round';
    this.words = this.words.filter((w) => (w.t += dt) < 1.1);
    for (const w of this.words) { g.globalAlpha = Math.min(1, (1.1 - w.t) * 3); g.font = `800 ${(w.big ? 11 : 8.5) * k}px Overpass, sans-serif`; const x = (w.x - this.cam) * k, y = (w.y - w.t * 16) * k; g.lineWidth = 1.6 * k; g.strokeStyle = '#0d1411'; g.strokeText(w.s, x, y); g.fillStyle = w.c; g.fillText(w.s, x, y); }
    g.globalAlpha = 1;
  }
  /** Inimigo sob o cursor ou o dedo, com folga para a tela pequena. */
  at(s: State, cx: number, cy: number): Unit | null {
    const r = this.el.getBoundingClientRect(), x = ((cx - r.left) / r.width) * this.W + this.cam, y = ((cy - r.top) / r.height) * H;
    const near = (this.battle(s)?.units ?? []).filter((v) => { const k = this.sprite(v).look.k; return v.foe && v.hp > 0 && Math.abs(v.x - x) < 20 * k && y < laneY(v.lane) + 10 && y > laneY(v.lane) - 58 * k; });
    return near.sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0] ?? null;
  }
}
