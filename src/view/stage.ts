// Palco em PixiJS: mostra a simulação, mas nunca a altera.
import { Application, BitmapText, Container, Filter, Sprite, Texture, TilingSprite } from 'pixi.js';
import 'pixi.js/unsafe-eval';
import { GROUND_Y, TILE, VIEW_H, VIEW_W, buildScene, type Layer, type Scene } from '../art/scenery';
import { deathOf, leaps, movesOf, stabs, type Death, type Gesture } from '../art/moves';
import { heroLook, itemColor, lookKey } from '../art/dress';
import { vary } from '../art/variants';
import { Figure, REST, isRanged, lookFor, type Look, type Pose } from '../art/figures';
import { mix } from '../art/pix';
import { BALANCE, ELITES, STATUS, ULTIMATE, type HeroId, type Scenery, type SkillFx, type StatusKind, type Trigger } from '../data';
import { placeOf, type Battle, type Game, type GameEvent, type Unit } from '../engine';
import { castOf, hitOf, type SfxName } from '../audio/samples';
import type { Cue } from '../audio/sound';
import { compact } from '../format';
import { LEGENDARY, itemName, type Item } from '../gear';
import { Ambience } from './ambience';
import { ENTRANCES, STANDING } from './entrances';
import { DOWNFALL, Effects, FX, SCALE, clamp, paletteOf, pick, rand, smooth, snap, type Caster, type Palette, type Particle } from './effects';
import { AuraFilter, Ink } from './ink';
import { TEXT, installLetters, letters } from './letters';
import { FigureLight, FinishFilter } from './light';
import { FogFilter, RainFilter } from './shaders';
import type { Feel } from '../mixer';
import { FlashLimit, Shake } from './impact';
import { Pane } from './pane';
import { WaterFilter } from './water';
import { makeTextures, pixelTexture, type Textures } from './textures';

const HERO_SLOTS: [number, number][] = [[178, 18], [139, 30], [101, 15], [64, 26]];
const ENEMY_SLOTS: [number, number][] = [[290, 19], [330, 31], [370, 15], [410, 27]];
const BOSS_SLOT: [number, number] = [338, 30];
/** Distância percorrida entre um combate e outro. */
const MARCH = 230;
const ATTACK_TIME = 0.66;
const CAST_TIME = 0.8;

interface Floating {
  text: BitmapText; key: string; amount: number; x: number; y: number; vy: number; life: number; max: number; age: number; w: number; h: number;
  /** Quanto ainda falta subir para dar lugar a um texto mais novo. */
  push: number;
}

/** Cada inimigo comum nasce diferente; os elites são um pouco maiores. */
const lookOf = (u: Unit): Look => {
  const look = vary(u.sprite, lookFor(u.sprite), Math.random());
  return u.elite ? { ...look, scale: look.scale * (u.elite === 'colossal' ? 1.2 : 1.08) } : look;
};

/** O corpo acompanha a magia: quem corta desce a lâmina, quem lança estende a mão, quem abençoa a ergue. */
const gestureOf = (kind: SkillFx, foes: number): Gesture =>
  !foes || kind === 'holy' ? 'raise' : kind === 'blade' || kind === 'blood' || kind === 'bone' || foes > 1 ? 'slam' : 'thrust';

class Actor implements Caster {
  readonly root = new Container();
  readonly figure: Figure;
  readonly texture: Texture;
  readonly body: Sprite;
  private readonly flash: Sprite;
  private readonly mirror: Sprite;
  private readonly glow: Sprite;
  private readonly shadow: Sprite;
  private readonly echoes: Sprite[];
  private readonly lags = [0, 0];
  private halo?: { sprite: Sprite; filter: AuraFilter };
  /** Caminho da ponta da arma: ângulo e distância a partir do ombro. */
  private trail: { a: number; r: number; at: number }[] = [];
  readonly label?: BitmapText;
  x = 0; y = 0;
  homeX = 0;
  dash = 0; dashTo = 0;
  attack = -1; cast = -1; hit = 0; dissolve = 0; walk = 0;
  /** Fúria da segunda fase, de 0 a 1. */
  rage = 0; raging = false;
  /** Vida mostrada na barra e o rastro claro que a segue. */
  bar = 1; shownHp = 1;
  pending = 0;
  /** Já caiu nesta luta; `downed` segura no chão quem está sendo reerguido. */
  fallen = false; downed = 0;
  /** Quanto o corpo já caiu, de 0 a 1, e de que jeito. */
  down = 0; death: Death = 'kneel';
  /** O último golpe sofrido foi crítico. */
  hurled = false;
  /** Golpe da vez, gesto da conjuração e reação ao último ferimento. */
  move = Math.floor(Math.random() * 3); gesture: Gesture = 'raise'; doubled = false;
  /** Altura fora do chão e pixels debaixo dele (entradas, almas que sobem). */
  lift = 0; sink = 0;
  /** Empurrão de quem foi arremessado. */
  private shove = 0;
  readonly offset = Math.random() * 10;
  private readonly thrown: Sprite;
  readonly facing: 1 | -1;

  styled = '';

  constructor(public unit: Unit, look: Look, readonly key: string, tex: Textures, halo: Texture, flares: Container, mirrors: Container) {
    this.facing = unit.side === 'hero' ? 1 : -1;
    this.figure = new Figure(look, this.facing < 0);
    this.texture = pixelTexture(this.figure.draw(REST));
    this.shadow = new Sprite({ texture: tex.shadow, anchor: 0.5, tint: 0x000000 });
    this.shadow.setSize(44 * look.scale * (look.kind === 'beast' ? 1.25 : 1), 9 * look.scale);
    this.mirror = this.copy();
    this.mirror.scale.y = -0.55;
    this.echoes = [this.copy(), this.copy()];
    this.body = this.copy();
    this.flash = this.copy();
    this.flash.blendMode = 'add';
    this.glow = new Sprite({ texture: halo, anchor: 0.5, tint: look.glow, blendMode: 'add' });
    this.thrown = this.copy();
    this.thrown.tint = 0x05040a;
    this.root.addChild(this.shadow, this.thrown, ...this.echoes, this.body, this.flash);
    flares.addChild(this.glow);
    mirrors.addChild(this.mirror);
    if (unit.elite) {
      const { name, color } = ELITES[unit.elite];
      this.addHalo(color);
      this.label = new BitmapText({ text: name, anchor: 0.5, style: TEXT });
      this.label.tint = paletteOf(color)[1];
    }
  }

