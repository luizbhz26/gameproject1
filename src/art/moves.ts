// Coreografia: golpes, conjurações e quedas. Dados puros; quem desenha é `figures.ts`.
// Todo golpe encosta no alvo perto do instante 0,43, seja qual for o gesto: é quando o dano aparece.
import type { Weapon } from './looks';

/** Mão (x, y), ângulo da arma, avanço do quadril e inclinação do tronco. */
export type Grip = readonly [number, number, number, number, number];
/** Instante, os cinco valores da empunhadura e a altura: positiva salta, negativa agacha. */
type Key = readonly [number, number, number, number, number, number, number?];
/** Trecho do meio de um gesto; o começo e o fim são sempre a postura de repouso. */
type Move = readonly Key[];

const HEAVY = new Set<Weapon>(['greatsword', 'axe', 'cleaver', 'hammer', 'gavel', 'shovel', 'anchor', 'bell', 'key']);
export const twoHanded = (w: Weapon) => HEAVY.has(w) || w === 'scythe';

const TAU = Math.PI * 2;
/** O mesmo ângulo, na volta mais próxima da referência: evita que a arma dê piruetas. */
const nearest = (g: Grip, ref: number): readonly number[] => [g[0], g[1], g[2] + Math.round((ref - g[2]) / TAU) * TAU, g[3], g[4], 0];
const perform = (move: Move, rest: Grip): (readonly number[])[] => [
  [0, ...nearest(rest, move[0][3])], ...move.map((k) => [...k.slice(0, 6), k[6] ?? 0] as number[]), [1, ...nearest(rest, move[move.length - 1][3])],
];

// Antecipação lenta, golpe em poucos quadros, pausa no impacto e recuperação.
const chop: Move = [[0.18, -9, 53, 2.4, -4, -0.18], [0.29, -9, 58, 2.75, -5, -0.24], [0.37, 6, 61, 1.3, 3, 0.1], [0.44, 16, 40, -0.14, 10, 0.38], [0.6, 12, 30, -0.6, 9, 0.4]];
/** De baixo para cima, vindo de trás do corpo. */
const rising: Move = [[0.18, -10, 30, -2.3, -4, 0.02], [0.29, -12, 27, -2.6, -6, -0.04, -3], [0.37, 8, 26, -1.1, 4, 0.24, -2], [0.44, 17, 40, 0.15, 10, 0.18], [0.54, 12, 58, 1.3, 9, -0.1, 3], [0.66, 9, 58, 1.7, 7, -0.1]];
const stab: Move = [[0.2, -8, 42, 0.1, -5, -0.1], [0.3, -11, 43, 0.05, -7, -0.18, -2], [0.41, 19, 43, 0, 12, 0.36, -4], [0.58, 18, 42, -0.05, 11, 0.34, -4]];
// Peso: sobe devagar, desaba e demora a levantar.
const slam: Move = [[0.2, -8, 55, 2.35, -5, -0.2], [0.31, -7, 59, 2.6, -6, -0.28], [0.38, 6, 62, 1.35, 3, 0.1], [0.44, 16, 38, -0.2, 11, 0.44], [0.5, 15, 34, -0.42, 11, 0.5], [0.66, 14, 33, -0.4, 10, 0.46]];
const sweep: Move = [[0.2, -10, 32, -2.4, -5, 0.04], [0.32, -12, 30, -2.8, -7, -0.06, -3], [0.38, 4, 26, -1.3, 2, 0.24, -4], [0.44, 17, 36, 0.05, 11, 0.32, -2], [0.53, 14, 50, 1.05, 10, 0.08], [0.68, 9, 53, 1.6, 7, -0.04]];
/** Salta com a arma às costas e desce com ela. */
const leap: Move = [[0.13, 0, 31, 1.8, -3, 0.24, -8], [0.26, -6, 55, 2.4, 0, -0.22, 17], [0.35, 2, 59, 2, 6, -0.08, 18], [0.44, 16, 34, -0.45, 12, 0.56, -3], [0.54, 15, 31, -0.55, 12, 0.6, -6], [0.68, 14, 31, -0.5, 10, 0.48, -2]];

const lance: Move = [[0.2, -9, 44, 0.16, -4, -0.12], [0.3, -11, 44, 0.12, -6, -0.18], [0.41, 16, 45, -0.02, 10, 0.36], [0.6, 14, 45, -0.02, 9, 0.32]];
const lanceDown: Move = [[0.2, -4, 52, 1.9, -4, -0.15], [0.3, -5, 55, 2.15, -5, -0.22], [0.37, 8, 54, 1.1, 3, 0.1], [0.43, 15, 40, -0.15, 9, 0.36], [0.6, 14, 38, -0.2, 8, 0.32]];
const lanceLow: Move = [[0.2, -10, 33, 0.3, -5, 0.08, -4], [0.3, -12, 32, 0.32, -7, 0.04, -7], [0.41, 17, 36, 0.22, 13, 0.44, -8], [0.6, 16, 36, 0.2, 12, 0.4, -7]];

