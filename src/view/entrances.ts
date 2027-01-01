// A entrada de cada chefe: onde o corpo está a cada instante da marcha. O palco cuida dos sons e efeitos.
import { clamp, smooth } from './effects';

/** Queda (1 = no chão), pixels sob a terra, altura no ar e desvio lateral. */
export interface Stand { down: number; sink: number; lift: number; dx: number }
export type EntranceKind = 'throne' | 'mire' | 'descent' | 'meteor' | 'blizzard' | 'pounce' | 'assemble' | 'kindle';
export interface Entrance {
  kind: EntranceKind;
  /** Quando o chefe toca o campo de vez, e quando ergue a arma e ruge. */
  land: number; roar: number;
  at(t: number, height: number): Stand;
}

const still: Stand = { down: 0, sink: 0, lift: 0, dx: 0 };
const between = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

export const ENTRANCES: Record<string, Entrance> = {
  // Já estava ali, ajoelhado sobre a espada, e se levanta quando o grupo chega.
  bossKing: { kind: 'throne', land: 2.05, roar: 2.5, at: (t) => ({ ...still, down: 1 - between(t, 1.75, 2.45) }) },
  // Emerge do lodo.
  bossWitch: { kind: 'mire', land: 1.7, roar: 2.5, at: (t, h) => ({ ...still, sink: h * 1.45 * (1 - smooth(between(t, 1.6, 2.5))) }) },
  // Desce do vitral, sem pressa.
  bossSeraph: { kind: 'descent', land: 2.4, roar: 2.5, at: (t) => ({ ...still, lift: 215 * (1 - between(t, 0.9, 2.4)) ** 1.8 }) },
  // Cai como um meteoro e se ergue da cratera.
  bossDemon: { kind: 'meteor', land: 1.95, roar: 2.5, at: (t) => { const up = 1 - between(t, 1.5, 1.95); return { ...still, lift: 250 * up, dx: 110 * up, down: t < 1.95 ? 0 : 0.62 * (1 - smooth(between(t, 2.05, 2.5))) }; } },
  // Vem andando de dentro da nevasca.
  bossFrost: { kind: 'blizzard', land: 2.1, roar: 2.5, at: (t) => ({ ...still, dx: 150 * (1 - between(t, 0.3, 2.1)) }) },
  // Espreita fora da luz e salta.
  bossBeast: { kind: 'pounce', land: 2, roar: 2.45, at: (t) => { const u = between(t, 1.45, 2); return { ...still, dx: 120 * (1 - u), lift: Math.sin(u * Math.PI) * 74 }; } },
  // Uma pilha de ossos que se lembra de quem foi.
  bossScribe: { kind: 'assemble', land: 1.9, roar: 2.5, at: (t, h) => ({ ...still, down: 1 - smooth(between(t, 1, 2.3)), sink: h * 0.35 * (1 - between(t, 0.6, 1.8)) }) },
  // Acende-se de joelhos, dentro da pira.
  bossFirst: { kind: 'kindle', land: 2, roar: 2.5, at: (t) => ({ ...still, down: 1 - smooth(between(t, 1.9, 2.45)) }) },
};
export const STANDING = still;
