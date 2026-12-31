// Palco em PixiJS: mostra a simulação, mas nunca a altera.
import { Application, BitmapText, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import 'pixi.js/unsafe-eval';
import { GROUND_Y, VIEW_H, VIEW_W, buildScene, type Layer, type Scene } from '../art/scenery';
import { heroLook, itemColor, lookKey } from '../art/dress';
import { Figure, REST, isRanged, lookFor, type Look, type Pose } from '../art/figures';
import { BALANCE, STATUS, type Scenery, type SkillFx } from '../data';
import { zoneOf, type Battle, type Game, type GameEvent, type Unit } from '../engine';
import { compact } from '../format';
import { itemName, type Item } from '../gear';
import { Ambience } from './ambience';
import { FogFilter, GradeFilter } from './shaders';
import { makeTextures, pixelTexture, type Textures } from './textures';

const SCALE = 3;
const HERO_SLOTS: [number, number][] = [[178, 18], [139, 30], [101, 15], [64, 26]];
const ENEMY_SLOTS: [number, number][] = [[290, 19], [330, 31], [370, 15], [410, 27]];
const BOSS_SLOT: [number, number] = [338, 30];
/** Distância percorrida entre um combate e outro. */
const MARCH = 230;
const ATTACK_TIME = 0.66;
const CAST_TIME = 0.8;

const FX_COLOR: Record<SkillFx, number[]> = {
  fire: [0xfff0b0, 0xffb040, 0xf0641c, 0x8c2410], holy: [0xffffff, 0xfff0b8, 0xe8c468], dark: [0xe0b0ff, 0x9a50d8, 0x4a2080],
  blade: [0xffffff, 0xd8dce8, 0x9aa0b0], arrow: [0xffffff, 0xd8e0b0], poison: [0xd8f070, 0x90b838, 0x4c6a24],
  bone: [0xf4ecd0, 0xb8ac8c, 0x746a54], blood: [0xff6a5a, 0xc8202c, 0x700e18],
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const snap = (v: number) => Math.round(v * SCALE) / SCALE;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

interface Particle {
  sprite: Sprite; x: number; y: number; vx: number; vy: number; gravity: number; life: number; max: number; size: number;
  /** Partículas do ambiente acompanham a câmera nesta profundidade. */
  depth: number; wobble: number;
}
interface Effect { time: number; duration: number; draw: (g: Graphics, p: number) => void }
interface Floating { text: BitmapText; x: number; y: number; vx: number; vy: number; life: number; max: number }
interface Timer { at: number; run: () => void }

class Actor {
  readonly root = new Container();
  readonly figure: Figure;
  readonly texture: Texture;
  readonly body: Sprite;
  private readonly flash: Sprite;
  private readonly mirror: Sprite;
  private readonly glow: Sprite;
  private readonly shadow: Sprite;
  x = 0; y = 0;
  homeX = 0;
  dash = 0; dashTo = 0;
  attack = -1; cast = -1; hit = 0; dissolve = 0; walk = 0;
  shownHp = 1;
  pending = 0;
  readonly offset = Math.random() * 10;
  readonly facing: 1 | -1;

  styled = '';

  constructor(public unit: Unit, look: Look, readonly key: string, tex: Textures) {
    this.facing = unit.side === 'hero' ? 1 : -1;
    this.figure = new Figure(look, this.facing < 0);
    this.texture = pixelTexture(this.figure.draw(REST));
    const make = () => {
      const s = new Sprite(this.texture);
      s.anchor.set(this.figure.ox / this.figure.pix.w, this.figure.oy / this.figure.pix.h);
      s.scale.x = this.facing;
      return s;
    };
    this.shadow = new Sprite({ texture: tex.shadow, anchor: 0.5, tint: 0x000000 });
    this.shadow.setSize(44 * look.scale * (look.kind === 'beast' ? 1.25 : 1), 9 * look.scale);
    this.mirror = make();
    this.mirror.scale.y = -0.55;
    this.mirror.alpha = 0.13;
    this.body = make();
    this.flash = make();
    this.flash.blendMode = 'add';
    this.glow = new Sprite({ texture: tex.glow, anchor: 0.5, tint: look.glow, blendMode: 'add' });
    this.root.addChild(this.shadow, this.mirror, this.body, this.flash, this.glow);
  }

  get look() { return this.figure.look; }
  /** Troca a aparência sem interromper a animação. */
  restyle(look: Look, key: string) {
    this.figure.look = look;
    this.styled = key;
    this.glow.tint = look.flare ?? look.glow;
  }

  get ranged() { return isRanged(this.look); }
  get height() { return this.figure.height; }
  get tip(): [number, number] {
    const [tx, ty] = this.figure.tip;
    return [this.x + (tx - this.figure.ox) * this.facing, this.y + ty - this.figure.oy];
  }

  /** `redraw` falso só move o ator, sem refazer a pose. */
  update(dt: number, time: number, scene: Scene, redraw = true) {
    this.figure.rim = scene.light.color;
    if (this.attack >= 0) { this.attack += dt / ATTACK_TIME; if (this.attack >= 1) this.attack = -1; }
    if (this.cast >= 0) { this.cast += dt / CAST_TIME; if (this.cast >= 1) this.cast = -1; }
    this.hit = Math.max(0, this.hit - dt * 4.5);
    const a = this.attack;
    const goal = a < 0 || this.ranged ? 0 : a < 0.12 ? 0 : a < 0.62 ? this.dashTo : this.dashTo * (1 - smooth((a - 0.62) / 0.38));
    this.dash += (goal - this.dash) * Math.min(1, dt * 17);
    this.x = this.homeX + this.dash;

    const stunned = this.unit.statuses.some((s) => s.kind === 'stun');
    const pose: Pose = {
      time: stunned ? this.offset : time + this.offset, walk: Math.max(this.walk, clamp(Math.abs(goal - this.dash) / 30)),
      attack: this.attack, cast: this.cast, hit: smooth(this.hit), dissolve: this.dissolve,
    };
    if (redraw) {
      this.figure.draw(pose);
      this.texture.source.update();
    }

    this.root.position.set(snap(this.x), snap(this.y));
    this.root.zIndex = this.y;
    this.body.tint = scene.tint;
    this.flash.alpha = this.hit > 0.55 ? 0.75 : 0;
    const [tx, ty] = this.figure.tip;
    const pulse = 0.85 + Math.sin(time * 9 + this.offset) * 0.1 + (this.cast >= 0 ? Math.sin(this.cast * Math.PI) * 1.6 : 0);
    this.glow.position.set((tx - this.figure.ox) * this.facing, ty - this.figure.oy);
    this.glow.scale.set(0.42 * pulse * Math.sqrt(this.look.scale));
    this.glow.alpha = (this.ranged || this.cast >= 0 ? 0.6 : this.look.flare !== undefined ? 0.5 : 0.22) * (1 - this.dissolve);
    this.shadow.alpha = 0.55 * (1 - this.dissolve);
  }

  destroy() {
    this.root.destroy({ children: true });
    this.texture.destroy(true);
  }
}

export class Stage {
  private readonly tex = makeTextures();
  private readonly camera = new Container();
  private readonly backdrop = new Container();
  private readonly foreground = new Container();
  private readonly actorsLayer = new Container({ sortableChildren: true });
  private readonly motes = new Container();
  private readonly sparks = new Container({ blendMode: 'add' });
  private readonly shapes = new Graphics({ blendMode: 'add' });
  private readonly bars = new Graphics();
  private readonly texts = new Container();
  private readonly fogs = [new FogFilter(1.3), new FogFilter(7.1), new FogFilter(3.7)];
  private readonly grade = new GradeFilter();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly ambience = new Ambience(this.tex, this.calm);
  private readonly layerTextures = new Map<HTMLCanvasElement, Texture>();

  private scene!: Scene;
  private sceneId?: string;
  private layers: { sprite: TilingSprite; layer: Layer; front: boolean; group: ReturnType<Ambience['attach']> }[] = [];
  private halo?: { glow: Sprite; rays: Sprite; orb: Sprite };
  private actors: Actor[] = [];
  private ghosts: Actor[] = [];
  private battle?: Battle;
  private particles: Particle[] = [];
  private readonly idle: Sprite[] = [];
  private effects: Effect[] = [];
  private floats: Floating[] = [];
  private timers: Timer[] = [];
  /** Atraso visual do golpe em curso de cada unidade. */
  private readonly impact = new Map<number, number>();

  private time = 0;
  private scroll = 0;
  private march = 0;
  private zoom = 1.08;
  private shake = 0;
  private pain = 0;
  private fade = 1;
  private freeze = 0;
  private veil = 1;
  private frame = 0;
  /** Média móvel, em ms, de quanto custaria redesenhar todos os atores num quadro. */
  private drawCost = 0;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  private constructor(app: Application, private readonly game: Game) {
    const root = new Container({ scale: SCALE });
    const world = new Container();
    this.camera.addChild(this.backdrop, this.actorsLayer, this.motes, this.sparks, this.shapes, this.foreground);
    world.addChild(this.camera);
    world.filters = [this.grade];
    world.filterArea = app.screen;
    root.addChild(world, this.bars);
    app.stage.addChild(root, this.texts);

    addEventListener('pointermove', (e) => {
      this.pointer.tx = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.ty = clamp(e.clientY / innerHeight) * 2 - 1;
    });
    app.ticker.add((ticker) => this.update(Math.min(0.25, ticker.elapsedMS / 1000)));
  }

  static async create(host: HTMLElement, game: Game): Promise<Stage> {
    const app = new Application();
    await app.init({ width: VIEW_W * SCALE, height: VIEW_H * SCALE, preference: 'webgl', background: 0x050407, antialias: false });
    app.canvas.setAttribute('role', 'img');
    app.canvas.setAttribute('aria-label', 'Cena do combate');
    host.prepend(app.canvas);
    return new Stage(app, game);
  }

  // ---------- Cenário ----------

  private layerTexture(canvas: HTMLCanvasElement) {
    let t = this.layerTextures.get(canvas);
    if (!t) this.layerTextures.set(canvas, (t = pixelTexture(canvas, true)));
    return t;
  }

  private setScene(id: Scenery, cycle: number) {
    this.sceneId = `${id}${cycle}`;
    this.ambience.detach();
    for (const c of [this.backdrop, this.foreground]) for (const child of c.removeChildren()) child.destroy({ children: true });
    for (const t of this.layerTextures.values()) t.destroy(true);
    this.layerTextures.clear();
    const scene = this.scene = buildScene(id, cycle);
    this.layers = [];
    this.scroll = 0;
    const rgb = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    this.grade.u.uShadow.set(rgb(scene.grade.shadow));
    this.grade.u.uLight.set(rgb(scene.grade.light));

    const sky = new Sprite(this.layerTexture(scene.sky));
    sky.x = -20;
    this.backdrop.addChild(sky);

    const { light } = scene;
    const color = light.color;
    const rays = new Sprite({ texture: this.tex.rays, anchor: 0.5, tint: color, blendMode: 'add', alpha: light.rays * light.strength, scale: 1.7 });
    const glow = new Sprite({ texture: this.tex.halo, anchor: 0.5, tint: color, blendMode: 'add', scale: light.radius / 13 });
    const orb = new Sprite({ texture: this.layerTexture(scene.orb), anchor: 0.5 });
    this.halo = { glow, rays, orb };
    this.ambience.begin(scene);
    this.ambience.addStorm(this.backdrop);

    const fog = (index: number, parent: Container) => {
      const filter = this.fogs[index];
      const c = scene.fog.color;
      filter.u.uColor.set(rgb(c));
      const quad = new Sprite(Texture.WHITE);
      quad.setSize(VIEW_W, VIEW_H);
      quad.filters = [filter];
      parent.addChild(quad);
    };
    const add = (layer: Layer, front: boolean) => {
      const sprite = new TilingSprite({ texture: this.layerTexture(layer.canvas), width: VIEW_W + 40, height: VIEW_H });
      sprite.x = -20;
      const parent = front ? this.foreground : this.backdrop;
      parent.addChild(sprite);
      if (layer.pulse) sprite.blendMode = 'add';
      const props = new Container();
      parent.addChild(props);
      this.layers.push({ sprite, layer, front, group: this.ambience.attach(layer.props ?? [], props) });
    };
    scene.back.forEach((layer, i) => {
      add(layer, false);
      if (i === 0) this.backdrop.addChild(glow, rays, orb);
      // As aves passam entre a construção gigante e o resto.
      if (i === 1) this.ambience.addSky(this.backdrop);
      if (layer.fog !== undefined) fog(layer.fog, this.backdrop);
    });
    fog(2, this.foreground);
    scene.front.forEach((l) => add(l, true));

    for (const p of this.particles) if (p.depth >= 0) p.life = 0;
    for (let i = 0; i < 70; i++) this.ambient(true);
  }

  private moveScene(dt: number, moved: number) {
    const { pointer, scene } = this;
    const k = Math.min(1, dt * 3);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    // Mesmo parada, a câmera respira: a profundidade nunca some.
    const swayX = this.calm ? 0 : Math.sin(this.time * 0.33) * 9 + pointer.x * 9;
    const swayY = this.calm ? 0 : Math.sin(this.time * 0.47) * 1.6 + pointer.y * 3;
    for (const { sprite, layer, front, group } of this.layers) {
      // O chão e os personagens ficam no mesmo plano, então o balanço é relativo a eles.
      sprite.tilePosition.x = snap(-(this.scroll * layer.depth + swayX * (layer.depth - 1) * 0.9 + (layer.drift ?? 0) * this.time));
      sprite.y = snap(-swayY * (layer.depth - 1));
      if (front) sprite.alpha = this.veil;
      if (layer.pulse) sprite.alpha = this.calm ? 0.3 : 0.3 + Math.sin(this.time * layer.pulse) * 0.22;
      this.ambience.moveGroup(group, sprite.tilePosition.x, sprite.y, this.time, dt, front ? this.veil : 1);
    }
    this.ambience.update(this.time, dt, moved);
    const { light } = scene;
    const lx = light.x + swayX * 0.9, ly = light.y + swayY;
    for (const s of [this.halo!.glow, this.halo!.rays, this.halo!.orb]) s.position.set(lx, ly);
    this.halo!.rays.rotation = this.calm ? 0 : this.time * 0.02;
    this.halo!.glow.alpha = (0.62 + Math.sin(this.time * 1.3) * 0.06) * light.strength;

    this.fogs.forEach((f, i) => {
      const depth = [0.2, 0.45, 1.35][i];
      f.u.uTime = this.time;
      f.u.uScroll = this.scroll * depth + swayX * (depth - 1);
      f.u.uDensity = scene.fog.density * [1.25, 1.1, 0.75][i];
      f.u.uBand.set([[0.32, 0.72], [0.45, 0.78], [0.68, 0.95]][i]);
    });

    const target = this.battle?.phase === 'fight' ? 1.09 : 1.05;
    this.zoom += (target - this.zoom) * Math.min(1, dt * 1.6);
    const quake = this.calm ? 0 : this.shake;
    this.shake = Math.max(0, this.shake - dt * 14);
    this.camera.pivot.set(VIEW_W / 2, GROUND_Y);
    this.camera.scale.set(this.zoom);
    this.camera.position.set(VIEW_W / 2 + snap(rand(-quake, quake)), GROUND_Y + 1 + snap(rand(-quake, quake) * 0.6));
  }

  private toScreen(x: number, y: number): [number, number] {
    const { camera } = this;
    return [(camera.x + (x - VIEW_W / 2) * this.zoom) * SCALE, (camera.y + (y - GROUND_Y) * this.zoom) * SCALE];
  }

  // ---------- Partículas ----------

  private spawn(p: Partial<Particle> & { x: number; y: number }, color: number, bright = true) {
    if (this.particles.length > 900) return;
    const sprite = this.idle.pop() ?? new Sprite({ texture: Texture.WHITE, anchor: 0.5 });
    sprite.tint = color;
    sprite.alpha = 1;
    (bright ? this.sparks : this.motes).addChild(sprite);
    const life = p.life ?? 0.6;
    this.particles.push({ vx: 0, vy: 0, gravity: 0, size: 1, depth: -1, wobble: 0, ...p, sprite, life, max: life });
  }

  private burst(x: number, y: number, count: number, colors: number[], speed: number, opt: Partial<Particle> = {}, bright = true) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.25, 1) * speed;
      this.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, gravity: 120, life: rand(0.25, 0.7), size: pick([1, 1, 2]), ...opt }, pick(colors), bright);
    }
  }

  private ambient(anywhere = false) {
    const depth = pick([0.4, 0.8, 1.4, 2]);
    const x = rand(-10, VIEW_W + 60);
    const size = depth > 1.8 ? 2 : 1;
    switch (this.scene.particles) {
      case 'ash':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : -4, vx: rand(-22, -8) * depth, vy: rand(9, 18) * depth, life: rand(8, 16), size, depth, wobble: 9 }, pick([0xd8c8b8, 0x9a8a80, 0x6a5e5a]), false);
        break;
      case 'spores':
        this.spawn({ x, y: anywhere ? rand(60, VIEW_H) : rand(120, VIEW_H), vx: rand(-5, 5), vy: rand(-9, -2) * depth, life: rand(4, 9), size, depth, wobble: 12 }, pick([0xd8f080, 0xa8c850, 0xf0f8b0]));
        break;
      case 'petals':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : -4, vx: rand(-14, -3) * depth, vy: rand(6, 13) * depth, life: rand(9, 18), size, depth, wobble: 14 }, pick([0xe8f0ff, 0xa8c0f0, 0x6880b8]), false);
        break;
      case 'embers':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : VIEW_H + 3, vx: rand(-10, 12), vy: rand(-46, -16) * depth, life: rand(3, 7), size, depth, wobble: 20 }, pick(this.scene.embers ?? [0xffe090, 0xff9030, 0xe04c10]));
        break;
    }
  }

  private moveParticles(dt: number, moved: number) {
    if (Math.random() < dt * 14) this.ambient();
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.removeFromParent();
        this.idle.push(p.sprite);
        return false;
      }
      p.vy += p.gravity * dt;
      p.x += (p.vx + Math.sin(this.time * 2 + p.max * 40) * p.wobble) * dt - moved * Math.abs(p.depth);
      p.y += p.vy * dt;
      if (p.depth >= 0 && p.x < -20) p.x += VIEW_W + 60;
      p.sprite.position.set(snap(p.x), snap(p.y));
      p.sprite.setSize(p.size, p.size);
      p.sprite.alpha = Math.min(1, (p.life / p.max) * 2.5, (p.max - p.life) * (p.depth >= 0 ? 1 : 30) + 0.1);
      return true;
    });
  }

  // ---------- Efeitos ----------

  private later(delay: number, run: () => void) { this.timers.push({ at: this.time + delay, run }); }
  private effect(duration: number, draw: Effect['draw']) { this.effects.push({ time: 0, duration, draw }); }

  private slash(x: number, y: number, size: number, dir: number, color: number) {
    const tilt = rand(-0.5, 0.3);
    this.effect(0.24, (g, p) => {
      const from = -1.9 + p * 1.1, to = -1.9 + smooth(p * 2.2) * 3.4;
      const points: number[] = [];
      for (let i = 0; i <= 12; i++) { const a = from + ((to - from) * i) / 12 + tilt; points.push(x + Math.cos(a) * size * dir, y + Math.sin(a) * size * 0.85); }
      for (let i = 12; i >= 0; i--) {
        const u = i / 12, a = from + (to - from) * u + tilt, r = size * (1 - Math.sin(u * Math.PI) * 0.34 * (1 - p));
        points.push(x + Math.cos(a) * r * dir, y + Math.sin(a) * r * 0.85);
      }
      g.poly(points.map(snap)).fill({ color, alpha: 1 - p * p });
    });
  }

  private ring(x: number, y: number, r0: number, r1: number, color: number, duration = 0.45, flat = 0.35) {
    this.effect(duration, (g, p) => {
      const r = r0 + (r1 - r0) * smooth(p);
      g.ellipse(x, y, r, r * flat).stroke({ color, width: 2.5 * (1 - p) + 0.4, alpha: 1 - p });
    });
  }

  private projectile(from: [number, number], to: [number, number], duration: number, colors: number[], arrow: boolean) {
    const arc = arrow ? 5 : 12;
    this.effect(duration, (g, p) => {
      const at = (u: number) => [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u - Math.sin(u * Math.PI) * arc];
      const [x, y] = at(p), [bx, by] = at(Math.max(0, p - (arrow ? 0.14 : 0.1)));
      g.moveTo(bx, by).lineTo(x, y).stroke({ color: colors[1] ?? colors[0], width: arrow ? 1.4 : 3 });
      g.rect(snap(x) - 1.5, snap(y) - 1.5, 3, 3).fill(colors[0]);
      if (!arrow && Math.random() < 0.8) this.spawn({ x, y, vx: rand(-15, 15), vy: rand(-15, 15), life: 0.35, size: pick([1, 2]) }, pick(colors));
    });
  }

  private skillFx(fx: SkillFx, caster: Actor, targets: Actor[], impact: number) {
    const colors = FX_COLOR[fx];
    const boss = caster.unit.boss;
    // Reúne energia na arma antes de soltar.
    for (let i = 0; i < 16; i++) {
      const [tx, ty] = caster.tip, a = rand(0, 6.3), r = rand(14, 30) * Math.sqrt(caster.look.scale);
      this.spawn({ x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, life: 0.32, size: pick([1, 2]) }, pick(colors));
    }
    this.ring(caster.x, caster.y, 4, 26 * caster.look.scale, colors[1], 0.5);
    for (const t of targets) {
      if (fx === 'arrow') for (let i = 0; i < 3; i++) this.later(impact - 0.2 + i * 0.05, () => this.projectile(caster.tip, [t.x + rand(-6, 6), t.y - t.height * rand(0.4, 0.7)], 0.18, colors, true));
      this.later(impact, () => {
        const { x } = t, y = t.y - t.height * 0.5, s = Math.sqrt(t.look.scale);
        switch (fx) {
          case 'fire':
            this.effect(0.5, (g, p) => { for (let i = 0; i < 4; i++) { const w = (11 - i * 2.6) * (1 - p) * s; g.rect(snap(x - w), t.y - 95 * (1 - p * 0.3), w * 2, 95 * (1 - p * 0.3)).fill({ color: colors[3 - i], alpha: (1 - p) * 0.55 }); } });
            for (let i = 0; i < 26; i++) this.spawn({ x: x + rand(-10, 10) * s, y: t.y - rand(0, 14), vx: rand(-22, 22), vy: rand(-130, -30), gravity: -20, life: rand(0.3, 0.9), size: pick([1, 2, 3]) }, pick(colors));
            this.shake = Math.max(this.shake, boss ? 4 : 2.4);
            break;
          case 'holy':
            this.effect(0.7, (g, p) => { const w = 10 * s * (1 - p); g.rect(snap(x - w), 0, w * 2, t.y).fill({ color: colors[2], alpha: (1 - p) * 0.3 }); g.rect(snap(x - w * 0.4), 0, w * 0.8, t.y).fill({ color: colors[1], alpha: (1 - p) * 0.4 }); });
            for (let i = 0; i < 16; i++) this.spawn({ x: x + rand(-11, 11) * s, y: t.y - rand(0, 24), vy: rand(-42, -14), life: rand(0.5, 1.2), size: pick([1, 1, 2]), wobble: 8 }, pick(colors));
            break;
          case 'dark':
            this.ring(x, y, 34 * s, 2, colors[1], 0.35, 1);
            this.later(0.16, () => { this.ring(x, y, 2, 30 * s, colors[0], 0.35, 1); this.burst(x, y, 20, colors, 110, { gravity: 0 }); });
            this.shake = Math.max(this.shake, 2);
            break;
          case 'poison':
            for (let i = 0; i < 24; i++) this.spawn({ x: x + rand(-18, 18) * s, y: t.y - rand(0, t.height), vx: rand(-9, 9), vy: rand(-16, -3), life: rand(0.7, 1.6), size: pick([2, 3, 4]), wobble: 10 }, pick(colors), Math.random() < 0.4);
            break;
          case 'bone':
            for (let i = 0; i < 5; i++) { const bx = x + (i - 2) * 6 * s, h = rand(16, 30) * s; this.effect(0.6, (g, p) => { const v = h * Math.sin(Math.min(1, p * 1.5) * Math.PI * 0.66); g.poly([bx - 2, t.y + 1, bx + 2, t.y + 1, bx + (i - 2) * 1.6, t.y - v]).fill({ color: colors[i % 2], alpha: 0.9 * (1 - p * p) }); }); }
            this.burst(x, t.y - 3, 10, colors, 70, {}, false);
            break;
          case 'blood':
            this.slash(x, y, 25 * s, caster.facing, colors[1]);
            this.burst(x, y, 22, colors, 120, { gravity: 260 }, false);
            break;
          case 'blade':
            this.slash(x, y, 29 * s, caster.facing, colors[0]);
            this.later(0.08, () => this.slash(x, y, 24 * s, -caster.facing, colors[1]));
            this.burst(x, y, 12, colors, 140);
            this.shake = Math.max(this.shake, 2.5);
            break;
        }
      });
    }
  }

  private say(text: string, x: number, y: number, color: number, size: number, rise = 26) {
    if (this.floats.length > 40) return;
    // Empilha em vez de sobrepor os textos que acabaram de surgir.
    for (let i = 0; i < 4 && this.floats.some((f) => f.max - f.life < 0.4 && Math.abs(f.x - x) < 24 && Math.abs(f.y - y) < 9); i++) y -= 9;
    if (innerWidth < 680) size *= 1.35;
    const t = new BitmapText({ text, anchor: 0.5, style: { fontFamily: 'Georgia', fontSize: size, fontWeight: 'bold', fill: 0xffffff, stroke: { color: 0x08060a, width: 5 } } });
    t.tint = color;
    this.texts.addChild(t);
    const life = size > 37 ? 1.1 : 0.85;
    this.floats.push({ text: t, x: x + rand(-5, 5), y, vx: rand(-7, 7), vy: -rise, life, max: life });
  }

  // ---------- Eventos da simulação ----------

  private find(uid: number) { return this.actors.find((a) => a.unit.uid === uid); }

  handle(events: GameEvent[]) {
    this.sync();
    for (const e of events) {
      if (e.type === 'attack') {
        const actor = this.find(e.uid), target = this.find(e.target);
        if (!actor || !target) continue;
        actor.attack = 0;
        actor.cast = -1;
        const reach = (actor.look.kind === 'beast' ? 30 : 40) * actor.look.scale;
        actor.dashTo = (target.homeX - actor.homeX) - reach * actor.facing;
        if (actor.dashTo * actor.facing < 0) actor.dashTo = 0;
        const delay = actor.ranged ? 0.46 : 0.28;
        this.impact.set(e.uid, delay);
        if (actor.ranged) this.later(0.28, () => this.projectile(actor.tip, [target.x, target.y - target.height * 0.55], 0.18, [0xffffff, actor.look.flare ?? actor.look.glow], actor.look.weapon === 'bow'));
        else this.later(delay - 0.05, () => this.slash(target.x - 3 * actor.facing, target.y - target.height * 0.5, 24 * Math.sqrt(actor.look.scale), actor.facing, actor.look.flare ?? 0xe8e4dc));
      } else if (e.type === 'skill') {
        const caster = this.find(e.uid);
        if (!caster) continue;
        caster.cast = 0;
        caster.attack = -1;
        this.impact.set(e.uid, 0.42);
        this.skillFx(e.skill.fx, caster, this.actors.filter((a) => e.targets.includes(a.unit.uid)), 0.42);
        this.say(e.skill.name, caster.x, caster.y - caster.height - 12, FX_COLOR[e.skill.fx][1], caster.unit.boss ? 38 : 25, 10);
      } else if (e.type === 'damage') {
        const target = this.find(e.uid);
        if (!target) continue;
        target.pending++;
        this.later(e.dot ? 0 : (this.impact.get(e.from) ?? 0.2) + rand(0, 0.06), () => {
          target.pending--;
          const y = target.y - target.height;
          if (e.dot) { this.say(compact(e.amount), target.x, y, STATUS[e.dot].color, 24); return; }
          target.hit = 1;
          const hero = target.unit.side === 'hero';
          this.say(e.crit ? `${compact(e.amount)}!` : compact(e.amount), target.x, y, hero ? 0xff7468 : e.crit ? 0xffd66a : 0xf2ece0, e.crit ? 44 : 30);
          this.burst(target.x, target.y - target.height * 0.5, e.crit ? 14 : 6, hero ? FX_COLOR.blood : [0xfff0c0, 0xffb060, 0xffffff], 100);
          if (e.crit) { this.freeze = 0.05; this.shake = Math.max(this.shake, 2.2); }
          if (hero) this.pain = Math.min(0.7, this.pain + (e.amount / target.unit.maxHp) * 1.5);
        });
      } else if (e.type === 'loot') {
        if (!e.salvaged) this.loot(e.item);
      } else if (e.type === 'heal') {
        const target = this.find(e.uid);
        // Curas miúdas (roubo de vida) não viram número, para não poluir.
        if (target && e.amount > target.unit.maxHp * 0.03) this.later(0.35, () => this.say(`+${compact(e.amount)}`, target.x, target.y - target.height + 4, 0x9fe8a8, 26));
      }
    }
  }

  /** Alinha os atores ao combate atual. */
  private sync() {
    const { battle, save } = this.game;
    if (battle === this.battle) return;
    const first = !this.battle;
    this.battle = battle;
    this.march = 0;
    this.impact.clear();

    const { zone, cycle } = zoneOf(save.stage);
    if (`${zone.scenery}${cycle}` !== this.sceneId) {
      this.setScene(zone.scenery, cycle);
      this.fade = 1;
      for (const g of this.ghosts) g.destroy();
      this.ghosts = [];
    }

    const previous = this.actors;
    this.actors = [];
    const enter = (unit: Unit, look: Look, key: string, [x, dy]: [number, number]) => {
      const old = previous.findIndex((a) => a.key === key && unit.side === 'hero');
      let actor: Actor;
      if (old >= 0) {
        [actor] = previous.splice(old, 1);
        actor.unit = unit;
        actor.dash += actor.homeX - x; // desliza até a nova posição
      } else {
        actor = new Actor(unit, look, key, this.tex);
        if (unit.side === 'hero' && !first) actor.dissolve = 1;
        this.actorsLayer.addChild(actor.root);
      }
      actor.pending = 0;
      actor.homeX = x;
      actor.y = GROUND_Y + dy;
      actor.shownHp = 1;
      this.actors.push(actor);
    };
    battle.heroes.forEach((u, i) => enter(u, heroLook(save, u.hero!), u.sprite, HERO_SLOTS[i]));
    this.restyle();
    battle.enemies.forEach((u, i) => enter(u, lookFor(u.sprite), `e${u.uid}`, u.boss ? BOSS_SLOT : ENEMY_SLOTS[i]));
    for (const a of previous) { a.pending = 0; this.ghosts.push(a); }
  }

  /** Reflete talentos e equipamentos recém-trocados nos heróis em cena. */
  restyle() {
    const { save } = this.game;
    for (const a of this.actors) {
      if (!a.unit.hero) continue;
      const key = lookKey(save, a.unit.hero);
      if (a.styled !== key) a.restyle(heroLook(save, a.unit.hero), key);
    }
  }

  /** Coluna de luz na cor da raridade sobre o último inimigo caído. */
  private loot(item: Item) {
    const from = this.actors.filter((a) => a.unit.side === 'enemy');
    const actor = from[Math.floor(Math.random() * from.length)];
    if (!actor) return;
    const { x, y } = actor, color = itemColor(item), wide = 2 + item.rarity * 1.5;
    this.later(0.35, () => {
      this.effect(1.3 + item.rarity * 0.25, (g, p) => {
        const w = wide * (1 - p) * (1 + Math.sin(p * 40) * 0.12), a = Math.min(1, p * 8) * (1 - p);
        const h = 60 + item.rarity * 40;
        for (let i = 0; i < 6; i++) g.rect(x - w, y - (h * (i + 1)) / 6, w * 2, h / 6).fill({ color, alpha: a * 0.7 * (1 - i / 6) });
        g.rect(x - w * 0.35, y - h * 0.8, w * 0.7, h * 0.8).fill({ color: 0xffffff, alpha: a * 0.5 });
      });
      this.ring(x, y, 3, 16 + item.rarity * 7, color, 0.7);
      this.burst(x, y - 6, 6 + item.rarity * 8, [color, 0xffffff], 70, { gravity: -30, life: 1 });
      this.say(itemName(item), x, y - 46, color, 26 + item.rarity * 2, 14);
    });
  }

  // ---------- Quadro ----------

  private update(real: number) {
    this.sync();
    if (this.freeze > 0) { this.freeze -= real; return; }
    const dt = real;
    this.time += dt;
    const battle = this.battle!;

    const due = this.timers.filter((t) => t.at <= this.time);
    this.timers = this.timers.filter((t) => t.at > this.time);
    for (const t of due) t.run();

    // Marcha: o mundo anda e os inimigos chegam junto com o chão.
    const total = BALANCE.marchSeconds * 0.94;
    const place = (t: number) => { const u = clamp(t / total); return MARCH * (1 - (1 - u) ** 1.7); };
    const before = place(this.march);
    this.march += dt;
    const moved = place(this.march) - before;
    this.scroll += moved;
    const ahead = MARCH - place(this.march);
    const pace = clamp(moved / dt / 75);
    this.veil += ((ahead > 25 ? 1 : 0) - this.veil) * Math.min(1, dt * 4);

    this.moveScene(dt, moved);
    this.moveParticles(dt, moved);

    const started = performance.now();
    this.frame++;
    // Em aparelhos lentos, os atores se revezam: a pose muda menos vezes, o movimento segue liso.
    const every = this.drawCost > 14 ? 3 : this.drawCost > 7 ? 2 : 1;
    for (const [i, a] of this.actors.entries()) {
      const slot = a.homeX;
      a.walk = a.unit.side === 'hero' ? pace : 0;
      const dead = a.unit.hp <= 0 && a.pending <= 0;
      const was = a.dissolve;
      a.dissolve = clamp(a.dissolve + dt * (dead ? 1.3 : -2));
      if (dead && was < 1) this.burst(a.x + rand(-9, 9) * a.look.scale, a.y - rand(0, a.height), a.unit.boss ? 5 : 2, [a.look.glow, 0xffffff, 0x9a8a80], 26, { gravity: -46, life: rand(0.5, 1.3) });
      if (a.unit.side === 'enemy') a.homeX = slot + ahead;
      a.update(dt, this.time, this.scene, (this.frame + i) % every === 0);
      a.homeX = slot;
      a.shownHp += (a.unit.hp / a.unit.maxHp - a.shownHp) * Math.min(1, dt * 6);
      a.root.visible = a.dissolve < 1;
    }
    this.drawCost += ((performance.now() - started) * every - this.drawCost) * 0.05;
    this.ghosts = this.ghosts.filter((a) => {
      a.homeX -= moved;
      a.dissolve = clamp(a.dissolve + dt * 1.6);
      a.update(dt, this.time, this.scene);
      if (a.dissolve < 1) return true;
      a.destroy();
      return false;
    });

    this.shapes.clear();
    for (const a of this.actors) {
      const { relic, runes, flare } = a.look;
      if (a.unit.hp <= 0) continue;
      if (relic?.ring) {
        // Selo lendário no chão, girando
        const r = 19, spin = this.time * 0.7;
        this.shapes.ellipse(a.x, a.y, r, r * 0.3).stroke({ color: relic.color, width: 0.7, alpha: 0.7 });
        for (let i = 0; i < 6; i++) { const v = spin + (i * Math.PI) / 3; this.shapes.rect(snap(a.x + Math.cos(v) * r) - 1, snap(a.y + Math.sin(v) * r * 0.3) - 0.5, 2, 1).fill({ color: relic.color, alpha: 0.95 }); }
      }
      if (runes && flare !== undefined && Math.random() < dt * 9) { const [x, y] = a.tip; this.spawn({ x: x + rand(-5, 5), y: y + rand(-5, 5), vy: rand(-22, -8), life: rand(0.4, 0.9), wobble: 8 }, flare); }
    }
    this.effects = this.effects.filter((e) => {
      e.time += dt;
      if (e.time >= e.duration) return false;
      e.draw(this.shapes, e.time / e.duration);
      return true;
    });

    this.drawBars(ahead < 60);
    this.floats = this.floats.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) { f.text.destroy(); return false; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy *= 1 - dt * 2.2;
      f.text.position.set(...this.toScreen(f.x, f.y));
      const age = f.max - f.life;
      f.text.scale.set(age < 0.09 ? 0.6 + age * 9 : Math.max(1, 1.41 - (age - 0.09) * 4));
      f.text.alpha = Math.min(1, f.life * 4);
      return true;
    });

    const fading = battle.phase === 'defeat' && battle.time > 1.5;
    this.fade = clamp(this.fade + dt * (fading ? 1.8 : -1.1));
    this.pain = Math.max(0, this.pain - dt * 0.9);
    Object.assign(this.grade.u, { uTime: this.time % 1000, uHeat: this.calm ? 0 : this.scene.heat, uPain: this.pain, uFade: this.fade });
  }

  private drawBars(visible: boolean) {
    const g = this.bars.clear();
    if (!visible) return;
    for (const a of this.actors) {
      const u = a.unit;
      if (u.hp <= 0 || a.dissolve > 0.5) continue;
      const [sx, sy] = this.toScreen(a.x, a.y - a.height);
      const w = u.boss ? 0 : 30, x = snap(sx / SCALE - w / 2), y = snap(sy / SCALE - 5);
      if (!u.boss) {
        g.rect(x - 1, y - 1, w + 2, 4).fill(0x08060a);
        g.rect(x, y, w * a.shownHp, 2).fill(0xd8c090);
        g.rect(x, y, w * Math.min(a.shownHp, u.hp / u.maxHp), 2).fill(u.side === 'hero' ? 0x9c2f2b : 0x7c6a58);
        if (u.shield > 0) g.rect(x, y - 1, w * Math.min(1, u.shield / u.maxHp), 1).fill(0xb8d0f0);
      }
      u.statuses.slice(0, 7).forEach((s, i) => {
        g.rect(sx / SCALE - Math.min(7, u.statuses.length) * 2 + i * 4, y - 5, 3, 3).fill(STATUS[s.kind].color);
      });
    }
  }
}
