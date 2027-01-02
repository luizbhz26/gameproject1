// Palco: desenha a estrada ou o acampamento a partir do estado, sem nunca alterá-lo.
import { FOES, RES_NAME, type FoeDef, type Res, type Sky } from './data';
import { FENCE_X, type Battle, type Ev, type Unit } from './battle';
import { WALK, BACK, away, formation, type State } from './engine';
import { fenceMax, PLACES } from './data';
import type { Person } from './gen';
import { play } from './audio';
import { FRAMES, SIZE, foeSprite, frameOf, personSprite, type Anim, type Sprite } from './art/figures';
import * as Art from './art/scene';

export type Mode = 'estrada' | 'acampamento';
const H = Art.H, FEET = 199, laneY = (l: number) => FEET + l * 8;
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; g: number; s: number; floor: number }
interface Word { x: number; y: number; s: string; c: string; t: number; big: boolean }
interface Shot { x1: number; y1: number; x2: number; y2: number; t: number; c: string }
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const RES_COLOR: Record<Res, string> = { comida: '#f2b04a', sucata: '#c3cfd0', municao: '#f5d35c', remedio: '#ff8f84', pecas: '#8fd3d6', molotov: '#ff9a4a' };

export class Stage {
  mode: Mode = 'estrada';
  private g: CanvasRenderingContext2D; private low = document.createElement('canvas'); private act = document.createElement('canvas');
  private lg: CanvasRenderingContext2D; private ag: CanvasRenderingContext2D;
  private W = 420; private scale = 2; private time = 0; private cam = 0;
  private bits: Bit[] = []; private words: Word[] = []; private shots: Shot[] = []; private flash = new Map<number, number>(); private glows: { x: number; y: number; r: number; t: number; max: number }[] = [];
  private shake = 0; private fade = 1; private layers: { key: string; sky: HTMLCanvasElement; far: HTMLCanvasElement; town: HTMLCanvasElement | null; road: HTMLCanvasElement; front: HTMLCanvasElement | null } | null = null;
  private yard: { key: string; back: HTMLCanvasElement; mid: HTMLCanvasElement; fence: HTMLCanvasElement } | null = null;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private el: HTMLCanvasElement) {
    this.g = el.getContext('2d')!; this.lg = this.low.getContext('2d')!; this.ag = this.act.getContext('2d')!;
    new ResizeObserver(() => this.fit()).observe(el);
    this.fit();
  }
  private fit() {
    const w = this.el.clientWidth || 840, h = this.el.clientHeight || 472;
    this.W = Math.max(260, Math.min(Art.CAMP_W, Math.round((H * w) / h)));
    this.scale = Math.max(2, Math.min(4, Math.round((h * devicePixelRatio) / H)));
    this.el.width = this.W * this.scale; this.el.height = H * this.scale;
    for (const c of [this.low, this.act]) { c.width = this.W; c.height = H; }
  }
  setMode(m: Mode) { if (m !== this.mode) { this.mode = m; this.clear(); this.fade = 1; } }
  private clear() { this.bits = []; this.words = []; this.shots = []; this.glows = []; this.flash.clear(); }

  // ---------- Acontecimentos ----------

  private battle(s: State): Battle | null { return (this.mode === 'estrada' ? s.trip?.battle : s.raid.battle) ?? null; }
  private word(x: number, y: number, s: string, c: string, big = false) { this.words.push({ x, y, s, c, t: 0, big }); if (this.words.length > 30) this.words.shift(); }
  private spray(x: number, y: number, n: number, colors: string[], power: number, g = 190, floor = y + 30) {
    for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.5, life: 0, max: 0.4 + Math.random() * 0.6, c: colors[i % colors.length], g, s: Math.random() < 0.3 ? 2 : 1, floor }); }
  }
  events(s: State, list: Ev[]) {
    const camp = this.mode === 'acampamento';
    for (const e of list) {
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
      } else if (e.t === 'die') { play('queda'); this.spray(e.unit.x, laneY(e.unit.lane) - 20, 14, ['#7a1f1f', '#4f6b2a', '#2a2a2a'], 70, 220, laneY(e.unit.lane) + 2); if (e.unit.foe && 'boss' in FOES[e.unit.foe]) this.shake = this.calm ? 0 : 7; }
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
    const z = SIZE(sp.look.k), g = this.ag, img = frameOf(sp, anim, Math.max(0, Math.min(FRAMES[anim] - 1, frame)), white);
    x = Math.round(x); y = Math.round(y);
    g.globalAlpha = alpha * 0.34; g.fillStyle = '#05070c';
    const sw = anim === 'dead' && frame > 2 ? 23 : 12 * sp.look.k; g.beginPath(); g.ellipse(x + (anim === 'dead' ? (flip ? -14 : 14) : 0), y + 1, sw, 3, 0, 0, 7); g.fill();
    g.globalAlpha = alpha;
    if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(img, -z.x, y - z.y); g.restore(); } else g.drawImage(img, x - z.x, y - z.y);
    g.globalAlpha = 1;
  }
  private units(b: Battle) {
    for (const u of [...b.units].sort((p, q) => (p.act === 'dead' ? -9 : p.lane) - (q.act === 'dead' ? -9 : q.lane))) {
      const age = b.t - u.since, sp = this.sprite(u);
      const frame = u.act === 'walk' ? Math.floor(this.time * (u.speed > 35 ? 13 : 7) + u.id) % 8 : u.act === 'hit' ? Math.floor(age / 0.075) : u.act === 'dead' ? Math.floor(age / 0.09) : Math.floor(this.time * 3 + u.id) % 4;
      const anim: Anim = u.act === 'hit' && frame > 4 ? 'idle' : u.act;
      this.put(sp, anim, anim === 'idle' ? Math.floor(this.time * 3 + u.id) % 4 : frame, u.x - this.cam, laneY(u.lane), u.side === 1, (this.flash.get(u.id) ?? 0) > 0, u.act === 'dead' && u.side ? Math.max(0, Math.min(1, 6 - age)) : 1);
    }
  }
  private tile(img: HTMLCanvasElement, x: number, g = this.lg) { const w = img.width; let o = -(((x % w) + w) % w); o = Math.round(o); for (; o < this.W; o += w) g.drawImage(img, o, 0); }

  private load(kind: Sky, seed: number, place: keyof typeof PLACES | null) {
    const key = `${kind}${seed}${place}`;
    if (this.layers?.key === key) return this.layers;
    if (this.layers) this.fade = 1;
    return (this.layers = { key, sky: Art.sky(480, kind, seed), far: Art.far(512, kind, seed), town: place ? Art.town(960, place, PLACES[place].sign, kind, seed) : null, road: Art.road(place ? 800 : 512, kind, seed, !!place), front: place ? Art.front(900, kind, seed) : null });
  }
  static campSky(time: number): Sky { const u = (time % 600) / 600; return u < 0.42 ? 'limpo' : u < 0.52 ? 'poente' : u < 0.88 ? 'noite' : 'neblina'; }

  draw(s: State, dt: number) {
    this.time += dt; this.fade = Math.max(0, this.fade - dt * 2.2); this.shake = Math.max(0, this.shake - dt * 14);
    for (const p of s.people) this.jobs.set(p.id, p.job);
    const L = this.lg, A = this.ag, W = this.W;
    L.globalAlpha = 1; L.globalCompositeOperation = 'source-over'; L.imageSmoothingEnabled = false;
    A.clearRect(0, 0, W, H);
    const t = s.trip, onRoad = this.mode === 'estrada' && t, kind: Sky = onRoad ? t.stage.sky : Stage.campSky(s.time), mood = Art.MOODS[kind];
    let overlay: HTMLCanvasElement | null = null, over = 0;
    if (onRoad) {
      this.cam = 0;
      const a = this.load(kind, t.stage.seed, t.stage.place), d = t.dist;
      L.drawImage(a.sky, 0, 0); this.tile(a.far, d * 0.1 + this.time); this.tile(a.town!, d * 0.55); this.tile(a.road, d);
      this.road(s);
      overlay = a.front; over = d * 1.5;
    } else this.camp(s, kind);
    // As pessoas recebem a mesma luz do cenário.
    if (mood.tint) { A.globalCompositeOperation = 'source-atop'; A.globalAlpha = mood.tint * 0.62; A.fillStyle = hex(mood.shade); A.fillRect(0, 0, W, H); A.globalAlpha = 1; A.globalCompositeOperation = 'source-over'; }
    L.drawImage(this.act, 0, 0);
    if (!onRoad && this.yard) L.drawImage(this.yard.fence, -this.cam, 0);
    this.particles(dt, L);
    if (overlay) this.tile(overlay, over);
    this.weather(kind, L);
    this.lights(s, kind, L, dt, !!onRoad);

    const g = this.g, k = this.scale, sx = this.shake ? Math.round((Math.random() - 0.5) * this.shake) * k : 0, sy = this.shake ? Math.round((Math.random() - 0.5) * this.shake) * k : 0;
    g.imageSmoothingEnabled = false; g.globalAlpha = 1;
    g.drawImage(this.low, sx, sy, W * k, H * k);
    this.hud(s, dt, k);
    if (this.fade > 0) { g.globalAlpha = Math.min(1, this.fade); g.fillStyle = '#0c1712'; g.fillRect(0, 0, W * k, H * k); g.globalAlpha = 1; }
  }

  private road(s: State) {
    const t = s.trip!, A = this.ag;
    if (t.battle) { this.units(t.battle); return; }
    const team = formation(t.members.map((id) => s.people.find((p) => p.id === id)!).filter((p) => p.hp > 0 || t.wiped)), back = t.phase === 'back', node = t.stage.nodes[t.node];
    const ahead = t.phase === 'walk' ? (WALK - t.t) * 40 : 0, x = 212 + ahead, y = laneY(1);
    if (!back && node && node.kind !== 'horda' && x < this.W + 30) {
      if (node.kind === 'achado') this.crate(x, y, t.phase === 'stop');
      else if (node.kind === 'gente') { this.flame(x - 18, y + 6, 0.7); if (t.phase === 'stop') { const g = s.gate[s.gate.length - 1]; if (g) this.put(personSprite(g.person.seed, g.person.job, null), t.t < 0.9 ? 'walk' : 'idle', Math.floor(this.time * (t.t < 0.9 ? 9 : 3)) % (t.t < 0.9 ? 8 : 4), x + 14 + Math.max(0, 0.9 - t.t) * 70, y, true); } }
      else { A.fillStyle = '#5f452e'; A.fillRect(x, y - 62, 3, 62); A.fillStyle = '#e8e0c4'; const w = Math.sin(this.time * 4) * 2; A.beginPath(); A.moveTo(x + 3, y - 61); A.lineTo(x + 27, y - 56 + w); A.lineTo(x + 3, y - 45); A.fill(); for (let i = 0; i < 3; i++) { A.fillStyle = ['#8a5030', '#4f747a', '#7a5a3c'][i]; A.fillRect(x + 8 + i * 13, y - 17, 11, 17); A.fillStyle = '#00000040'; A.fillRect(x + 8 + i * 13, y - 12, 11, 2); } this.put(personSprite(t.stage.seed % 9973, 'mecanica', 'rifle'), 'idle', Math.floor(this.time * 3) % 4, x + 52, y - 2, true); }
    }
    const stop = t.phase === 'stop';
    team.forEach((p, i) => { const px = back ? 110 + i * 30 - Math.max(0, t.t - BACK + 3) * 70 : 122 - i * 27; this.put(personSprite(p.seed, p.job, p.weapon?.type ?? null), stop ? 'idle' : 'walk', stop ? Math.floor(this.time * 3 + i) % 4 : Math.floor(this.time * (t.wiped ? 6 : back ? 12 : 9) + i * 3) % 8, px, laneY(i % 4), back); });
    if (!stop && !this.calm && Math.random() < 0.2) this.spray(20 + Math.random() * 110, FEET + 20, 1, ['#a8a08a'], 12, -6);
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

  private camp(s: State, kind: Sky) {
    const L = this.lg, b = s.raid.battle, room = Art.CAMP_W - this.W;
    const want = room <= 0 ? room / 2 : b || s.gate.length ? room : Math.max(0, Math.min(room, 350 - this.W));
    this.cam += (want - this.cam) * 0.05; if (this.fade > 0.9) this.cam = want;
    const c = Math.round(this.cam), a = this.load(kind, 9, null), cracked = Math.round((s.fence / fenceMax(s.builds.cerca)) * 4) / 4, art = { builds: s.builds, fence: cracked, kind }, key = JSON.stringify(art);
    if (this.yard?.key !== key) { const f = Art.campFront(art); this.yard = { key, back: Art.camp(art), mid: f.back, fence: f.fence }; }
    L.drawImage(a.sky, 0, 0); this.tile(a.far, c * 0.3); this.tile(a.road, c); L.drawImage(this.yard.back, -c, 0); L.drawImage(this.yard.mid, -c, 0);
    const busy = new Set(b?.units.map((u) => u.who)), count: Record<string, number> = {}, tm = this.time;
    this.flame(196 - c, laneY(2));
    const list: { y: number; go: () => void }[] = [];
    for (const p of s.people) {
      if (away(s, p) || busy.has(p.id)) continue;
      const i = (count[p.hurt ? 'hurt' : p.task] = (count[p.hurt ? 'hurt' : p.task] ?? -1) + 1), armed = personSprite(p.seed, p.job, p.weapon?.type ?? null), bare = personSprite(p.seed, p.job, null), idle = Math.floor(tm * 3 + p.id) % 4;
      const add = (sp: Sprite, an: Anim, f: number, x: number, lane: number, flip: boolean) => list.push({ y: lane, go: () => this.put(sp, an, f, x - c, laneY(lane), flip) });
      if (p.hurt) add(bare, 'dead', 4, 120 + i * 44, 0.3, false);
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
    if (b) this.units(b);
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
    if (kind === 'chuva') { g.fillStyle = '#b8d0cc'; for (let i = 0; i < 90; i++) { const x = (i * 97.3 + t * 130 * -1) % (W + 20), y = (i * 53.7 + t * (330 + (i % 5) * 40)) % H; g.globalAlpha = 0.16 + (i % 4) * 0.07; const px = x < 0 ? x + W + 20 : x; g.fillRect(Math.round(px), Math.round(y), 1, 7); if (i % 5 === 0) g.fillRect(Math.round(px), 186 + (i * 7) % 50, 2, 1); } }
    if (kind === 'neblina') for (let i = 0; i < 5; i++) { g.globalAlpha = 0.13; g.fillStyle = '#d5dcc0'; for (let x = 0; x < W; x += 2) { const y = 138 + i * 19 + Math.sin(x * 0.018 + t * 0.22 * (i % 2 ? 1 : -1) + i * 2) * 9; g.fillRect(x, Math.round(y), 2, 18 + (i % 3) * 7); } }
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
    g.globalCompositeOperation = 'lighter';
    if (!onRoad) {
      this.glow(g, 196 - this.cam, laneY(2) - 8, (night ? 105 : 46) + Math.sin(this.time * 9) * 3, night ? 0.5 : 0.18);
      if (night && s.builds.torre) { const a = -0.1 + Math.sin(this.time * 0.5) * 0.25, x = 326 - this.cam, y = Art.GROUND - 66 - Math.min(18, s.builds.torre * 3), gr = g.createLinearGradient(x, y, x + 150, y + 90); gr.addColorStop(0, 'rgba(255,240,180,.42)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 170, y + 60 + a * 140); g.lineTo(x + 150, y + 130 + a * 140); g.fill(); }
    } else if (dim) {
      // Lanterna de quem vai na frente.
      const x = 134, y = laneY(0) - 30, gr = g.createLinearGradient(x, y, x + 190, y); gr.addColorStop(0, 'rgba(255,238,190,.3)'); gr.addColorStop(1, 'rgba(255,238,190,0)');
      if (s.trip!.phase !== 'back') { g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 190, y - 34); g.lineTo(x + 190, y + 52); g.fill(); }
    }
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
    if (this.mode === 'acampamento' && b) bar(FENCE_X + 4 - this.cam, 128, 40, s.fence / fenceMax(s.builds.cerca), '#f2c230');
    g.textAlign = 'center'; g.lineJoin = 'round';
    this.words = this.words.filter((w) => (w.t += dt) < 1.1);
    for (const w of this.words) { g.globalAlpha = Math.min(1, (1.1 - w.t) * 3); g.font = `800 ${(w.big ? 11 : 8.5) * k}px Overpass, sans-serif`; const x = (w.x - this.cam) * k, y = (w.y - w.t * 16) * k; g.lineWidth = 1.6 * k; g.strokeStyle = '#0d1411'; g.strokeText(w.s, x, y); g.fillStyle = w.c; g.fillText(w.s, x, y); }
    g.globalAlpha = 1;
  }
  /** Inimigo sob o cursor, para o jogador saber o que está enfrentando. */
  under(s: State, cx: number, cy: number): string | null {
    const r = this.el.getBoundingClientRect(), x = ((cx - r.left) / r.width) * this.W + this.cam, y = ((cy - r.top) / r.height) * H, b = this.battle(s);
    const u = b?.units.find((v) => v.foe && v.hp > 0 && Math.abs(v.x - x) < 14 * this.sprite(v).look.k && y < laneY(v.lane) + 4 && y > laneY(v.lane) - 54 * this.sprite(v).look.k);
    return u?.foe ? `${FOES[u.foe].name}. ${FOES[u.foe].text}` : null;
  }
}
