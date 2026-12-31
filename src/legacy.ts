// Renascimento: o que se ganha ao recomeçar e no que as almas podem ser gastas. Regras puras.

/** Só depois de derrotar Azgaroth pela primeira vez na jornada. */
export const REBIRTH_STAGE = 41;

export type LegacyId = 'blade' | 'flesh' | 'ember' | 'memory' | 'oath' | 'fortune' | 'anvil' | 'vigil';
export type Legacy = Partial<Record<LegacyId, number>>;

export interface LegacyDef {
  name: string; lore: string; max: number;
  /** O nível N+1 custa base + step * N almas. */
  base: number; step: number;
  /** Texto do efeito com N níveis. */
  effect: (rank: number) => string;
}

export const LEGACY: Record<LegacyId, LegacyDef> = {
  blade: { name: 'Lâmina Lembrada', lore: 'A mão esquece o golpe. O braço, não.', max: 100, base: 2, step: 1, effect: (n) => `+${n * 15}% de ataque` },
  flesh: { name: 'Carne Antiga', lore: 'Quem já morreu aqui sabe onde dói menos.', max: 100, base: 2, step: 1, effect: (n) => `+${n * 15}% de vida` },
  ember: { name: 'Cinza Fértil', lore: 'O chão de Vhar guarda o que você queimou antes.', max: 50, base: 2, step: 1, effect: (n) => `+${n * 25}% de cinzas` },
  memory: { name: 'Memória do Corpo', lore: 'Acordam sabendo segurar a arma.', max: 10, base: 3, step: 2, effect: (n) => `Heróis renascem no nível ${1 + n * 5}` },
  oath: { name: 'Juramento Repetido', lore: 'Na segunda vez, as palavras pesam mais.', max: 10, base: 4, step: 3, effect: (n) => `+${n} ${n === 1 ? 'ponto' : 'pontos'} de talento por herói` },
  fortune: { name: 'Olhos do Saqueador', lore: 'Você lembra onde cada um deles caiu.', max: 5, base: 4, step: 4, effect: (n) => `+${n * 15}% de chance de achar itens` },
  anvil: { name: 'Bigorna Fria', lore: 'O ferro que já foi dobrado aceita dobrar de novo.', max: 5, base: 4, step: 4, effect: (n) => `Aprimorar itens custa ${n * 8}% menos` },
  vigil: { name: 'Vigília Longa', lore: 'O grupo aprende a marchar enquanto você dorme.', max: 4, base: 5, step: 5, effect: (n) => `Até ${8 + n * 2} horas de progresso com o jogo fechado` },
};
export const LEGACY_IDS = Object.keys(LEGACY) as LegacyId[];

const rank = (legacy: Legacy, id: LegacyId) => legacy[id] ?? 0;
export const legacyCost = (id: LegacyId, owned: number) => LEGACY[id].base + LEGACY[id].step * owned;

export const attackBonus = (l: Legacy) => 1 + rank(l, 'blade') * 0.15;
export const healthBonus = (l: Legacy) => 1 + rank(l, 'flesh') * 0.15;
export const goldBonus = (l: Legacy) => 1 + rank(l, 'ember') * 0.25;
export const startLevel = (l: Legacy) => 1 + rank(l, 'memory') * 5;
export const extraPoints = (l: Legacy) => rank(l, 'oath');
export const dropBonus = (l: Legacy) => 1 + rank(l, 'fortune') * 0.15;
export const upgradeDiscount = (l: Legacy) => 1 - rank(l, 'anvil') * 0.08;
export const offlineHours = (l: Legacy) => 8 + rank(l, 'vigil') * 2;

/** Almas por renascer tendo alcançado esta fase. */
export const soulsFor = (stage: number) => (stage < REBIRTH_STAGE ? 0 : Math.floor((stage - 30) ** 1.35 / 2));
/** Próxima fase que rende mais almas. */
export function nextSoulStage(stage: number): number {
  let next = Math.max(stage + 1, REBIRTH_STAGE);
  while (soulsFor(next) <= soulsFor(stage)) next++;
  return next;
}
