// Os músicos: transforma a partitura em nós do Web Audio. Serve tanto ao vivo quanto num contexto offline.
import { RATE, STRUCK, TUNED, makeHall, makeStruck, type Struck } from './samples';
import { THEMES, composeBar, type Note, type ThemeId, type Voice } from './score';

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function toBuffer(ctx: BaseAudioContext, ...channels: Float32Array<ArrayBuffer>[]): AudioBuffer {
  const buffer = ctx.createBuffer(channels.length, channels[0].length, RATE);
  channels.forEach((data, i) => buffer.copyToChannel(data, i));
  return buffer;
}

function resample(data: Float32Array<ArrayBuffer>, rate: number): Float32Array<ArrayBuffer> {
  if (rate === RATE) return data;
  const out = new Float32Array(Math.floor((data.length * rate) / RATE));
  for (let i = 0; i < out.length; i++) { const x = (i * RATE) / rate, k = Math.floor(x); out[i] = data[k] + ((data[k + 1] ?? 0) - data[k]) * (x - k); }
  return out;
}

/** O que os músicos dividem: a nave de pedra, as amostras e as ondas. */
export class Hall {
  readonly input: GainNode;
  private readonly struck = new Map<Struck, AudioBuffer>();
  readonly pipe: PeriodicWave;
  constructor(readonly ctx: BaseAudioContext, out: AudioNode) {
    this.input = ctx.createGain();
    const room = ctx.createConvolver();
    // A convolução, ao contrário das amostras, só aceita a taxa exata do aparelho.
    const sides = [makeHall(0), makeHall(1)].map((data) => resample(data, ctx.sampleRate));
    room.buffer = ctx.createBuffer(2, sides[0].length, ctx.sampleRate);
    sides.forEach((data, i) => room.buffer!.copyToChannel(data, i));
    this.input.connect(room).connect(out);
    this.pipe = ctx.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, 0.62, 0.3, 0.36, 0.05, 0.12, 0, 0.14]));
  }
  sample(name: Struck): AudioBuffer {
    let buffer = this.struck.get(name);
    if (!buffer) this.struck.set(name, (buffer = toBuffer(this.ctx, makeStruck(name))));
    return buffer;
  }
  /** Prepara uma amostra que falta; falso quando já não falta nenhuma. */
  warm(): boolean {
    const next = STRUCK.find((n) => !this.struck.has(n));
    if (next) this.sample(next);
    return !!next;
  }
}

const LOUD: Record<Voice, number> = {
  strings: 0.085, cello: 0.17, choir: 0.2, organ: 0.075, brass: 0.17, hum: 0.2, drone: 0.1,
  bell: 0.3, box: 0.26, lute: 0.36, drum: 0.42, taiko: 0.42, rim: 0.3, chain: 0.22,
};

/** Um tema tocando. Agenda um compasso por vez, sempre um pouco à frente do relógio. */
export class Player {
  readonly out: GainNode;
  private readonly voices: GainNode;
  private readonly wet: GainNode;
  private readonly throat: GainNode;
  private next: number;
  rage = false;

  /** `send` recebe o que vai para a reverberação, já no volume da música. */
  constructor(private readonly hall: Hall, out: AudioNode, send: AudioNode, readonly theme: ThemeId, start: number, public bar = 0, readonly shift = 0) {
    const { ctx } = hall;
    this.out = ctx.createGain();
    this.voices = ctx.createGain();
    // Limpa o ronco que só rouba espaço e abre o ar: tem de soar também no alto-falante de um celular.
    const floor = ctx.createBiquadFilter(), mud = ctx.createBiquadFilter(), air = ctx.createBiquadFilter();
    Object.assign(floor, { type: 'highpass' }).frequency.value = 48;
    Object.assign(mud, { type: 'lowshelf' }).frequency.value = 130;
    mud.gain.value = -4;
    Object.assign(air, { type: 'highshelf' }).frequency.value = 1500;
    air.gain.value = 6;
    this.voices.connect(floor).connect(mud).connect(air).connect(this.out);
    this.out.connect(out);
    this.wet = ctx.createGain();
    this.wet.gain.value = THEMES[theme].hall;
    this.out.connect(this.wet).connect(send);
    // O coro divide uma garganta só: três formantes de um "ô" fechado.
    this.throat = ctx.createGain();
    for (const [f, q, g] of [[430, 5, 1], [820, 7, 0.55], [2600, 7, 0.4]]) {
      const formant = ctx.createBiquadFilter(), level = ctx.createGain();
      formant.type = 'bandpass';
      formant.frequency.value = f;
      formant.Q.value = q;
      level.gain.value = g * 2.2;
      this.throat.connect(formant).connect(level).connect(this.voices);
    }
    this.next = start;
  }