  private copy() {
    const s = new Sprite(this.texture);
    s.anchor.set(this.figure.ox / this.figure.pix.w, this.figure.oy / this.figure.pix.h);
    s.scale.x = this.facing;
    return s;
  }
  private addHalo(color: number) {
    const sprite = this.copy(), filter = new AuraFilter(color);
    sprite.filters = [filter];
    this.root.addChildAt(sprite, 2);
    this.halo = { sprite, filter };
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
  get size() { return Math.sqrt(this.look.scale); }
  get tip(): [number, number] {
    const [tx, ty] = this.figure.tip;
    return [this.x + (tx - this.figure.ox) * this.facing, this.y + ty - this.figure.oy - this.air];
  }
  /** Distância do chão neste quadro: salto do golpe mais a da cena. */
  get air() { return this.figure.hop + this.lift; }
  /** Cores dos golpes comuns. */
  get palette(): Palette {
    const { flare, glow } = this.look;
    return flare !== undefined ? paletteOf(flare) : this.ranged || this.rage > 0.5 ? paletteOf(glow) : FX.blade;
  }
  get blow() {
    const { kind, weapon } = this.look;
    return kind === 'beast' || weapon === 'claws' ? 'claw' : weapon === 'spear' || stabs(weapon, this.move) ? 'pierce' : weapon === 'sword' ? 'blade' : 'heavy';
  }
  enrage() {
    this.raging = true;
    if (!this.halo) this.addHalo(this.look.glow);
  }

  /** Passa ao golpe seguinte: heróis encadeiam em ordem, inimigos variam. */
  next() {
    const n = this.look.kind === 'beast' ? 3 : movesOf(this.look.weapon).length;
    this.move = (this.move + (this.unit.side === 'hero' || Math.random() < 0.6 ? 1 : 2)) % n;
  }
  get leaping() { return this.look.kind === 'beast' ? this.move === 2 : leaps(this.look.weapon, this.move); }
  /** Almas não têm corpo para cair: sobem e se apagam. */
  get spirit() { return !!this.look.floats && !this.unit.boss && !this.unit.hero; }

  /** O corpo cede antes de virar cinza; quem volta se refaz e depois se levanta. */
  settle(dt: number, dead: boolean, hold: boolean) {
    const boss = this.unit.boss, time = boss ? DOWNFALL : 0.4;
    if (dead) {
      if (this.spirit) { this.lift += dt * 46; this.dissolve = clamp(this.dissolve + dt * 1.5); return; }
      this.down = Math.min(1, this.down + dt / time);
      if (this.death === 'back' && !boss) this.shove += (-16 * this.facing - this.shove) * Math.min(1, dt * 9);
      if (this.down < 1) return;
      if (this.unit.sprite === 'bossWitch') this.sink += dt * this.height * 0.6;
      this.dissolve = hold ? Math.min(0.5, this.dissolve + dt * 1.6) : clamp(this.dissolve + dt * (boss ? 0.95 : 1.7));
      return;
    }
    this.dissolve = clamp(this.dissolve - dt * 2);
    if (this.dissolve < 0.35) { this.down = Math.max(0, this.down - dt / 0.4); this.shove *= Math.max(0, 1 - dt * 8); }
  }

  /** `redraw` falso só move o ator, sem refazer a pose. */
  update(dt: number, time: number, scene: Scene, redraw: boolean, fx: Effects, volume: boolean, sunX: number, wet = false) {
    this.figure.rim = scene.light.color;
    if (this.attack >= 0) { this.attack += dt / ATTACK_TIME; if (this.attack >= 1) this.attack = -1; }
    if (this.cast >= 0) { this.cast += dt / CAST_TIME; if (this.cast >= 1) this.cast = -1; }
    this.hit = Math.max(0, this.hit - dt * 4.5);
    if (this.raging) this.rage += (1 - this.rage) * Math.min(1, dt * 2.6);
    const a = this.attack;
    const goal = a < 0 || this.ranged ? 0 : a < 0.12 ? 0 : a < 0.62 ? this.dashTo : this.dashTo * (1 - smooth((a - 0.62) / 0.38));
    this.dash += (goal - this.dash) * Math.min(1, dt * 17);
    this.x = this.homeX + this.dash + this.shove;

    const stunned = this.unit.statuses.some((s) => s.kind === 'stun');
    const pose: Pose = {
      time: stunned ? this.offset : time + this.offset, walk: Math.max(this.walk, clamp(Math.abs(goal - this.dash) / 30)),
      attack: this.attack, cast: this.cast, hit: smooth(this.hit), dissolve: this.dissolve, rage: this.rage,
      fall: this.down, death: this.death, move: this.move, gesture: this.gesture, doubled: this.doubled, sink: this.sink,
    };
    if (redraw) {
      this.figure.draw(pose);
      this.texture.source.update();
    }

    this.root.position.set(snap(this.x), snap(this.y));
    this.root.zIndex = this.y;
    // No ar, o corpo sobe e a sombra fica, menor e mais fraca.
    const air = snap(this.air), high = 1 / (1 + air / 60);
    this.body.y = this.flash.y = -air;
    this.mirror.position.set(this.root.x, this.root.y + air * 0.55);
    this.mirror.visible = this.root.visible;
    if (this.halo) this.halo.sprite.y = -air;
    this.body.tint = scene.tint;
    // O mesmo recorte serve ao clarão do golpe e à luz das magias próximas.
    const struck = this.hit > 0.55, lit = struck ? null : volume ? DARK : fx.lightAt(this.x, this.y - this.height * 0.5);
    this.flash.tint = lit ? lit.color : 0xffffff;
    this.flash.alpha = lit ? lit.power * 0.6 : 0.75;
    this.flash.visible = this.flash.alpha > 0.02;
    const [tx, ty] = this.figure.tip;
    const pulse = 0.85 + Math.sin(time * 9 + this.offset) * 0.1 + (this.cast >= 0 ? Math.sin(this.cast * Math.PI) * 1.6 : 0) + this.rage * 0.4;
    this.glow.position.set(this.root.x + (tx - this.figure.ox) * this.facing, this.root.y + ty - this.figure.oy - air);
    this.glow.visible = this.root.visible;
    this.glow.scale.set(0.21 * pulse * this.size);
    this.glow.alpha = (this.ranged || this.cast >= 0 ? 0.6 : this.look.flare !== undefined ? 0.5 : 0.22) * (1 - this.dissolve);
    const buried = this.sink > this.height ? 0 : 1;
    this.shadow.alpha = 0.55 * (1 - this.dissolve) * high * buried;
    // O astro fica ao fundo: a sombra cai para a frente e se abre para longe dele.
    const lean = Math.max(-1.05, Math.min(1.05, (this.x - sunX) / 190));
    this.thrown.skew.x = lean;
    this.thrown.scale.y = -0.42 / Math.cos(lean);
    this.thrown.position.set(Math.tan(lean) * 0.42 * air, 0.42 * air);
    this.thrown.alpha = (wet ? 0.4 : 1) * high * (0.3 + 0.45 * scene.light.strength) * (1 - this.dissolve);

    // Rastros do avanço
    this.echoes.forEach((e, i) => {
      this.lags[i] += (this.dash - this.lags[i]) * Math.min(1, dt * [15, 8][i]);
      const gap = this.lags[i] - this.dash;
      e.visible = !fx.calm && Math.abs(gap) > 3;
      e.position.set(snap(gap), -air);
      e.alpha = clamp(Math.abs(gap) / 45) * [0.42, 0.26][i];
      e.tint = scene.tint;
    });
    if (this.halo) {
      const { sprite, filter } = this.halo;
      sprite.visible = this.dissolve < 0.4;
      filter.u.uTime = time % 500 + this.offset;
      filter.u.uSize = SCALE * 1.08;
      filter.u.uPower = this.unit.elite ? 0.3 + Math.sin(time * 2.6 + this.offset) * 0.1 : this.rage * (0.9 + Math.sin(time * 5) * 0.1);
    }

    // Só o trecho do golpe em que a lâmina corre deixa rastro.
    if (redraw && !this.ranged && this.attack > 0.2 && this.attack < 0.62) {
      const dx = tx - this.figure.ox, dy = ty - this.figure.oy - air + this.height * 0.6;
      this.trail.push({ a: Math.atan2(dy, dx), r: Math.hypot(dx, dy) + 4 * this.look.scale, at: time });
    }
    if (this.trail.length) this.sweep(time, fx.ink);
  }

  /** Fita deixada pela arma; liga as amostras por arcos em volta do ombro. */
  private sweep(time: number, ink: Ink) {
    const keep = 0.17;
    this.trail = this.trail.filter((s) => time - s.at < keep);
    const { trail, facing } = this, cx = this.x, cy = this.y - this.height * 0.6, pal = this.palette, tones = [pal[3], pal[2], pal[0]];
    for (let l = 0; l < 3; l++) for (let i = 1; i < trail.length; i++) {
      const p = trail[i - 1], q = trail[i];
      let turn = q.a - p.a;
      if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
      const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.22));
      let last: number[] | undefined;
      for (let k = 0; k <= steps; k++) {
        const u = k / steps, a = p.a + turn * u, r = p.r + (q.r - p.r) * u, fresh = clamp(1 - (time - (p.at + (q.at - p.at) * u)) / keep);
        const inner = r * (1 - 0.36 * fresh ** 1.4 * [1, 0.55, 0.16][l]), c = Math.cos(a) * facing, s = Math.sin(a);
        const now = [cx + c * r, cy + s * r, cx + c * inner, cy + s * inner, fresh];
        if (last) ink.quad(last[0], last[1], now[0], now[1], now[2], now[3], last[2], last[3], tones[l], fresh * [0.6, 0.85, 1.2][l]);
        last = now;
      }
    }
  }

  /** Um ponto qualquer do corpo que ainda não virou cinza, com a sua cor. */
  speck(): { x: number; y: number; color: number } | null {
    const { data, w, h } = this.figure.pix;
    for (let i = 0; i < 14; i++) {
      const px = Math.floor(rand(w * 0.2, w * 0.8)), py = Math.floor(rand(h * (0.25 + this.dissolve * 0.3), h)), c = data[py * w + px];
      if (c >>> 24) return { x: this.x + (px - this.figure.ox) * this.facing, y: this.y + py - this.figure.oy - this.air, color: ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255) };
    }
    return null;
  }

  destroy() {
    this.root.destroy({ children: true });
    this.glow.destroy();
    this.mirror.destroy();
    this.halo?.filter.destroy();
    this.label?.destroy();
    this.texture.destroy(true);
  }
}

const DARK = { color: 0, power: 0 };
/** Quanto o chão de cada lugar espelha a luz. */
const WET: Record<Scenery, number> = { ramparts: 1.3, swamp: 1.7, cathedral: 1.9, abyss: 0.9, frost: 1.2, grove: 1, crypt: 1.3, altar: 0.7 };


// Cada filtro trabalha na densidade da tela. Com o padrão do Pixi (fixo em 1), uma cena a 2/3 sai recortada.
Filter.defaultOptions.resolution = 'inherit';