const rake: Move = [[0.2, -8, 58, 1.6, -4, -0.2], [0.3, -10, 61, 1.8, -5, -0.28], [0.43, 17, 40, -0.6, 10, 0.5], [0.62, 11, 28, -1.1, 8, 0.44]];
const gouge: Move = [[0.2, -10, 30, -1.9, -4, 0.2, -4], [0.3, -12, 27, -2.2, -6, 0.16, -7], [0.43, 18, 42, 0.4, 11, 0.24], [0.58, 12, 58, 1.4, 9, -0.12, 3]];
const maul: Move = [[0.13, 2, 32, 0.4, -3, 0.34, -9], [0.27, -4, 60, 1.7, 1, -0.24, 17], [0.35, 4, 60, 1.4, 6, 0, 16], [0.43, 17, 38, -0.7, 12, 0.6, -3], [0.64, 13, 28, -1.1, 10, 0.52, -5]];

// Fogo: o braço vai atrás da cabeça e arremessa, sem passar na frente do rosto.
const hurl: Move = [[0.16, -14, 40, 2.2, -3, -0.12], [0.26, -15, 52, 2, -4, -0.2], [0.38, 13, 57, 1, 4, 0.2], [0.6, 17, 46, 0.7, 5, 0.26]];
const scoop: Move = [[0.16, -12, 36, 1.9, -3, 0.06, -3], [0.27, -15, 29, 2.2, -5, 0.02, -6], [0.36, 6, 26, 1.4, 2, 0.24, -5], [0.43, 18, 40, 1, 6, 0.16], [0.6, 15, 56, 1.5, 5, -0.08]];
const shove: Move = [[0.18, 0, 41, 1.6, -4, -0.1], [0.3, -3, 42, 1.6, -6, -0.2], [0.42, 19, 44, 1.2, 8, 0.3], [0.6, 18, 43, 1.2, 8, 0.28]];

const flick: Move = [[0.24, 7, 45, 1.95, -3, -0.12], [0.3, 6, 46, 2, -3, -0.14], [0.4, 16, 48, 0.8, 4, 0.22], [0.62, 16, 47, 0.85, 4, 0.2]];
/** Bate o pé do cajado no chão. */
const thump: Move = [[0.2, 9, 52, 1.62, -2, -0.08], [0.31, 9, 57, 1.68, -3, -0.16, 3], [0.41, 13, 38, 1.46, 4, 0.18, -4], [0.6, 13, 38, 1.46, 4, 0.16, -3]];
const swirl: Move = [[0.18, -2, 44, 2.5, -4, -0.1], [0.3, -5, 40, 3, -5, -0.16], [0.36, 4, 56, 1.9, 0, 0], [0.42, 17, 46, 0.6, 6, 0.26], [0.62, 16, 44, 0.5, 6, 0.22]];

// Corda: busca a flecha, puxa até o queixo, segura e solta.
const draw = (kneel: number, hop = 0): Move => [[0.13, 17, 45, 0, 0, 0.02, kneel * 0.6 - hop * 0.3], [0.32, -4, 46, 0, -2, -0.07, kneel + hop * 0.9], [0.41, -5, 46, 0, -2, -0.09, kneel + hop], [0.48, -10, 47, 0, -1, -0.03, kneel + hop * 0.9], [0.66, -8, 45, 0, 0, 0, kneel * 0.8]];

const LIGHT = [chop, rising, stab], WEIGHTY = [slam, sweep, leap], STAFF = [flick, thump, swirl];
const MOVES: Partial<Record<Weapon, readonly Move[]>> = {
  mace: [chop, rising, leap], scythe: [chop, sweep, leap], spear: [lance, lanceDown, lanceLow], claws: [rake, gouge, maul], flame: [hurl, scoop, shove],
  staff: STAFF, censer: STAFF, eye: STAFF, needle: STAFF, bow: [draw(0), draw(-10), draw(0, 11)],
};
export const movesOf = (w: Weapon): readonly Move[] => MOVES[w] ?? (HEAVY.has(w) ? WEIGHTY : LIGHT);

export function strikeKeys(w: Weapon, rest: Grip, move = 0): (readonly number[])[] {
  const list = movesOf(w);
  return perform(list[move % list.length], rest);
}

/** Como cada habilidade é conjurada. */
export type Gesture = 'raise' | 'thrust' | 'slam' | 'ascend';