  /** Agenda tudo o que começa antes de `until`. */
  play(until: number): void {
    // Depois de uma pausa longa, recomeça do agora em vez de despejar o atraso.
    if (this.next < this.hall.ctx.currentTime - 0.3) this.next = this.hall.ctx.currentTime + 0.05;
    while (this.next < until) {
      const { bpm, beats } = THEMES[this.theme], beat = 60 / (bpm * (this.rage ? 1.08 : 1));
      for (const n of composeBar(this.theme, this.bar, this.rage, this.shift)) this.sound(n, this.next + n.at * beat, n.long * beat);
      this.next += beats * beat;
      this.bar++;
    }
  }

  fadeOut(seconds: number): void {
    const now = this.hall.ctx.currentTime, g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + seconds);
  }
  close(): void { this.out.disconnect(); this.wet.disconnect(); }

  private sound({ voice, note, force, pan = 0 }: Note, at: number, long: number): void {
    const { ctx } = this.hall, level = LOUD[voice] * force, amp = ctx.createGain(), side = ctx.createStereoPanner();
    side.pan.value = pan;
    amp.connect(side).connect(voice === 'choir' || voice === 'hum' ? this.throat : this.voices);

    if ((STRUCK as string[]).includes(voice)) {
      const src = ctx.createBufferSource(), tuned = TUNED[voice as keyof typeof TUNED];
      src.buffer = this.hall.sample(voice as Struck);
      if (tuned) src.playbackRate.value = 2 ** ((note - tuned) / 12);
      else if (voice === 'taiko') src.playbackRate.value = 2 ** ((note - 45) / 12);
      amp.gain.value = level;
      src.connect(amp);
      src.start(at);
      src.onended = () => side.disconnect();
      return;
    }

    // Quem sustenta: ataque, corpo e soltura próprios de cada instrumento.
    const [rise, fall] = { strings: long < 0.8 ? [0.02, 0.12] : [0.5, 0.9], cello: [0.14, 0.5], choir: [0.45, 1], organ: [0.09, 0.4], brass: [0.1, 0.35], hum: [0.25, 0.6], drone: [0.7, 1.2] }[voice as 'cello'];
    const attack = Math.min(rise, long * 0.6), end = at + long;
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.setValueAtTime(level, Math.max(at + attack, end - 0.02));
    amp.gain.setTargetAtTime(0, Math.max(at + attack, end - 0.02), fall / 4);
    const stop = end + fall * 1.3, f = hz(note);

    let body: AudioNode = amp;
    if (voice !== 'organ' && voice !== 'hum' && voice !== 'choir') {
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      const open = voice === 'drone' ? 260 : voice === 'brass' ? 700 + force * 2200 : voice === 'cello' ? 2800 : long < 0.8 ? 3000 : 1700;
      tone.Q.value = voice === 'brass' ? 1.4 : 0.6;
      tone.frequency.setValueAtTime(voice === 'brass' ? 260 : open, at);
      if (voice === 'brass') { tone.frequency.linearRampToValueAtTime(open, at + attack * 1.6); tone.frequency.setTargetAtTime(open * 0.6, at + attack * 1.6, 0.5); }
      tone.connect(amp);
      body = tone;
    }
    const oscs: OscillatorNode[] = [];
    const osc = (freq: number, cents: number, type: OscillatorType | 'pipe', gain = 1) => {
      const o = ctx.createOscillator();
      if (type === 'pipe') o.setPeriodicWave(this.hall.pipe); else o.type = type;
      o.frequency.value = freq;
      o.detune.value = cents;
      if (gain === 1) o.connect(body);
      else { const g = ctx.createGain(); g.gain.value = gain; o.connect(g).connect(body); }
      oscs.push(o);
    };
    if (voice === 'organ') { osc(f, 0, 'pipe'); osc(f, 5, 'pipe', 0.5); }
    else if (voice === 'hum') { osc(f, 0, 'triangle'); osc(f, 4, 'sawtooth', 0.3); }
    else if (voice === 'drone') { osc(f, -4, 'sawtooth'); osc(f, 5, 'sawtooth'); osc(f, 0, 'sine', 0.8); }
    else if (voice === 'cello') { osc(f, 0, 'sawtooth'); osc(f, 6, 'sawtooth', 0.35); }
    else { osc(f, -7, 'sawtooth'); osc(f, 7, 'sawtooth'); }

    if (long > 0.8 && ['cello', 'choir', 'hum', 'brass'].includes(voice)) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = voice === 'cello' ? 5.3 : 4.6;
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(voice === 'brass' ? 5 : 13, at + Math.min(long, 1.2));
      lfo.connect(depth);
      for (const o of oscs) depth.connect(o.detune);
      lfo.start(at);
      lfo.stop(stop);
    }
    for (const o of oscs) { o.start(at); o.stop(stop); }
    oscs[0].onended = () => side.disconnect();
  }
}
