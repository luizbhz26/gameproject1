// Sons calculados na hora, sem arquivos. Nada toca antes do primeiro clique.
import type { WeaponId } from './data';
let ctx: AudioContext | null = null, out: GainNode, bed: GainNode, noise: AudioBuffer, volume = 0.6;
const last = new Map<string, number>();

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume().catch(() => {}); return; }
  try { ctx = new AudioContext(); } catch { return; }
  out = ctx.createGain(); out.gain.value = volume;
  const squash = ctx.createDynamicsCompressor(); out.connect(squash).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Vento na estrada e um acorde grave que respira.
  bed = ctx.createGain(); bed.gain.value = 0.5; bed.connect(out);
  const wind = ctx.createBufferSource(), f = ctx.createBiquadFilter(), wg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  wind.buffer = noise; wind.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.2; wg.gain.value = 0.05; lfo.frequency.value = 0.09; lg.gain.value = 240;
  lfo.connect(lg).connect(f.frequency); wind.connect(f).connect(wg).connect(bed); wind.start(); lfo.start();
  [55, 82.4, 130.8].forEach((hz, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(), l = ctx!.createOscillator(), k = ctx!.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = hz; g.gain.value = 0.03; l.frequency.value = 0.05 + i * 0.023; k.gain.value = 0.02; l.connect(k).connect(g.gain); o.connect(g).connect(bed); o.start(); l.start(); });
  void ctx.resume().catch(() => {});
  pluck();
}
/** Viola solitária: notas soltas de uma escala menor, com longos silêncios. */
function pluck() {
  if (!ctx) return;
  if (ctx.state === 'running' && volume > 0 && !document.hidden) {
    const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3], start = Math.floor(Math.random() * 4);
    for (let i = 0; i < 2 + Math.random() * 4; i++) tone(scale[Math.min(6, start + Math.floor(Math.random() * 4))] / 2, 1.9, 0.07, 'triangle', 1, i * (0.34 + (i % 2) * 0.17), bed);
  }
  setTimeout(pluck, 5000 + Math.random() * 7000);
}
export function setVolume(v: number) { volume = v; if (ctx) out.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
function tone(hz: number, len: number, gain: number, type: OscillatorType = 'sine', slide = 1, wait = 0, to: AudioNode = out) {
  if (!ctx) return;
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, hz * slide), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
}
function burst(len: number, gain: number, hz: number, q = 0.7, type: BiquadFilterType = 'lowpass', end = hz * 0.3) {
  if (!ctx) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, end), t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
export type Sound = WeaponId | 'inimigo' | 'soco' | 'queda' | 'cerca' | 'grito' | 'fogo' | 'achou' | 'clique' | 'obra' | 'nivel' | 'sirene' | 'vitoria' | 'derrota' | 'radio' | 'nao';
export function play(s: Sound) {
  if (!ctx || ctx.state !== 'running' || !volume || document.hidden) return;
  const now = ctx.currentTime;
  if (now - (last.get(s) ?? -1) < 0.045) return;
  last.set(s, now);
  const v = 0.9 + Math.random() * 0.2;
  switch (s) {
    case 'pistola': case 'inimigo': burst(0.16, 0.34, 3800 * v); tone(190 * v, 0.1, 0.3, 'square', 0.3); break;
    case 'espingarda': burst(0.34, 0.55, 2400 * v); tone(110, 0.2, 0.45, 'square', 0.3); break;
    case 'rifle': burst(0.26, 0.42, 5200 * v); tone(240 * v, 0.12, 0.3, 'sawtooth', 0.25); break;
    case 'besta': tone(520 * v, 0.09, 0.16, 'triangle', 0.4); burst(0.07, 0.14, 3000, 2, 'bandpass'); break;
    case 'faca': case 'taco': case 'machado': case 'soco': burst(0.09, 0.26, 900 * v); tone(130 * v, 0.09, 0.26, 'sine', 0.5); break;
    case 'queda': tone(95 * v, 0.42, 0.13, 'sawtooth', 0.55); burst(0.2, 0.15, 500); break;
    case 'cerca': burst(0.12, 0.22, 700 * v, 3, 'bandpass'); tone(160 * v, 0.07, 0.15, 'square', 0.7); break;
    case 'grito': tone(620 * v, 0.7, 0.12, 'sawtooth', 1.7); tone(640 * v, 0.7, 0.1, 'sawtooth', 1.5); break;
    case 'fogo': burst(0.9, 0.55, 1600, 0.6, 'lowpass', 120); tone(70, 0.5, 0.4, 'sine', 0.5); break;
    case 'achou': tone(660, 0.1, 0.1, 'triangle'); tone(990, 0.16, 0.1, 'triangle', 1, 0.07); break;
    case 'clique': tone(420, 0.04, 0.08, 'square', 0.8); break;
    case 'nao': tone(170, 0.14, 0.12, 'square', 0.8); break;
    case 'obra': for (const i of [0, 1, 2]) tone(300 + i * 40, 0.06, 0.16, 'square', 0.6, i * 0.1); tone(780, 0.22, 0.08, 'triangle', 1, 0.3); break;
    case 'nivel': [440, 554, 659].forEach((h, i) => tone(h, 0.2, 0.09, 'triangle', 1, i * 0.08)); break;
    case 'sirene': tone(330, 1.1, 0.2, 'sawtooth', 1.8); tone(590, 1.2, 0.2, 'sawtooth', 0.56, 1.1); break;
    case 'vitoria': [392, 494, 587, 784].forEach((h, i) => tone(h, 0.5, 0.11, 'triangle', 1, i * 0.12)); break;
    case 'derrota': [294, 277, 220, 147].forEach((h, i) => tone(h, 0.7, 0.13, 'triangle', 0.97, i * 0.25)); break;
    case 'radio': burst(0.8, 0.12, 2400, 5, 'bandpass', 1500); tone(880, 0.12, 0.07, 'square', 1, 0.5); tone(880, 0.12, 0.07, 'square', 1, 0.7); break;
  }
}
