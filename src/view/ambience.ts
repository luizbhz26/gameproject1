// Vida do cenário: fogo, tecidos, correntes, bichos no céu e relâmpagos. Só desenha, não sabe do combate.
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Prop, Scene, Strip } from '../art/scenery';
import { pixelTexture, type Textures } from './textures';

const TILE = 720;
/** Folga à esquerda para objetos que entram e saem pela borda. */
const MARGIN = 110;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const mod = (a: number, b: number) => ((a % b) + b) % b;

interface Piece { prop: Prop; body?: Sprite; glow?: Sprite; frames: Texture[]; phase: number }
interface Group { pieces: Piece[]; parent: Container }
interface Spark { sprite: Sprite; x: number; y: number; vx: number; vy: number; life: number; max: number }
interface Flyer { sprite: Sprite; frames: Texture[]; x: number; y: number; vx: number; fps: number; phase: number }

export class Ambience {
  private groups: Group[] = [];
  private flyers: Flyer[] = [];
  private sparks: Spark[] = [];
  private readonly idle: Sprite[] = [];
  private readonly strips = new Map<Strip, Texture[]>();
  private readonly heavens = new Container();
  private readonly flash = new Sprite(Texture.WHITE);
  private readonly bolt = new Graphics();
  private scene!: Scene;
  private crowsIn = 3;
  private dragonIn = 14;
  private stormIn = 9;
  private lit = 0;

  constructor(private readonly tex: Textures, private readonly calm: boolean) {
    this.flash.setSize(560, 300);
    this.flash.position.set(-40, -20);
    this.flash.blendMode = this.bolt.blendMode = 'add';
  }

  private frames(strip: Strip): Texture[] {
    let list = this.strips.get(strip);
    if (!list) {
      const { source } = pixelTexture(strip.canvas);
      list = Array.from({ length: strip.n }, (_, i) => new Texture({ source, frame: new Rectangle(i * strip.w, 0, strip.w, strip.h) }));
      this.strips.set(strip, list);
    }
    return list;
  }

  /** Tira do palco o que sobrevive à troca de cena, antes que os planos sejam destruídos. */
  /** Força dos clarões, de 0 a 1. */
  flare = 1;
  detach() { for (const o of [this.heavens, this.flash, this.bolt]) o.removeFromParent(); }

  /** Descarta as texturas da cena anterior, cujos sprites já se foram com os planos. */
  begin(scene: Scene) {
    for (const f of this.flyers) f.sprite.destroy();
    for (const s of this.sparks) if (!s.sprite.destroyed) s.sprite.destroy();
    for (const list of this.strips.values()) { const { source } = list[0]; for (const t of list) t.destroy(); source.destroy(); }
    this.strips.clear();
    this.groups = [];
    this.flyers = [];
    this.sparks = [];
    this.scene = scene;
    this.lit = 0;
    this.crowsIn = 3;
    this.dragonIn = 14;
  }

  /** Clarão atrás de tudo; as silhuetas ficam recortadas na frente. */
  addStorm(parent: Container) { this.flash.visible = this.bolt.visible = false; parent.addChild(this.flash, this.bolt); }
  addSky(parent: Container) { parent.addChild(this.heavens); }

  attach(props: Prop[], parent: Container) {
    const pieces = props.map((prop, i): Piece => {
      const frames = prop.strip ? this.frames(prop.strip) : [];
      let glow: Sprite | undefined, body: Sprite | undefined;
      if (prop.glow) {
        const { radius, color, flat = 1 } = prop.glow;
        glow = new Sprite({ texture: this.tex.halo, anchor: 0.5, tint: color, blendMode: 'add' });
        glow.scale.set(radius / 64, (radius / 64) * flat);
        parent.addChild(glow);
      }
      if (prop.strip) {
        const { ox, oy, w, h } = prop.strip;
        body = new Sprite({ texture: frames[0], blendMode: prop.add ? 'add' : 'normal' });
        body.anchor.set(Math.floor(ox) / w, Math.floor(oy) / h);
        parent.addChild(body);
      }
      return { prop, body, glow, frames, phase: (i * 2.399) % 6.283 };
    });
    const group = { pieces, parent };
    this.groups.push(group);
    return group;
  }

