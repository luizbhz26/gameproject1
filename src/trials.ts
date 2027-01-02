// Provações: depois da fase 80, cada chefe espera de novo, com uma regra que muda a luta. Regras puras.
import { ZONES, status, when, type Mods, type Trigger } from './data';

/** Abre ao derrotar Vhar, na fase 80, em qualquer vida. */
export const TRIAL_STAGE = ZONES.length * 10 + 1;
/** Fases de força que cada grau acrescenta. */
const STEP = 4;
/** Ataque e vida permanentes por selo. */
export const SEAL_POWER = 0.03;

export interface Trial {
  name: string; lore: string; rule: string;
  /** O que pesa sobre o grupo e o que o chefe ganha. */
  heroes?: Partial<Mods>; boss?: Partial<Mods>; triggers?: Trigger[];
  /** Acerto fino de vida, para as oito pedirem força parecida. */
  hp: number;
}
/** Na ordem das zonas: a provação N é do chefe da zona N. */
export const TRIALS: Trial[] = [
  { name: 'Coroa de Pedra', lore: 'Oswin aprendeu a não sangrar.', rule: 'O chefe recebe 35% menos dano.', boss: { guard: 0.35 }, hp: 1 },
  { name: 'Brejo sem Ar', lore: 'Ali nenhuma ferida fecha sozinha.', rule: 'Curas e escudos do grupo perdem metade da força.', heroes: { heal: -0.5 }, hp: 1.1 },
  { name: 'Voto de Silêncio', lore: 'Ysolde pede que ninguém reze alto.', rule: 'As habilidades do grupo demoram 50% mais para recarregar.', heroes: { cdr: -0.5 }, hp: 1.05 },
  { name: 'Tudo Arde', lore: 'Azgaroth não come mais. Acende.', rule: 'O grupo começa em chamas, e cada três golpes do chefe reacendem o fogo.', hp: 0.9,
    triggers: [when('start', 1, 'Tudo Arde', 'fire', status('enemies', 'burn', 0.25, 6)), when('attack', 3, 'Reacender Tudo', 'fire', status('enemies', 'burn', 0.25, 6))] },
  { name: 'Mãos Geladas', lore: 'Bjarn espera até os dedos pararem.', rule: 'O grupo ataca 40% mais devagar.', heroes: { haste: -0.4 }, hp: 1.1 },
  { name: 'Fome de Rostos', lore: 'Cada rosto que Senna fere passa a ser dela.', rule: 'O chefe se cura com o dano que causa.', boss: { lifesteal: 1 }, hp: 0.9 },
  { name: 'Conta Corrente', lore: 'Corvane anota cada golpe e cobra.', rule: 'O chefe devolve parte do dano que recebe.', boss: { thorns: 0.05 }, hp: 1 },
  { name: 'O Sol Não Se Põe', lore: 'Apagar Vhar uma vez foi a parte fácil.', rule: 'O chefe recupera 1,5% da vida por segundo.', boss: { regen: 0.015 }, hp: 0.85 },
];

/** Graus vencidos de cada provação. */
export type Seals = number[];
export const noSeals = (): Seals => TRIALS.map(() => 0);
export const sealCount = (seals: Seals) => seals.reduce((a, b) => a + b, 0);
/** Fase cuja força o grau imita. */
export const trialStage = (rank: number) => TRIAL_STAGE - 1 + (rank - 1) * STEP;
export const trialSouls = (rank: number) => 6 + rank * 2;