export class Stage {
  private readonly tex = makeTextures();
  private readonly camera = new Container();
  private readonly backdrop = new Container();
  private readonly foreground = new Container();
  private readonly actorsLayer = new Container({ sortableChildren: true });
  /** Escurece o cenário nos grandes momentos; o clarão cobre tudo por um instante. */
  private readonly shade = new Sprite({ texture: Texture.WHITE, tint: 0x04030a, alpha: 0 });
  private readonly glare = new Sprite({ texture: Texture.WHITE, blendMode: 'add', alpha: 0 });
  private readonly hud = new Ink();
  private readonly texts = new Container();
  private readonly fogs = [new FogFilter(1.3), new FogFilter(7.1), new FogFilter(3.7)];
  private readonly grade = new FinishFilter();
  private readonly figures = new FigureLight();
  private readonly rain = new RainFilter();
  private readonly mists = this.fogs.map((f) => new Pane(f, VIEW_W, VIEW_H));
  private readonly drizzle = new Pane(this.rain, VIEW_W, VIEW_H);
  /** Quais névoas esta cena usa. */
  private foggy: number[] = [];
  private hazy = false;
  /** Clarões das armas: somam luz por cima das figuras, fora do volume delas. */
  private readonly flares = new Container();
  private readonly water = new WaterFilter();
  /** Reflexos dos personagens: soltos no chão seco, ou entregues à água, que os ondula. */
  private readonly mirrors = new Container();
  /** Onde há água nesta cena, um byte por pixel. */
  private wet?: Uint8ClampedArray;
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
  private floats: Floating[] = [];
  private readonly spare: BitmapText[] = [];
  /** Atraso visual do golpe em curso de cada unidade. */
  private readonly impact = new Map<number, number>();
  /** Última reação anunciada por unidade, para não repetir o nome sem parar. */
  private readonly announced = new Map<number, { name: string; at: number }>();
  /** Muda a cada combate: o que ficou do anterior não mexe no atual. */
  private epoch = 0;
  private arrived = true;

  private time = 0;
  private scroll = 0;
  private march = 0;
  private zoom = 1.08;
  private readonly shake = new Shake();
  private readonly flashes = new FlashLimit();
  /** Escolhas do jogador: 0 a 1. */
  private feel: Feel = { shake: 1, flash: 1 };
  private kick = 0;
  private push = { x: VIEW_W / 2, amount: 0 };
  private dusk = { alpha: 0, goal: 0, left: 0 };
  private pain = 0;
  private fade = 1;
  private freeze = 0;
  private lastFreeze = 0;
  /** Relógio de parede da cena, que não para no congelamento. */
  private clock = 0;
  private barsOn = false;
  /** Segundos restantes de câmera lenta. */
  private slow = 0;
  private veil = 1;
  private frame = 0;
  /** Média móvel, em ms, de quanto custaria redesenhar todos os atores num quadro. */
  private drawCost = 0;
  private readonly sun = { x: 0, y: 0 };
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private readonly fx = new Effects({
    jolt: (power, dx = 0) => { this.shake.hit(power * 0.6); if (dx) this.kick = dx * 1.4; },
    dim: (alpha, seconds) => { this.dusk.goal = Math.max(this.dusk.left > 0 ? this.dusk.goal : 0, alpha); this.dusk.left = Math.max(this.dusk.left, seconds); },
    stop: (seconds) => this.stop(seconds, true),
    flash: (color, alpha) => { this.glare.tint = color; this.glare.alpha = Math.max(this.glare.alpha, this.flashes.allow(alpha * 0.75 * this.feel.flash, this.clock)); },
    focus: (x, amount) => { this.push = { x, amount: Math.max(this.push.amount, amount) }; },
  }, this.calm);

  private constructor(private readonly app: Application, private readonly game: Game) {
    const root = new Container({ scale: SCALE });
    const world = new Container();
    for (const s of [this.shade, this.glare]) { s.position.set(-40, -40); s.setSize(VIEW_W + 80, VIEW_H + 80); }
    this.camera.addChild(this.backdrop, this.shade, this.fx.back, this.actorsLayer, this.flares, this.fx.front, this.foreground, this.glare);
    world.addChild(this.camera);
    this.backdrop.filterArea = app.screen;
    world.filters = [this.grade];
    world.filterArea = app.screen;
    this.applyQuality(2);
    root.addChild(world, this.hud.mesh);
    app.stage.addChild(root, this.texts);

    addEventListener('pointermove', (e) => {
      this.pointer.tx = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.ty = clamp(e.clientY / innerHeight) * 2 - 1;
    });
    new ResizeObserver(([e]) => { if (e.contentRect.width) { this.shownWidth = e.contentRect.width; this.resized = true; } }).observe(app.canvas);
    // Monitores de 120 ou 144 Hz não precisam refazer a cena a cada quadro.
    app.ticker.maxFPS = 80;
    app.ticker.add((ticker) => this.update(Math.min(0.25, ticker.elapsedMS / 1000)));
  }