export function castKeys(w: Weapon, rest: Grip, gesture: Gesture = 'raise'): (readonly number[])[] {
  const up = gesture === 'ascend' ? 14 : 0;
  if (w === 'bow') return perform([[0.17, 17, 45, 0, 0, 0.02], [0.42, -4, 47, 0, -2, -0.12, up], [0.53, -5, 47, 0, -2, -0.14, up], [0.6, -10, 48, 0, -1, -0.06, up * 0.8], [0.75, -8, 45, 0, 0, 0]], rest);
  if (gesture === 'thrust') return perform([[0.16, 0, 42, 1.5, -3, -0.06], [0.38, -9, 47, 2, -6, -0.2], [0.52, 18, 48, 0.7, 7, 0.28], [0.74, 17, 47, 0.75, 7, 0.24]], rest);
  if (gesture === 'slam') {
    // Quem usa haste bate com o cabo; quem usa lâmina crava a ponta.
    if (Math.sin(rest[2]) > 0.96) return perform([[0.3, 11, 55, 1.6, -2, -0.12, 3], [0.42, 11, 59, 1.65, -3, -0.18, 6], [0.53, 14, 37, 1.45, 5, 0.26, -7], [0.76, 14, 37, 1.45, 5, 0.24, -6]], rest);
    return perform([[0.28, -2, 56, 2, -3, -0.16, 4], [0.42, 0, 60, 2.2, -2, -0.22, 13], [0.53, 15, 34, -0.8, 9, 0.5, -7], [0.76, 15, 34, -0.8, 9, 0.48, -7]], rest);
  }
  const ready = nearest(rest, 1.4)[2];
  return perform([[0.12, rest[0], rest[1] - 3, ready, -1, 0.12, up ? -6 : 0], [0.34, 13, 57, 1.42, -2, -0.14, up], [0.68, 14, 58, 1.36, -1, -0.08, up * 0.8]], rest);
}

/** Jeitos de cair: de joelhos, arremessado para trás, desabado ou apoiado na própria arma. */
export type Death = 'kneel' | 'back' | 'crumple' | 'vigil';

/** Feras: salto (negativo recolhe), avanço e quanto se empinam. */
const FERAL: readonly (readonly (readonly number[])[])[] = [
  [[0, 0, 0, 0], [0.26, -1, -8, 0], [0.44, 1, 8, 0], [0.6, 0.8, 6.4, 0], [1, 0, 0, 0]],
  // Bote rasteiro, com a cabeça na frente
  [[0, 0, 0, 0], [0.28, -1.3, -10, 0], [0.42, 0.18, 15, 0], [0.5, 0.3, 14, 0.12], [0.62, 0.1, 11, 0], [1, 0, 0, 0]],
  // Empina e desce com a pata
  [[0, 0, 0, 0], [0.16, -0.5, -4, 0], [0.33, 0, 2, 1], [0.43, -0.5, 9, 0.02], [0.6, -0.4, 8, 0], [1, 0, 0, 0]],
];
export const feralKeys = (move = 0) => FERAL[move % FERAL.length];

/** O golpe salta e cai com a arma: a chegada pede poeira. */
export const leaps = (w: Weapon, move: number) => { const list = movesOf(w); return w !== 'bow' && list[move % list.length].some((k) => (k[6] ?? 0) > 12); };
/** O golpe fura em vez de cortar. */
export const stabs = (w: Weapon, move: number) => { const list = movesOf(w); return list[move % list.length] === stab; };

/** Como cada um costuma cair; quem não está aqui cai de um jeito qualquer. */
const FATES: Record<string, Death> = {
  knight: 'vigil', priestess: 'kneel', pyromancer: 'crumple', huntress: 'back', necromancer: 'vigil', executioner: 'kneel',
  archer: 'back', hanged: 'crumple', witch: 'kneel', drowned: 'back', acolyte: 'kneel', sentinel: 'vigil', bellringer: 'crumple',
  ashborn: 'crumple', demon: 'back', gravedigger: 'kneel', pyreknight: 'vigil',
  bossKing: 'vigil', bossWitch: 'kneel', bossSeraph: 'crumple', bossDemon: 'back', bossFrost: 'vigil', bossBeast: 'crumple', bossScribe: 'crumple', bossFirst: 'kneel',
  widow: 'kneel', rimeguard: 'vigil', maskwitch: 'back', woodwose: 'vigil', mourner: 'kneel', mason: 'back', cinderlord: 'kneel', pikeman: 'vigil', seer: 'kneel', torchbearer: 'back',
};
/** `hurled`: morreu de um golpe crítico, que joga para trás quem é pequeno. */
export function deathOf(sprite: string, hurled: boolean, roll: number): Death {
  if (hurled && !sprite.startsWith('boss')) return 'back';
  return FATES[sprite] ?? (['crumple', 'back', 'kneel'] as const)[Math.floor(roll * 3) % 3];
}