  /** `offset` e `y` são o deslocamento da camada; `alpha` segue o véu das camadas da frente. */
  moveGroup(group: Group, offset: number, y: number, time: number, dt: number, alpha = 1) {
    if (this.calm) time = 0;
    for (const { prop, body, glow, frames, phase } of group.pieces) {
      const x = mod(prop.x + offset + MARGIN, TILE) - MARGIN - 20, seen = x < 480 + MARGIN && alpha > 0.01;
      if (body) {
        body.visible = seen;
        if (seen) {
          body.position.set(x, prop.y + y);
          body.texture = frames[Math.floor(time * (prop.fps ?? 0) + phase * 2) % frames.length];
          body.alpha = alpha * (prop.alpha ?? 1) * (prop.breathe ? 1 - prop.breathe * (0.5 + 0.5 * Math.sin(time * 0.7 + phase)) : 1);
        }
      }
      if (glow && prop.glow) {
        glow.visible = seen;
        if (seen) {
          const flicker = prop.breathe ? 1 - prop.breathe * (0.5 + 0.5 * Math.sin(time * 0.9 + phase)) : prop.fps ? 0.88 + Math.sin(time * 11 + phase) * 0.06 + Math.sin(time * 17.3 + phase * 3) * 0.06 : 1;
          glow.position.set(x, prop.y + y - (prop.fps && prop.strip ? prop.strip.h * 0.35 : 0));
          glow.alpha = alpha * prop.glow.alpha * flicker;
        }
      }
      if (prop.sparks && seen && !this.calm && this.sparks.length < 70 && Math.random() < dt * prop.sparks.rate) {
        const { power, colors } = prop.sparks;
        this.spark(group.parent, x + rand(-3, 3), prop.y + y - 4, rand(-0.3, 0.3) * power, -rand(0.6, 1.3) * power, colors[Math.floor(Math.random() * colors.length)]);
      }
    }
  }

  private spark(parent: Container, x: number, y: number, vx: number, vy: number, color: number) {
    const sprite = this.idle.pop() ?? new Sprite({ texture: Texture.WHITE, blendMode: 'add' });
    sprite.tint = color;
    sprite.setSize(1, 1);
    parent.addChild(sprite);
    const max = rand(0.7, 1.7);
    this.sparks.push({ sprite, x, y, vx, vy, life: max, max });
  }

  update(time: number, dt: number, moved: number) {
    if (this.calm) return;
    this.sparks = this.sparks.filter((s) => {
      s.life -= dt;
      if (s.life <= 0) { s.sprite.removeFromParent(); this.idle.push(s.sprite); return false; }
      s.vy *= 1 - dt * 0.8;
      s.x += (s.vx + Math.sin(time * 5 + s.max * 30) * 9) * dt - moved * 0.5;
      s.y += s.vy * dt;
      s.sprite.position.set(Math.round(s.x), Math.round(s.y));
      s.sprite.alpha = Math.min(1, (s.life / s.max) * 2);
      return true;
    });
    this.fly(time, dt);
    this.thunder(dt);
  }

  private launch(strip: Strip, x: number, y: number, vx: number, fps: number) {
    const frames = this.frames(strip), sprite = new Sprite({ texture: frames[0], anchor: 0.5 });
    if (vx < 0) sprite.scale.x = -1;
    this.heavens.addChild(sprite);
    this.flyers.push({ sprite, frames, x, y, vx, fps, phase: Math.random() * 6 });
  }

  private fly(time: number, dt: number) {
    const { crows, dragon } = this.scene.flyers;
    if ((this.crowsIn -= dt) < 0) {
      this.crowsIn = rand(13, 28);
      const dir = Math.random() < 0.5 ? 1 : -1, y = rand(34, 100), v = rand(15, 24), n = 4 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) this.launch(crows, (dir > 0 ? -20 : 500) - dir * (i * 11 + rand(0, 9)), y + (i % 2 ? 1 : -1) * i * 3 + rand(-3, 3), dir * v, rand(7, 10));
    }
    if (dragon && (this.dragonIn -= dt) < 0) {
      this.dragonIn = rand(40, 75);
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.launch(dragon, dir > 0 ? -60 : 540, rand(40, 72), dir * 34, 7);
    }
    this.flyers = this.flyers.filter((f) => {
      f.x += f.vx * dt;
      if (f.x < -200 || f.x > 680) { f.sprite.destroy(); return false; }
      f.sprite.position.set(Math.round(f.x), Math.round(f.y + Math.sin(time * 0.9 + f.phase) * 4));
      f.sprite.texture = f.frames[Math.floor(time * f.fps + f.phase) % f.frames.length];
      return true;
    });
  }

  private thunder(dt: number) {
    const { storm } = this.scene;
    if (storm === undefined) return;
    if ((this.stormIn -= dt) < 0) {
      this.stormIn = rand(9, 22);
      this.lit = 1;
      this.flash.tint = storm;
      const branch = (bx: number, by: number, end: number, width: number) => {
        this.bolt.moveTo(bx, by);
        while (by < end) { bx += Math.round(rand(-8, 8)); by += Math.round(rand(5, 12)); this.bolt.lineTo(bx, by); if (width > 1 && Math.random() < 0.2) { this.bolt.stroke({ color: 0xffffff, width }); branch(bx, by, by + rand(14, 40), 0.7); this.bolt.moveTo(bx, by); } }
        this.bolt.stroke({ color: 0xffffff, width });
      };
      this.bolt.clear();
      branch(rand(40, 440), 0, rand(90, 150), 1.4);
      this.bolt.tint = storm;
    }
    // Um clarão só, que some devagar: nada de piscar.
    this.lit = Math.max(0, this.lit - dt * 1.7);
    this.flash.alpha = this.lit ** 2 * 0.26 * this.flare;
    this.bolt.alpha = Math.min(1, this.lit ** 3 * 1.6);
    this.bolt.visible = this.flash.visible = this.lit > 0;
  }
}