  static async create(host: HTMLElement, game: Game): Promise<Stage> {
    const probe = document.createElement('canvas');
    if (!probe.getContext('webgl2') && !probe.getContext('webgl')) throw new Error('WebGL indisponível');
    const app = new Application();
    await app.init({ width: VIEW_W * SCALE, height: VIEW_H * SCALE, preference: 'webgl', background: 0x050407, antialias: false });
    app.canvas.setAttribute('role', 'img');
    app.canvas.setAttribute('aria-label', 'Cena do combate');
    host.prepend(app.canvas);
    await installLetters();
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
    this.water.fill(Texture.EMPTY);
    for (const t of this.layerTextures.values()) t.destroy(true);
    this.layerTextures.clear();
    const scene = this.scene = buildScene(id, cycle);
    this.layers = [];
    this.foggy = [];
    this.hazy = false;
    this.scroll = 0;
    const rgb = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    this.grade.u.uShadow.set(rgb(scene.grade.shadow));
    this.grade.u.uLight.set(rgb(scene.grade.light));

    const sky = new Sprite(this.layerTexture(scene.sky));
    sky.x = -20;
    this.backdrop.addChild(sky);

    const { light } = scene;
    const color = light.color;
    const rays = new Sprite({ texture: this.tex.rays, anchor: 0.5, tint: color, blendMode: 'add', alpha: light.rays * light.strength * 0.55, scale: 1.7 });
    const glow = new Sprite({ texture: this.tex.halo, anchor: 0.5, tint: color, blendMode: 'add', scale: light.radius / 13 });
    const orb = new Sprite({ texture: this.layerTexture(scene.orb), anchor: 0.5 });
    this.halo = { glow, rays, orb };
    this.ambience.begin(scene);
    this.ambience.addStorm(this.backdrop);

    const fog = (index: number, parent: Container) => {
      const filter = this.fogs[index];
      const c = scene.fog.color;
      filter.u.uColor.set(rgb(c));
      this.foggy.push(index);
      parent.addChild(new Sprite(this.mists[index].target));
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
    if (id === 'swamp') {
      const quad = new Sprite(this.drizzle.target);
      quad.visible = this.quality > 0;
      this.shower = quad;
      this.foreground.addChild(quad);
    }
    this.figures.u.uSunColor.set(rgb(scene.light.color));
    this.figures.u.uShade.set(rgb(scene.grade.shadow));
    this.grade.u.uWet = WET[id];
    scene.front.forEach((l) => add(l, true));
    this.wet = undefined;
    if (scene.water) {
      const { mask, deep, wave, stretch } = scene.water;
      this.water.fill(this.layerTexture(mask));
      Object.assign(this.water.u, { uWave: wave, uStretch: stretch });
      this.water.u.uDeep.set(rgb(deep));
      this.water.u.uLight.set(rgb(scene.light.color));
      if (wave > 0) this.wet = mask.getContext('2d')!.getImageData(0, 0, mask.width, mask.height).data;
    }
    this.layWater();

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

    Object.assign(this.rain.u, { uTime: this.calm ? 0 : this.time % 600, uScroll: this.scroll });
    // Parada, a névoa anda devagar: basta refazer uma por quadro. Na marcha, todas acompanham o chão.
    const { renderer } = this.app;
    this.foggy.forEach((f, i) => { if (moved > 0.01 || !this.hazy || this.frame % this.foggy.length === i) this.mists[f].paint(renderer); });
    this.hazy = true;
    if (this.shower?.visible && !this.shower.destroyed) this.drizzle.paint(renderer);
    this.sun.x = lx;
    this.sun.y = ly;

    const target = this.battle?.phase === 'fight' ? 1.09 : 1.05;
    this.zoom += (target - this.zoom) * Math.min(1, dt * 1.6);
  }

  /** Com água na cena os reflexos passam por ela; sem água, ou no modo leve, são só um espelho fraco no chão. */
  private layWater() {
    const on = this.quality > 0 && !!this.scene?.water, { mirrors } = this;
    this.backdrop.filters = on ? [this.water] : [];
    mirrors.alpha = on ? 1 : 0.13;
    if (on) mirrors.removeFromParent(); else this.camera.addChildAt(mirrors, this.camera.getChildIndex(this.actorsLayer));
  }

  private get groundOffset() { return 20 - this.layers.find((l) => l.layer.depth === 1)!.sprite.tilePosition.x; }

  private isWet(x: number, y: number) {
    const { wet } = this, row = Math.round(y) - GROUND_Y;
    if (!wet || row < 0 || row >= VIEW_H - GROUND_Y) return false;
    const col = ((Math.round(x + this.groundOffset) % TILE) + TILE) % TILE;
    return wet[(row * TILE + col) * 4] > 30;
  }

  /** Um pé, um corpo ou um pingo na água: anel, e gotas quando o choque é forte. */
  private splash(x: number, y: number, power: number) {
    if (!this.quality || !this.isWet(x, y)) return;
    this.water.ring(x, y, Math.min(1, power));
    const drop = this.scene.light.color;
    for (let i = Math.round(power * 7 - 2); i > 0; i--) this.spawn({ x: x + rand(-5, 5) * power, y: y - 1, vx: rand(-26, 26) * power, vy: rand(-62, -24) * Math.min(1.5, power), gravity: 190, floor: y + 2, life: rand(0.25, 0.55), size: 1 }, drop);
  }

  private flowWater(dt: number, moved: number, pace: number) {
    const { water, camera, scene } = this;
    if (!this.backdrop.filters?.length) return;
    if (!this.calm) {
      for (const a of this.actors) {
        if (a.dissolve > 0.3 || a.look.floats || a.air > 3) continue;
        // Andando, cada passo marca; parado, o peso ainda mexe a água de leve.
        const walking = a.unit.side === 'hero' ? pace : 0;
        if (Math.random() < dt * (walking > 0.15 ? 3.2 : 0.35)) this.splash(a.x + rand(-7, 7) * a.size, a.y + rand(-1, 2), walking > 0.15 ? 0.7 * a.size : 0.4);
      }
      if (scene.water!.rain && Math.random() < dt * 5) this.splash(rand(0, VIEW_W), rand(GROUND_Y + 4, VIEW_H), 0.4);
    }
    water.flow(dt, moved);
    Object.assign(water.u, { uTime: this.calm ? 0 : this.time % 1000, uScroll: this.groundOffset, uSunX: this.sun.x });
    if (this.frame % 2 === 0 || moved > 0.01) water.paint(this.app.renderer);
    water.u.uCam.set([camera.x, camera.y, camera.scale.x]);
    this.app.renderer.render({ container: this.mirrors, target: water.figures, clear: true, clearColor: [0, 0, 0, 0] });
  }

  /** Única dona da câmera: aproximação, tremor e empurrões, em tempo real. */
  private aim(real: number) {
    const { camera, push, shake, feel } = this;
    push.amount *= Math.max(0, 1 - real * 1.9);
    this.kick *= Math.max(0, 1 - real * 11);
    shake.update(real, feel.shake);
    const k = push.amount * feel.shake;
    camera.pivot.set(VIEW_W / 2, GROUND_Y);
    camera.scale.set(this.zoom * (1 + k));
    camera.position.set(VIEW_W / 2 + snap(shake.x - (push.x - VIEW_W / 2) * k * 1.1 + this.kick * feel.shake), GROUND_Y + 1 + snap(shake.y));
  }

  setFeel(feel: Feel) { this.feel = feel; this.ambience.flare = feel.flash; }

  /** O herói subiu de nível: coluna de luz, anel e o número novo sobre a cabeça. */
  levelUp(id: HeroId, level: number) {
    const a = this.actors.find((o) => o.unit.hero === id), { fx } = this;
    if (!a || a.fallen) return;
    fx.ascend(a);
    a.hit = Math.max(a.hit, 0.6);
    this.say(`Nível ${level}`, a.x, this.above(a) - 4, 0xffe2a0, 27, { key: `level${id}`, rise: 12, life: 1.2 });
  }

  private toScreen(x: number, y: number): [number, number] {
    const { camera } = this, k = camera.scale.x;
    return [(camera.x + (x - VIEW_W / 2) * k) * SCALE, (camera.y + (y - GROUND_Y) * k) * SCALE];
  }

  // ---------- Partículas do ambiente ----------

  private get particles() { return this.fx.particles; }
  private spawn(p: Partial<Particle> & { x: number; y: number }, color: number, bright = true) { this.fx.spawn(p, color, bright); }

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
      case 'snow':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : -4, vx: rand(-46, -16) * depth, vy: rand(16, 34) * depth, life: rand(5, 11), size: depth > 1.2 ? 2 : 1, depth, wobble: 16 }, pick([0xffffff, 0xe0ecfa, 0xa8c0dc]), false);
        break;
      case 'leaves':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : -4, vx: rand(-20, -6) * depth, vy: rand(8, 17) * depth, life: rand(8, 16), size: depth > 0.6 ? 2 : 1, depth, wobble: 26 }, pick([0xc0303c, 0x84202c, 0xe0604c]), false);
        break;
      case 'dust':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : rand(20, 200), vx: rand(-7, 2), vy: rand(-3, 5), life: rand(5, 11), size: 1, depth, wobble: 8 }, pick([0xf0dca8, 0xb89c68, 0x786448]));
        break;
      case 'embers':
        this.spawn({ x, y: anywhere ? rand(0, VIEW_H) : VIEW_H + 3, vx: rand(-10, 12), vy: rand(-46, -16) * depth, life: rand(3, 7), size, depth, wobble: 20 }, pick(this.scene.embers ?? [0xffe090, 0xff9030, 0xe04c10]));
        break;
    }
  }

  // ---------- Textos ----------

  /** Em telas estreitas o quadro encolhe, então as letras crescem. */
  private get type() { return this.shownWidth < 680 ? 1.55 : 1; }
  private shownWidth = innerWidth;

  /** Escreve na cena. Com a mesma `key` e `amount`, golpes seguidos somam num só número. */
  private say(text: string, x: number, y: number, color: number, size: number, opt: { key?: string; amount?: number; rise?: number; life?: number; merge?: number } = {}) {
    const { key = '', amount = 0, rise = 24, life = 0.95, merge = 0 } = opt;
    const old = key ? this.floats.find((f) => f.key === key && (!merge || f.age < merge)) : undefined;
    if (old && merge) {
      old.amount += amount;
      old.text.text = text.replace(compact(amount), compact(old.amount));
      old.age = 0.03;
      old.life = Math.max(old.life, life * 0.85);
      return;
    }
    if (old) old.life = 0;
    if (this.floats.length > 26) return;
    const t = this.spare.pop() ?? new BitmapText({ text: '', anchor: 0.5, style: TEXT });
    const face = letters(text, size * this.type), real = face.fontSize;
    t.text = text;
    t.style.fontFamily = face.fontFamily;
    t.style.fontSize = real;
    t.scale.set(1);
    t.tint = color;
    t.alpha = 1;
    this.texts.addChild(t);
    const k = SCALE * this.zoom, w = t.width / k + 3, h = (real * 0.92) / k, edge = this.type > 1 ? 46 : 26;
    x = Math.max(edge + w / 2, Math.min(VIEW_W - edge - w / 2, x));
    const now: Floating = { text: t, key, amount, x, y: Math.max(this.top + 14, y), vy: -rise, life, max: life, age: 0, w, h, push: 0 };
    this.floats.push(now);
  }

  /** Textos nunca se cobrem: os mais antigos sobem para dar lugar aos novos. */
  private settle() {
    const placed: Floating[] = [], top = (f: Floating) => f.y - f.push;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      for (let tries = 0; tries < 5; tries++) {
        const p = placed.find((o) => Math.abs(f.x - o.x) < (f.w + o.w) / 2 && Math.abs(top(f) - top(o)) < (f.h + o.h) / 2 - 0.1);
        if (!p) break;
        f.push += top(f) - top(p) + (f.h + p.h) / 2;
      }
      placed.push(f);
    }
  }

  private moveTexts(dt: number) {
    this.settle();
    this.floats = this.floats.filter((f) => {
      f.life -= dt;
      f.age += dt;
      if (f.life <= 0) { f.text.removeFromParent(); this.spare.push(f.text); return false; }
      const up = Math.min(f.push, dt * 260);
      f.push -= up;
      f.y = Math.max(this.top + 9, f.y + f.vy * dt - up);
      f.vy *= Math.max(0, 1 - dt * 3);
      const [sx, sy] = this.toScreen(f.x, f.y), edge = f.text.width / 2 + (this.type > 1 ? 76 : 10);
      f.text.position.set(Math.round(Math.max(edge, Math.min(VIEW_W * SCALE - edge, sx))), Math.round(sy));
      f.text.scale.set(f.age < 0.08 ? 0.7 + f.age * 8 : Math.max(1, 1.34 - (f.age - 0.08) * 4));
      f.text.alpha = Math.min(1, f.life * 4);
      return true;
    });
  }

  /** Altura livre acima da cabeça, da barra, dos ícones e do nome. */
  private above(a: Actor) {
    if (a.unit.boss) return a.y - a.height * 0.74;
    return a.y - a.height - 16 - (a.unit.statuses.length ? 8 : 0) - (a.label ? 6 * this.type : 0);
  }

  // ---------- Eventos da simulação ----------

  private find(uid: number) { return this.actors.find((a) => a.unit.uid === uid); }

  /** Quem ouve a cena: cada som sai no instante e do lado em que a imagem acontece. */
  onCue?: (cue: Cue) => void;
  private cue(name: SfxName, x = VIEW_W / 2, gain = 1, rate = 1) { this.onCue?.({ name, pan: (x / VIEW_W - 0.5) * 1.3, gain, rate }); }

  handle(events: GameEvent[]) {
    this.sync();
    for (const e of events) {
      if (e.type === 'attack') this.onAttack(e.uid, e.target);
      else if (e.type === 'skill') this.onSkill(e);
      else if (e.type === 'damage') this.onDamage(e);
      else if (e.type === 'wrath') this.onWrath(e.uid);
      else if (e.type === 'revive') this.onRevive(e.uid);
      else if (e.type === 'loot') {
        if (!e.salvaged) this.loot(e.item);
      } else if (e.type === 'heal') {
        const target = this.find(e.uid);
        // Curas miúdas (roubo de vida) não viram número, para não poluir.
        if (target && e.amount > target.unit.maxHp * 0.05) this.fx.later(0.35, () => this.say(`+${compact(e.amount)}`, target.x, this.above(target), 0x9fe8a8, 23, { key: `heal${e.uid}`, amount: e.amount, merge: 0.4, rise: 16 }));
      }
    }
  }

  private onAttack(uid: number, targetId: number) {
    const actor = this.find(uid), target = this.find(targetId), { fx } = this;
    if (!actor || !target) return;
    actor.attack = 0;
    actor.cast = -1;
    actor.next();
    const reach = (actor.look.kind === 'beast' ? 30 : 40) * actor.look.scale, dir = actor.facing;
    actor.dashTo = (target.homeX - actor.homeX) - reach * dir;
    if (actor.dashTo * dir < 0) actor.dashTo = 0;
    const delay = actor.ranged ? 0.46 : 0.28;
    this.impact.set(uid, delay);
    const at = (): [number, number] => [target.x, target.y - target.height * 0.55];
    const { boss } = actor.unit, force = boss ? 1 : actor.unit.side === 'hero' ? 0.6 : 0.45, rate = boss ? 0.72 : actor.unit.elite === 'colossal' ? 0.82 : 1;
    if (actor.ranged) {
      const { weapon, glow, flare } = actor.look, color = flare ?? glow;
      const kind: SkillFx = weapon === 'flame' ? 'fire' : weapon === 'censer' ? 'holy' : weapon === 'bow' ? 'arrow' : ((color >> 8) & 255) > (color & 255) ? 'poison' : 'dark';
      const pal = flare !== undefined ? paletteOf(flare) : kind === 'fire' || kind === 'arrow' ? FX[kind] : paletteOf(glow);
      fx.later(0.28, () => { if (kind === 'arrow') this.cue('bow', actor.x, force, rate); });
      fx.later(delay, () => this.cue(kind === 'arrow' ? 'pierce' : 'magic', target.x, force, rate));
      fx.later(0.28, () => { if (kind === 'arrow') fx.shoot(actor.tip, at(), 0.18, pal, false); else fx.orb(kind, actor.tip, at(), 0.18, pal, 3.6 * actor.size); });
      fx.later(delay, () => fx.hit(kind === 'arrow' ? 'pierce' : 'magic', ...at(), dir, pal, target.size));
    } else fx.later(delay - 0.14, () => this.cue(actor.blow === 'heavy' ? 'heave' : 'swing', actor.x, force * 0.6, rate));
    if (!actor.ranged) fx.later(delay, () => {
      this.cue(actor.blow, target.x, force, rate);
      fx.hit(actor.blow, ...at(), dir, actor.palette, Math.max(actor.size, target.size * 0.9));
      if (target.look.armor === 'flesh' || target.look.kind === 'beast' || target.unit.hero) fx.bleed(...at(), target.y, dir, 5);
      if (actor.leaping) { fx.thud(actor.x + dir * 14, actor.y, actor.size); this.splash(actor.x + dir * 14, actor.y, actor.size); this.shake.hit(boss ? 4 : 1); if (boss) { this.cue('quake', actor.x, 0.8); fx.decal('crack', target.x, target.y, 0.9, 6, 0.7); } }
      if (actor.unit.boss) this.shake.hit(2.4);
    });
  }

  private onSkill(e: Extract<GameEvent, { type: 'skill' }>) {
    const caster = this.find(e.uid), { fx } = this, { skill } = e;
    if (!caster) return;
    const kind = skill.fx, pal = FX[kind], dir = caster.facing;
    const targets = this.actors.filter((a) => e.targets.includes(a.unit.uid));
    const foes = targets.filter((a) => a.unit.side !== caster.unit.side);
    const wrath = e.proc && caster.unit.boss && (skill as Trigger).on === 'half';
    // Reações únicas da luta (dogmas, fúrias) merecem o efeito cheio, mas sem gesto.
    const grand = e.proc && !!(skill as Trigger).once;
    const ultimate = !e.proc && skill.cooldown >= ULTIMATE;
    const level = ultimate ? 2 : !e.proc || grand ? 1 : 0;

    let delay = 0.42;
    if (e.proc) delay = wrath ? 0.34 : (caster.attack >= 0 && caster.attack < 0.4 ? Math.max(0, (this.impact.get(e.uid) ?? 0) - caster.attack * ATTACK_TIME) : 0) + 0.15;
    else {
      caster.cast = 0;
      caster.attack = -1;
      caster.gesture = ultimate ? 'ascend' : gestureOf(kind, foes.length);
      fx.gather(caster, kind, ultimate);
    }
    this.impact.set(e.uid, delay);
    if (e.proc) fx.reaction(caster, pal);
    // Reações soam ao fundo; habilidades de chefe, mais graves.
    const loud = e.proc && !grand ? 0.3 : caster.unit.side === 'hero' ? 0.75 : 0.65, deep = caster.unit.boss ? 0.76 : ultimate ? 0.86 : 1;
    if (!e.proc) this.cue(castOf(kind), caster.x, loud * 0.8, deep);
    if (foes.length && !wrath) fx.later(delay, () => this.cue(hitOf(kind), foes[0].x, loud, deep));
    if (ultimate) fx.later(delay, () => this.cue('ultimate', caster.x, 0.85));
    if (ultimate) fx.ultimate(kind, caster, foes, delay);

    foes.forEach((t, i) => {
      const at = (): [number, number] => [t.x, t.y - t.height * 0.5];
      if (!ultimate && !wrath) {
        // Algo sempre liga quem conjura a quem sofre.
        const flight = e.proc ? 0.14 : 0.2, go = delay - flight;
        if (kind === 'arrow') for (let k = 0; k < (foes.length > 1 && !e.proc ? 3 : 1); k++) fx.later(go + k * 0.04, () => fx.shoot(caster.tip, [t.x + (k ? rand(-9, 9) : 0), t.y - t.height * (0.5 + (k ? rand(-0.2, 0.2) : 0))], flight, pal, foes.length === 1 && !e.proc, foes.length > 1 ? 16 + k * 8 : 4));
        else if (kind === 'fire' || kind === 'dark' || kind === 'poison' || kind === 'frost') fx.later(go, () => fx.orb(kind, caster.tip, at(), flight, pal, e.proc ? 2.6 : 5));
        else if ((kind === 'blade' || kind === 'blood') && !e.proc) fx.later(go + 0.08, () => {
          const [x0, y0] = [caster.x + dir * 12, caster.y - caster.height * 0.5], [x1, y1] = at();
          fx.act(0.2, (p) => fx.lit.line(x0 + (x1 - x0) * smooth(p * 1.3) * 0.8, y0, x0 + (x1 - x0) * smooth(p * 3), y1, 0.3, pal[1], 1 - p, 7 * (1 - p)));
        });
      }
      fx.later(delay + (wrath ? 0 : i * 0.03), () => fx.strike(kind, t, dir, wrath || (ultimate && !['fire', 'holy', 'dark'].includes(kind)) ? 0 : level, foes.length));
    });

    const has = (what: string) => skill.effects.some((x) => x.do === what && (!('to' in x) || ['self', 'allies', 'hurt'].includes(x.to)));
    const gifts = { shield: has('shield'), heal: has('heal') || has('cleanse'), buff: has('status') || has('rush') };
    if (!wrath && (gifts.shield || gifts.heal)) fx.later(delay, () => this.cue(gifts.heal ? 'heal' : 'ward', caster.x, loud * 0.8, deep));
    if ((gifts.shield || gifts.heal || gifts.buff) && !wrath) for (const t of targets) {
      if (t.unit.side === caster.unit.side && !t.downed) fx.later(delay, () => fx.bless(kind, t, gifts, level));
    }

    if (wrath) { this.say(skill.name, caster.x, caster.y - caster.height - 16, mixLight(caster.look.glow), 50, { key: 'wrath', rise: 6, life: 2 }); return; }
    if (e.proc && !grand) {
      const last = this.announced.get(e.uid);
      const crowd = this.floats.filter((f) => f.key.startsWith('proc')).length;
      if (crowd >= 3 || (last && this.time - last.at < (last.name === skill.name ? 6 : 1.6))) return;
      this.announced.set(e.uid, { name: skill.name, at: this.time });
      // Na tela estreita só cabem as habilidades e os números.
      if (this.type === 1) this.say(skill.name, caster.x, this.above(caster), pal[2] === FX.dark[2] ? pal[1] : pal[2], 18, { key: `proc${e.uid}`, rise: 8, life: 0.9 });
      return;
    }
    this.say(skill.name, caster.x, caster.unit.boss ? caster.y - caster.height - 10 : this.above(caster) - 7, pal[1], ultimate ? 34 : caster.unit.boss ? 32 : 24, { key: `skill${e.uid}`, rise: 7, life: ultimate ? 1.6 : 1.15 });
  }

  private onDamage(e: Extract<GameEvent, { type: 'damage' }>) {
    const target = this.find(e.uid), { fx, epoch } = this;
    if (!target) return;
    target.pending++;
    fx.later(e.dot ? 0 : (this.impact.get(e.from) ?? 0.2) + rand(0, 0.05), () => {
      if (epoch === this.epoch) target.pending--;
      const { unit } = target, hero = unit.side === 'hero', wide = unit.boss ? 24 : 5;
      target.bar = unit.hp / unit.maxHp;
      const x = target.x + rand(-wide, wide), y = this.above(target), n = compact(e.amount);
      if (e.dot) { this.say(n, x + (hero ? -7 : 7), y + 4, STATUS[e.dot].color, 21, { key: `${e.dot}${e.uid}`, amount: e.amount, merge: 0.6, rise: 14, life: 0.7 }); return; }
      target.hit = 1;
      target.doubled = !e.crit && Math.random() < 0.5;
      target.hurled = e.crit;
      if (e.crit) this.say(`${n}!`, x, y - 2, 0xffd66a, 42, { key: `crit${e.uid}`, amount: e.amount, merge: 0.22, life: 1.15 });
      else this.say(n, x, y, hero ? 0xff7468 : 0xf2ece0, 29, { key: `hit${e.uid}`, amount: e.amount, merge: 0.22 });
      if (e.crit) {
        const from = this.find(e.from);
        fx.hit(from && !from.ranged ? from.blow : 'pierce', target.x, target.y - target.height * 0.52, -target.facing, FX.holy, target.size, true);
        this.cue('crit', target.x, hero ? 0.4 : 0.55);
        this.stop(0.05);
        this.shake.hit(1.6);
        this.kick = -target.facing * 2;
      }
      if (hero) this.pain = Math.min(0.7, this.pain + (e.amount / unit.maxHp) * 1.5);
    });
  }

  /** Congela a cena por um instante. Paradas sobrepostas ficam com a maior; os críticos ainda esperam um respiro entre uma e outra. */
  private stop(seconds: number, grand = false) {
    if (this.calm || this.clock - this.lastFreeze < (grand ? 0.3 : 0.5)) { if (grand && this.freeze > 0) this.freeze = Math.max(this.freeze, seconds); return; }
    this.lastFreeze = this.clock;
    this.freeze = seconds;
  }

  private onWrath(uid: number) {
    const boss = this.find(uid);
    if (!boss) return;
    boss.enrage();
    boss.attack = -1;
    boss.cast = 0;
    boss.gesture = 'ascend';
    if (!this.calm) this.slow = 0.6;
    this.cue('roar', boss.x);
    this.fx.wrath(boss, paletteOf(boss.look.glow));
  }

  private onRevive(uid: number) {
    const actor = this.find(uid);
    if (!actor) return;
    // Cai, as cinzas se juntam e só então se levanta.
    const delay = 0.95;
    actor.downed = this.time + delay;
    actor.fallen = true;
    actor.attack = actor.cast = -1;
    actor.death = deathOf(actor.unit.hero ?? actor.unit.sprite, false, 0);
    this.fx.later(0.3, () => this.cue('revive', actor.x, 0.9));
    this.fx.later(0.3, () => this.fx.revive('holy', actor, delay - 0.3));
    this.fx.later(delay, () => { actor.fallen = false; actor.downed = 0; actor.bar = actor.unit.hp / actor.unit.maxHp; });
  }

  /** A entrada do chefe: presságio, chegada e, por fim, a arma erguida. */
  private entrance(boss: Actor, dt: number) {
    const act = ENTRANCES[boss.unit.sprite], { fx } = this, pal = paletteOf(boss.look.glow);
    const over = !act || this.battle!.phase !== 'march', t = this.march, before = t - dt;
    const stand = over ? STANDING : act.at(t, boss.height);
    if (boss.unit.hp > 0) { boss.down = stand.down; boss.death = deathOf(boss.unit.sprite, false, 0); boss.sink = stand.sink; boss.lift = stand.lift; }
    if (over) { if (!this.arrived) { this.arrived = true; this.cue('arrive', boss.x); fx.arrive(boss, pal); } return stand.dx; }
    if (t < act.land) {
      fx.omen(act.kind, boss, pal, dt);
      if (Math.floor(t / 0.42) !== Math.floor(before / 0.42) && act.kind !== 'descent') { this.shake.hit(1.6); this.cue('quake', VIEW_W, 0.7); }
    }
    const passed = (at: number) => before < at && t >= at;
    if (passed(act.land)) {
      this.cue(({ throne: 'heave', mire: 'hitPoison', descent: 'hitHoly', meteor: 'hitFire', blizzard: 'hitFrost', pounce: 'heavy', assemble: 'hitBone', kindle: 'hitFire' } as const)[act.kind], boss.x, 1, 0.7);
      if (act.kind === 'meteor') this.cue('downfall', boss.x, 0.7);
      fx.landing(act.kind, boss, pal);
      for (const side of [-24, 0, 24]) this.splash(boss.x + side, boss.y, 1.5);
    }
    if (passed(act.roar)) {
      this.arrived = true;
      boss.cast = 0;
      boss.gesture = ['mire', 'descent', 'assemble', 'kindle'].includes(act.kind) ? 'ascend' : 'raise';
      this.cue('arrive', boss.x);
      fx.later(0.2, () => { this.cue('roar', boss.x, 0.7, act.kind === 'descent' ? 1.5 : act.kind === 'mire' || act.kind === 'pounce' ? 1.25 : act.kind === 'blizzard' ? 0.75 : 0.9); fx.arrive(boss, pal); });
    }
    return stand.dx;
  }

  /** Alinha os atores ao combate atual. */
  private sync() {
    const { battle, save } = this.game;
    if (battle === this.battle) return;
    const first = !this.battle;
    this.battle = battle;
    this.march = 0;
    this.epoch++;
    this.arrived = false;
    this.impact.clear();
    this.announced.clear();

    const { zone, cycle } = placeOf(this.game);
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
        actor = new Actor(unit, look, key, this.tex, this.fx.halo, this.flares, this.mirrors);
        if (unit.side === 'hero' && !first) actor.dissolve = 1;
        this.actorsLayer.addChild(actor.root);
        if (actor.label) this.texts.addChild(actor.label);
      }
      actor.pending = 0;
      actor.hurled = false;
      actor.downed = 0;
      actor.fallen = false;
      actor.homeX = x;
      actor.y = GROUND_Y + dy;
      actor.shownHp = actor.bar = 1;
      this.actors.push(actor);
    };
    battle.heroes.forEach((u, i) => enter(u, heroLook(save, u.hero!), u.sprite, HERO_SLOTS[i]));
    this.restyle();
    battle.enemies.forEach((u, i) => enter(u, lookOf(u), `e${u.uid}`, u.boss ? BOSS_SLOT : ENEMY_SLOTS[i]));
    for (const a of previous) { a.pending = 0; if (a.label) a.label.visible = false; this.ghosts.push(a); }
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
    const { x, y } = actor, color = itemColor(item);
    this.fx.later(0.35, () => {
      this.cue(item.rarity >= LEGENDARY ? 'legend' : item.rarity >= 2 ? 'rare' : 'loot', x, 0.7);
      this.fx.loot(x, y, color, item.rarity);
      this.say(itemName(item), x, y - 50, color, 25 + item.rarity * 2, { key: 'loot', rise: 12, life: 1.5 });
    });
  }

  // ---------- Quadro ----------

  private update(real: number) {
    this.fit();
    this.sync();
    this.clock += real;
    const frame = real;
    if (this.freeze > 0) {
      // Os corpos param; câmera, clarão e números seguem, senão o golpe parece um engasgo.
      const held = Math.min(this.freeze, real);
      this.freeze -= held;
      real -= held;
      if (real < 1e-4) { this.aim(held); this.dimGlare(held); this.drawBars(this.barsOn); this.moveTexts(held); return; }
    }
    let dt = real;
    if (this.slow > 0) { this.slow -= real; dt *= 0.32; }
    this.time += dt;
    const battle = this.battle!, { fx } = this;

    // Marcha: o mundo anda e os inimigos chegam junto com o chão.
    const total = BALANCE.marchSeconds * 0.94;
    const stride = (t: number) => 1 - clamp(t / total);
    const place = (t: number) => { const u = clamp(t / total); return MARCH * (1 - (1 - u) ** 1.7); };
    const before = place(this.march);
    this.march += dt;
    const moved = place(this.march) - before;
    this.scroll += moved;
    if (stride(this.march) > 0.12 && Math.floor(this.march / 0.29) !== Math.floor((this.march - dt) / 0.29)) this.cue('step', 170, 0.55 * stride(this.march));
    const ahead = MARCH - place(this.march);
    const pace = clamp(moved / dt / 75);
    this.veil += ((ahead > 25 ? 1 : 0) - this.veil) * Math.min(1, dt * 4);

    this.moveScene(dt, moved);
    this.aim(frame);
    if (Math.random() < dt * 14) this.ambient();
    fx.update(dt, moved);

    const started = performance.now();
    this.frame++;
    // Em aparelhos lentos, os atores se revezam: a pose muda menos vezes, o movimento segue liso.
    // Acima de 45 quadros por segundo, metade deles por vez já dá 30 poses por segundo.
    const every = this.drawCost > 14 ? 3 : this.drawCost > 7 || frame < 0.022 ? 2 : 1;
    let rage = 0;
    for (const [i, a] of this.actors.entries()) {
      const { unit } = a, slot = a.homeX;
      a.walk = unit.side === 'hero' ? pace : 0;
      const dead = (unit.hp <= 0 || this.time < a.downed) && a.pending <= 0;
      if (dead && !a.fallen) this.fall(a);
      else if (!dead && !a.downed) a.fallen = false;
      a.settle(dt, dead, a.downed > 0);
      if (dead) this.shed(a, dt);
      if (unit.boss) a.homeX = slot + ahead + this.entrance(a, dt);
      else if (unit.side === 'enemy') a.homeX = slot + ahead;
      a.update(dt, this.time, this.scene, (this.frame + i) % every === 0, fx, this.quality > 0, this.sun.x, this.quality > 0 && this.isWet(a.x, a.y + 6));
      a.homeX = slot;
      if (a.pending <= 0) a.bar = unit.hp / unit.maxHp;
      a.shownHp = Math.max(a.bar, a.shownHp + (a.bar - a.shownHp) * Math.min(1, dt * 4));
      a.root.visible = a.dissolve < 1;
      if (!dead) { this.adorn(a, dt, pace); rage = Math.max(rage, a.rage); }
    }
    this.drawCost += ((performance.now() - started) * every - this.drawCost) * 0.05;
    this.ghosts = this.ghosts.filter((a) => {
      a.homeX -= moved;
      if (a.fallen) a.settle(dt * 1.25, true, false);
      else a.dissolve = clamp(a.dissolve + dt * 1.6);
      a.update(dt, this.time, this.scene, true, fx, this.quality > 0, this.sun.x);
      this.shed(a, dt);
      if (a.dissolve < 1) return true;
      a.destroy();
      return false;
    });

    this.flowWater(dt, moved, pace);
    this.shine();
    this.measure(frame);
    fx.flush(this.app.renderer);
    this.drawBars(this.barsOn = ahead < 60);
    this.moveTexts(dt);

    const { dusk } = this;
    dusk.left -= dt;
    dusk.alpha += ((dusk.left > 0 ? dusk.goal : rage * 0.24) - dusk.alpha) * Math.min(1, real * (dusk.left > 0 ? 9 : 3));
    this.shade.alpha = dusk.alpha;
    this.shade.visible = dusk.alpha > 0.01;
    this.dimGlare(frame);

    const fading = battle.phase === 'defeat' && battle.time > 1.5;
    this.fade = clamp(this.fade + dt * (fading ? 1.8 : -1.1));
    this.pain = Math.max(0, this.pain - dt * 0.9);
    Object.assign(this.grade.u, { uTime: this.time % 1000, uHeat: this.calm ? 0 : this.scene.heat, uPain: this.pain, uFade: this.fade });
  }

  private dimGlare(real: number) {
    this.glare.alpha = Math.max(0, this.glare.alpha - real * 3.4);
    this.glare.visible = this.glare.alpha > 0.01;
  }

  /** Entrega às lentes onde estão o astro, as magias e as armas acesas neste quadro. */
  private shine() {
    const { figures, grade, camera, scene, fx } = this, k = camera.scale.x * SCALE;
    if (this.quality === 0) return;
    const [sx, sy] = this.toScreen(this.sun.x, this.sun.y);
    grade.sun(sx / (VIEW_W * SCALE), sy / (VIEW_H * SCALE));
    grade.u.uGround = this.toScreen(0, GROUND_Y)[1] / (VIEW_H * SCALE);
    grade.u.uShaft = 0.9 + scene.light.rays * scene.light.strength;
    figures.u.uPixel = k;
    figures.u.uSun.set([sx, sy, scene.light.strength]);
    figures.clear();
    for (const l of fx.lights) figures.lamp(...this.toScreen(l.x, l.y), l.r * 1.9 * k, l.color, fx.glowOf(l) * 1.25);
    for (const a of this.actors) if ((a.ranged || a.look.flare !== undefined) && a.dissolve < 0.3) {
      figures.lamp(...this.toScreen(...a.tip), 46 * a.size * k, a.look.flare ?? a.look.glow, 0.5 + Math.sin(this.time * 9 + a.offset) * 0.07);
    }
  }

  /** 2 é tudo ligado; 1 pinta menos pontos; 0 dispensa também volume, água, brilho em camadas e chuva. */
  private quality: 0 | 1 | 2 = 2;
  private sharp = false;
  private resized = true;
  private shower?: Sprite;
  private pinned = false;
  private slowFrames = 0;
  /** `auto` deixa a cena se aliviar sozinha quando o aparelho não acompanha. */
  /** Faixa de desktop: só um pedaço da cena aparece, e meia taxa de quadros basta. */
  private top = 0;
  setMini() { this.top = 70; this.app.ticker.maxFPS = 30; }
  rest(on: boolean) { if (on) this.app.ticker.stop(); else this.app.ticker.start(); }

  setQuality(choice: 'auto' | 'high' | 'light') {
    this.pinned = choice !== 'auto';
    this.sharp = choice === 'high';
    this.slowFrames = 0;
    this.applyQuality(choice === 'light' ? 0 : 2);
  }
  /** Cada pixel da arte vira 3 ou 2 pontos. Dois bastam quando a cena aparece pequena, e custam menos da metade. */
  private fit() {
    if (!this.resized) return;
    this.resized = false;
    const { renderer } = this.app, small = this.shownWidth * Math.min(2, devicePixelRatio) <= VIEW_W * 2.4;
    const density = this.sharp || (this.quality === 2 && !small) ? 1 : 2 / SCALE;
    if (renderer.resolution !== density) renderer.resize(VIEW_W * SCALE, VIEW_H * SCALE, density);
  }
  private applyQuality(quality: 0 | 1 | 2) {
    this.quality = quality;
    this.resized = true;
    this.grade.lean = quality === 0;
    this.grade.u.uGlow = quality ? 1 : 0;
    if (!quality) this.grade.u.uShaft = 0;
    this.actorsLayer.filters = quality ? [this.figures] : [];
    this.layWater();
    if (this.shower && !this.shower.destroyed) this.shower.visible = quality > 0;
  }
  private measure(real: number) {
    if (this.pinned || !this.quality || document.hidden) return;
    // Uns três segundos abaixo de 45 quadros e a cena pinta menos pontos; se ainda assim ficar abaixo de 27, perde enfeites.
    const limit = this.top ? 0.055 : this.quality === 2 ? 0.022 : 0.037;
    this.slowFrames = Math.max(0, this.slowFrames + (real > limit ? real : -real * 2));
    if (this.slowFrames > 3) { this.slowFrames = 0; this.applyQuality(this.quality === 2 ? 1 : 0); }
  }

  /** Alguém cai: o chefe leva a cena junto. */
  private fall(a: Actor) {
    const { fx } = this;
    a.fallen = true;
    a.attack = a.cast = -1;
    a.death = deathOf(a.unit.hero ?? a.unit.sprite, a.hurled, Math.random());
    if (a.unit.boss) {
      this.cue('downfall', a.x);
      if (!this.calm) this.slow = 0.5;
      fx.downfall(a, paletteOf(a.look.glow));
      this.farewell(a);
      return;
    }
    if (a.unit.side === 'hero') { this.stop(0.08, true); this.shake.hit(2.4); }
    this.cue('ash', a.x, a.unit.side === 'hero' ? 0.85 : 0.6, a.unit.side === 'hero' ? 0.8 : 1);
    fx.burst(a.x, a.y - a.height * 0.55, 8, [a.look.glow, 0xffffff], 60, { gravity: -30, life: 0.8 });
    if (!a.spirit) fx.later(0.34, () => { fx.thud(a.x, a.y, a.size * 0.8); this.splash(a.x, a.y, 1.1 * a.size); fx.decal('ash', a.x, a.y + 1, 0.75 * a.size, 7, 0.7); });
    fx.light(a.x, a.y - a.height * 0.5, 50, a.look.glow, 0.5, 0.5);
    if (a.unit.elite) { fx.ring(a.x, a.y, 5, 60, ELITES[a.unit.elite].color, 0.5, 0.3, 5); this.shake.hit(2); }
  }

  /** O que cada chefe deixa ao morrer. */
  private farewell(a: Actor) {
    const { fx } = this, { x, y } = a;
    if (a.unit.sprite === 'bossWitch') fx.later(0.3, () => fx.landing('mire', a, paletteOf(a.look.glow)));
    if (a.unit.sprite === 'bossSeraph') for (let i = 0; i < 46; i++) fx.later(rand(0, DOWNFALL), () => fx.spawn({ x: x + rand(-70, 70), y: y - rand(60, 170), vx: rand(-14, 8), vy: rand(12, 30), floor: y + rand(0, 8), life: rand(1.6, 3.2), size: pick([1, 2, 2]), wobble: 26 }, pick([0xf4f6ff, 0xc8d8f4, 0x8aa4d8]), false));
    if (a.unit.sprite === 'bossDemon') fx.later(DOWNFALL * 0.9, () => { fx.decal('scorch', x, y, 1.9, 12, 0.95); this.shake.hit(6); });
    if (a.unit.sprite === 'bossKing') fx.later(DOWNFALL * 0.5, () => { this.cue('heavy', x, 0.9, 0.6); fx.decal('crack', x - 30, y, 1, 12, 0.9); });
    if (a.unit.sprite === 'bossFrost') fx.later(DOWNFALL * 0.9, () => { this.cue('hitFrost', x, 1, 0.6); fx.landing('blizzard', a, FX.frost); });
    // Os rostos roubados se soltam e sobem
    if (a.unit.sprite === 'bossBeast') for (let i = 0; i < 9; i++) fx.later(rand(0.1, 1.1), () => { const sx = x + rand(-50, 50), sy = y - rand(20, 60), sway = rand(0, 6); fx.act(1.7, (p) => { const k = Math.min(1, p * 5, (1 - p) * 2.5), cx = Math.round(sx + Math.sin(p * 5 + sway) * 8), cy = Math.round(sy - p * 80); fx.lit.glow(cx, cy, 12, a.look.glow, 0.6 * k); fx.ink.disc(cx, cy, 4, 0xe8dcc8, k); fx.ink.rect(cx - 2, cy - 1, 1, 2, 0x140c14, k); fx.ink.rect(cx + 1, cy - 1, 1, 2, 0x140c14, k); fx.ink.rect(cx - 1, cy + 2, 2, 1, 0x140c14, k); }); });
    if (a.unit.sprite === 'bossScribe') for (let i = 0; i < 50; i++) fx.later(rand(0, DOWNFALL), () => fx.spawn({ x: x + rand(-40, 40), y: y - rand(30, 130), vx: rand(-60, 40), vy: rand(-50, 10), gravity: 26, floor: y + rand(0, 8), life: rand(1.6, 3), size: pick([2, 2, 3]), wobble: 30 }, pick([0xf0e6cc, 0xd0c09c, 0xa89878]), false));
    if (a.unit.sprite === 'bossFirst') fx.later(DOWNFALL * 0.9, () => fx.landing('kindle', a, FX.fire));
  }

  /** O corpo se desfaz em cinzas que o vento leva. */
  private shed(a: Actor, dt: number) {
    if (a.dissolve <= 0 || a.dissolve >= 0.97) return;
    for (let n = dt * (a.unit.boss ? 260 : 90); n > Math.random(); n--) {
      const s = a.speck();
      if (!s) return;
      const ember = Math.random() < 0.22;
      this.fx.spawn({ x: s.x, y: s.y, vx: rand(-96, -26), vy: rand(-36, 4), gravity: -16, life: rand(0.6, 1.7), size: pick(a.unit.boss ? [1, 2, 2, 3] : [1, 1, 2]), wobble: 20 }, ember ? a.look.glow : mix(s.color, 0xb8a8a0, 0.4), ember);
    }
  }

  /** O que acompanha cada um: condições, selos, fúria e a poeira dos passos. */
  private adorn(a: Actor, dt: number, pace: number) {
    const { fx } = this, { unit, look } = a, { floor } = fx, t = this.time;
    if (a.dissolve > 0.5) return;
    if (unit.statuses.length || unit.shield > 0) fx.aura(a, new Set(unit.statuses.map((s) => s.kind)), unit.shield > 0 ? Math.min(1, unit.shield / unit.maxHp / 0.4) : 0, a.offset, dt);
    const { relic, runes, flare } = look;
    if (relic?.ring) {
      // Selo lendário no chão, girando
      floor.ring(a.x, a.y, 20, 6, 1.2, relic.color, 0.75);
      for (let i = 0; i < 6; i++) { const v = t * 0.7 + (i * Math.PI) / 3; floor.rect(Math.round(a.x + Math.cos(v) * 20) - 1, Math.round(a.y + Math.sin(v) * 6) - 1, 3, 2, relic.color); }
    }
    if (runes && flare !== undefined && Math.random() < dt * 9) { const [x, y] = a.tip; this.spawn({ x: x + rand(-5, 5), y: y + rand(-5, 5), vy: rand(-22, -8), life: rand(0.4, 0.9), wobble: 8 }, flare); }
    if (unit.elite) {
      const { color } = ELITES[unit.elite], r = 23 * a.size;
      floor.glow(a.x, a.y, r * 1.3, color, 0.5, r * 0.4);
      floor.ring(a.x, a.y, r, r * 0.3, 1.4, color, 0.8);
      for (let i = 0; i < 4; i++) { const v = t * 0.9 + (i * Math.PI) / 2, x = a.x + Math.cos(v) * r, y = a.y + Math.sin(v) * r * 0.3; floor.tri(x - 3, y, x + 3, y, a.x + Math.cos(v) * r * 1.3, a.y + Math.sin(v) * r * 0.39, color); }
      if (Math.random() < dt * 5) this.spawn({ x: a.x + rand(-r, r), y: a.y + rand(-4, 4), vy: rand(-34, -14), life: rand(0.5, 1.1), wobble: 8 }, color);
    }
    if (a.rage > 0.05) {
      const r = 46 * a.rage, pal = paletteOf(look.glow);
      floor.glow(a.x, a.y, r * 2.2, look.glow, 0.6 + Math.sin(t * 5) * 0.12, r * 0.6);
      for (let i = 0; i < 7; i++) { const v = (i / 7) * Math.PI * 2 + t * 0.25, y = a.y + 1 + Math.sin(v) * r * 0.24; if (Math.sin(v) > -0.2) fx.flame(a.x + Math.cos(v) * r, y, 3.4, (9 + Math.sin(t * 6 + i * 2) * 3) * a.rage, pal, i * 4, 0.85); }
      if (Math.random() < dt * 22 * a.rage) this.spawn({ x: a.x + rand(-r, r), y: a.y - rand(0, a.height * 0.6), vx: rand(-8, 8), vy: rand(-70, -26), life: rand(0.6, 1.4), size: pick([1, 1, 2]), wobble: 16 }, pick(pal.slice(0, 3)));
    }
    if (pace > 0.35 && unit.hero && Math.random() < dt * 7) this.spawn({ x: a.x - rand(2, 10), y: a.y + rand(-1, 2), vx: rand(-14, 4), vy: rand(-16, -5), gravity: 12, life: rand(0.3, 0.6), size: pick([1, 2]) }, pick([0x6a5e5a, 0x4a4244]), false);
  }

  private drawBars(visible: boolean) {
    const { hud, type } = this, taken: [number, number, number][] = [];
    for (const a of this.actors) {
      const u = a.unit, shown = visible && u.hp > 0 && a.dissolve <= 0.5 && !a.downed;
      if (a.label) a.label.visible = shown;
      if (!shown) continue;
      const [sx, sy] = this.toScreen(a.x, a.y - a.height), cx = Math.round(sx / SCALE);
      const kinds = [...new Set(u.statuses.map((s) => s.kind))];
      if (u.boss) {
        // A vida do chefe fica na barra da página; aqui só o escudo e as condições.
        const y = Math.max(34, Math.round(sy / SCALE) - 14);
        if (u.shield > 0) { hud.rect(cx - 31, y + 10, 62, 4, 0x08060a); hud.rect(cx - 30, y + 11, 60 * Math.min(1, u.shield / u.maxHp / 0.15), 2, 0xa8c8f4); }
        this.fx.icons(hud, kinds, cx, y, iconColor);
        continue;
      }
      const elite = u.elite ? ELITES[u.elite].color : 0, w = elite ? 40 : 32, h = elite ? 4 : 3, x = cx - w / 2, tall = 7 + (kinds.length ? 10 : 0) + (elite ? 6 * type : 0);
      let y = Math.round(sy / SCALE) - 7;
      // Quando lutam colados, as barras se empilham.
      for (const [bx, top, base] of taken) if (Math.abs(bx - cx) < 34 && y - tall < base && y + 5 > top) y = Math.round(top) - 5;
      taken.push([cx, y - tall + 4, y + 5]);
      const hero = u.side === 'hero', full = hero ? 0xb4342e : elite || 0x9a8468;
      hud.rect(x - 1, y - 1, w + 2, h + 2, 0x08060a);
      hud.rect(x, y, w, h, 0x241c20);
      hud.rect(x, y, w * a.shownHp, h, 0xf0dcae);
      hud.rect(x, y, w * a.bar, h, full);
      hud.rect(x, y, w * a.bar, 1, 0xffffff, 0.28);
      hud.rect(x, y + h - 1, w * a.bar, 1, 0x000000, 0.28);
      if (u.shield > 0) {
        // O escudo cobre a vida a partir da esquerda
        const s = w * Math.min(1, u.shield / u.maxHp);
        hud.rect(x - 1, y - 2, s + 2, 2, 0x08060a);
        hud.rect(x, y - 2, s, 2, 0xa8c8f4); hud.rect(x, y - 2, s, 1, 0xf0f8ff);
      }
      if (elite) for (const [ex, d] of [[x - 1, -1], [x + w + 1, 1]]) { const m = y + h / 2; hud.tri(ex, m - 4, ex, m + 4, ex + d * 5, m, 0x08060a); hud.tri(ex, m - 2.5, ex, m + 2.5, ex + d * 3, m, elite); }
      if (kinds.length) this.fx.icons(hud, kinds, cx, y - 10 - (u.shield > 0 ? 1 : 0), iconColor);
      if (a.label) {
        a.label.style.fontSize !== 21 * type && (a.label.style.fontSize = 21 * type);
        a.label.position.set(Math.round(sx), (y - 4 - type * 2.6 - (kinds.length ? 9 : 0)) * SCALE);
      }
    }
    hud.flush();
  }
}

const iconColor = (k: StatusKind) => STATUS[k].color;
const mixLight = (c: number) => paletteOf(c)[1];
