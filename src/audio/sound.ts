// O som do jogo: volumes, quem toca agora e os efeitos. Só acorda depois do primeiro toque do jogador.
import { Hall, Player, toBuffer } from './band';
import { RATE, SFX_NAMES, makePlace, makeSfx, variants, type Place, type SfxName } from './samples';
import { isBoss, type ThemeId } from './score';

export type Channel = 'music' | 'place' | 'effects';
export interface Mix { on: boolean; music: number; place: number; effects: number }
const KEY = 'gameproject1.sound';
const CHANNELS: Channel[] = ['music', 'place', 'effects'];

export function readMix(text: string | null): Mix {
  const mix: Mix = { on: true, music: 0.6, place: 0.5, effects: 0.5 };
  try {
    const raw = JSON.parse(text ?? '{}');
    if (typeof raw?.on === 'boolean') mix.on = raw.on;
    for (const c of CHANNELS) if (Number.isFinite(raw?.[c])) mix[c] = Math.max(0, Math.min(1, raw[c]));
  } catch { /* preferências ilegíveis: fica o padrão */ }
  return mix;
}

/** Efeitos simultâneos: passou disso, o excesso não soma, só embola. */
const MAX_VOICES = 16;
/** Os que contam a história nunca são cortados pela multidão. */
const VITAL = new Set<SfxName>(['roar', 'arrive', 'downfall', 'ultimate', 'revive', 'defeat', 'triumph', 'legend', 'unlock', 'rebirth', 'rare']);
const ECHO: Partial<Record<SfxName, number>> = { step: 0.05, tick: 0, level: 0.1, wear: 0.1, forge: 0.25, salvage: 0.1, swing: 0.08, heave: 0.1 };

export interface Cue { name: SfxName; pan?: number; gain?: number; rate?: number }

export class Sound {
  mix: Mix;
  private ctx?: AudioContext;
  private hall!: Hall;
  private buses!: Record<Channel, GainNode>;
  /** Entrada da reverberação só da música, para obedecer ao volume dela. */
  private send!: GainNode;
  private master!: GainNode;
  private player?: Player;
  private leaving: { player: Player; at: number }[] = [];
  private scene?: { theme: ThemeId; place: Place; shift: number; rage: boolean };
  private placeNow?: { id: Place; gain: GainNode; src: AudioBufferSourceNode };
  private readonly bars = new Map<ThemeId, number>();
  private readonly bank = new Map<string, AudioBuffer>();
  private readonly places = new Map<Place, AudioBuffer>();
  private readonly last = new Map<SfxName, { at: number; heat: number }>();
  private voices = 0;
  private broken = false;

  constructor() {
    let text: string | null = null;
    try { text = localStorage.getItem(KEY); } catch { /* sem armazenamento */ }
    this.mix = readMix(text);
    // O navegador só deixa tocar depois de um gesto; e o celular pode calar tudo ao voltar.
    const wake = () => this.wake();
    for (const type of ['pointerup', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.rest(document.hidden));
  }

  private resting = false;
  /** Cala tudo enquanto ninguém vê o jogo. */
  rest(on: boolean) {
    this.resting = on;
    if (this.ctx) void (on ? this.ctx.suspend() : this.mix.on && this.ctx.resume());
  }

  setMix(change: Partial<Mix>): void {
    Object.assign(this.mix, change);
    try { localStorage.setItem(KEY, JSON.stringify(this.mix)); } catch { /* sem armazenamento */ }
    if (this.mix.on) this.wake();
    this.level();
  }

  private level(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // O ouvido é logarítmico: o quadrado deixa o controle uniforme.
    for (const c of CHANNELS) this.buses[c].gain.setTargetAtTime(this.mix[c] ** 2 * 2, now, 0.05);
    this.send.gain.setTargetAtTime(this.mix.music ** 2 * 2, now, 0.05);
    this.master.gain.setTargetAtTime(this.mix.on ? 1 : 0, now, 0.06);
    if (!this.mix.on) setTimeout(() => { if (!this.mix.on) void this.ctx?.suspend(); }, 400);
  }

  private wake(): void {
    if (!this.mix.on || document.hidden || this.resting) return;
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    if (this.broken || typeof AudioContext === 'undefined') return;
    // Sem som o jogo segue; uma falha aqui nunca pode parar a luta.
    try { this.build(new AudioContext({ latencyHint: 'balanced' })); } catch (error) { console.error(error); this.broken = true; this.ctx = undefined; }
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    const limit = ctx.createDynamicsCompressor();
    Object.assign(limit.threshold, { value: -14 });
    limit.knee.value = 12;
    limit.ratio.value = 6;
    limit.attack.value = 0.004;
    limit.release.value = 0.22;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(limit).connect(ctx.destination);
    const bus = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.master); return g; };
    this.buses = { music: bus(), place: bus(), effects: bus() };
    this.hall = new Hall(ctx, this.master);
    this.send = ctx.createGain();
    this.send.gain.value = 0;
    this.send.connect(this.hall.input);
    void ctx.resume();
    this.level();
    this.follow();
    setInterval(() => this.pump(), 200);
    this.warm();
  }

  /** Calcula os sons aos poucos, para não travar a cena. */
  private warm(): void {
    const jobs: (() => void)[] = SFX_NAMES.flatMap((name) => Array.from({ length: variants(name) }, (_, v) => () => { this.sfx(name, v); }));
    for (const place of ['ramparts', 'swamp', 'cathedral', 'abyss', 'frost', 'grove', 'crypt', 'altar', 'fire'] as Place[]) jobs.push(() => { this.placeSound(place); });
    const next = () => { if (this.hall.warm()) setTimeout(next, 30); else { const job = jobs.shift(); if (job) { job(); setTimeout(next, 30); } } };
    setTimeout(next, 60);
  }
  private sfx(name: SfxName, variant: number): AudioBuffer {
    const key = name + variant;
    let buffer = this.bank.get(key);
    if (!buffer) this.bank.set(key, (buffer = toBuffer(this.ctx!, makeSfx(name, variant))));
    return buffer;
  }

  private placeSound(place: Place): AudioBuffer {
    let buffer = this.places.get(place);
    if (!buffer) this.places.set(place, (buffer = toBuffer(this.ctx!, makePlace(place))));
    return buffer;
  }

  private pump(): void {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running') return;
    this.player?.play(ctx.currentTime + 0.9);
    if (this.player) this.bars.set(this.player.theme, this.player.bar);
    this.leaving = this.leaving.filter(({ player, at }) => { if (ctx.currentTime < at) return true; player.close(); return false; });
  }

  /** Diz onde a jornada está; só troca a música quando muda de verdade. */
  setScene(theme: ThemeId, place: Place, shift = 0, rage = false): void {
    const s = this.scene;
    if (s && s.theme === theme && s.place === place && s.shift === shift && s.rage === rage) return;
    this.scene = { theme, place, shift, rage };
    if (this.ctx) this.follow();
  }

  private follow(): void {
    const { ctx, scene } = this;
    if (!ctx || !scene) return;
    const now = ctx.currentTime;
    if (this.player?.theme !== scene.theme || this.player.shift !== scene.shift) {
      const quick = isBoss(scene.theme);
      if (this.player) { const fade = quick ? 0.9 : 2.6; this.player.fadeOut(fade); this.leaving.push({ player: this.player, at: now + fade + 0.5 }); }
      // Cada zona retoma o tema de onde parou; o chefe sempre abre do começo.
      const bar = quick ? 0 : Math.floor((this.bars.get(scene.theme) ?? 0) / 8) * 8;
      this.player = new Player(this.hall, this.buses.music, this.send, scene.theme, now + (this.player && !quick ? 1.4 : 0.3), bar, scene.shift);
      this.pump();
    }
    this.player.rage = scene.rage;
    if (this.placeNow?.id !== scene.place) {
      const old = this.placeNow;
      if (old) { old.gain.gain.setTargetAtTime(0, now, 0.8); old.src.stop(now + 5); old.src.onended = () => old.gain.disconnect(); }
      const buffer = this.placeSound(scene.place);
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, now, 1.2);
      src.connect(gain).connect(this.buses.place);
      src.start(now, Math.random() * (buffer.length / RATE));
      this.placeNow = { id: scene.place, gain, src };
    }
  }

  /** Abaixa a música por um instante, para um grande momento respirar. */
  private duck(seconds: number): void {
    const now = this.ctx!.currentTime, full = this.mix.music ** 2 * 2;
    for (const { gain } of [this.buses.music, this.send]) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(full * 0.35, now, 0.08);
      gain.setTargetAtTime(full, now + seconds, 0.7);
    }
  }

  readonly play = ({ name, pan = 0, gain = 1, rate = 1 }: Cue): void => {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running' || !this.mix.on || !this.mix.effects) return;
    const now = ctx.currentTime, vital = VITAL.has(name), past = this.last.get(name);
    // O mesmo som repetido cansa: cada repetição próxima sai mais baixa, e as coladas nem saem.
    const since = past ? now - past.at : 9;
    if (since < 0.045 || (!vital && this.voices >= MAX_VOICES)) return;
    const heat = (past?.heat ?? 0) * Math.exp(-since / 1.1) + 1;
    this.last.set(name, { at: now, heat });
    if (vital && !['rare', 'legend', 'unlock'].includes(name)) this.duck(name === 'ultimate' ? 0.7 : 1.8);

    const src = ctx.createBufferSource(), amp = ctx.createGain(), side = ctx.createStereoPanner(), wet = ctx.createGain();
    src.buffer = this.sfx(name, Math.floor(Math.random() * variants(name)));
    src.playbackRate.value = rate * (variants(name) > 1 ? 0.94 + Math.random() * 0.12 : 1);
    amp.gain.value = gain / Math.sqrt(vital ? 1 : heat);
    side.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    src.connect(amp).connect(side).connect(this.buses.effects);
    const echo = (ECHO[name] ?? (vital ? 0.4 : 0.18)) * this.mix.effects ** 2 * 2;
    if (echo) { wet.gain.value = echo; side.connect(wet).connect(this.hall.input); }
    this.voices++;
    src.onended = () => { this.voices--; side.disconnect(); wet.disconnect(); };
    src.start();
  };
}
