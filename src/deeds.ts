// Feitos e coleção: metas de longo prazo que atravessam as vidas. Regras puras.
import { HERO_IDS } from './data';
import { LEGENDARY, LEGENDS, SLOTS, type Item } from './gear';
import { CLASS_SETS } from './sets';
import { sealCount, type Seals } from './trials';

/** O que só dá para saber contando. */
export const TALLIES = ['kills', 'bosses', 'elites', 'falls', 'ultimates', 'upgrades'] as const;
export type Tally = Record<(typeof TALLIES)[number], number>;
export const emptyTally = (): Tally => ({ kills: 0, bosses: 0, elites: 0, falls: 0, ultimates: 0, upgrades: 0 });

/** O pedaço do save que os feitos olham. */
export interface Ledger { tally: Tally; found: string[]; seals: Seals; bestStage: number; rebirths: number; levels: Partial<Record<string, number>>; memories: Partial<Record<string, number>>; feats: Feats }

export const FEAT_IDS = ['depth', 'kills', 'bosses', 'elites', 'ultimates', 'mastery', 'company', 'rebirths', 'falls', 'upgrades', 'collection', 'trials'] as const;
export type FeatId = (typeof FEAT_IDS)[number];
/** Marcos já alcançados de cada feito: nunca voltam atrás. */
export type Feats = Partial<Record<FeatId, number>>;

export interface Feat { name: string; lore: string; unit: string; marks: number[]; value: (s: Ledger) => number }
export const FEATS: Record<FeatId, Feat> = {
  depth: { name: 'Mais Fundo', lore: 'O chão sempre teve outro chão.', unit: 'fases alcançadas', marks: [10, 20, 40, 60, 80, 100, 130, 160], value: (s) => s.bestStage },
  kills: { name: 'Coveiro', lore: 'Alguém precisa contar.', unit: 'inimigos abatidos', marks: [100, 1_000, 5_000, 25_000, 100_000, 500_000], value: (s) => s.tally.kills },
  bosses: { name: 'Regicida', lore: 'Coroas pesam mais na mão de quem as tira.', unit: 'chefes derrotados', marks: [1, 10, 50, 250, 1_000, 5_000], value: (s) => s.tally.bosses },
  elites: { name: 'Caçador de Dons', lore: 'O dom não os salvou.', unit: 'elites abatidos', marks: [5, 50, 250, 1_000, 5_000], value: (s) => s.tally.elites },
  ultimates: { name: 'Última Palavra', lore: 'Guardar a força também é usá-la.', unit: 'supremas lançadas', marks: [10, 100, 1_000, 10_000, 50_000], value: (s) => s.tally.ultimates },
  mastery: { name: 'Mão Calejada', lore: 'O braço lembra antes da cabeça.', unit: 'níveis no herói mais forte', marks: [10, 25, 45, 70, 100, 140], value: (s) => Math.max(...HERO_IDS.map((id) => Math.max(s.levels[id] ?? 0, s.memories[id] ?? 0))) },
  company: { name: 'Companhia Completa', lore: 'Seis sombras, uma fogueira.', unit: 'heróis encontrados', marks: [4, 5, 6], value: (s) => HERO_IDS.filter((id) => s.levels[id] !== undefined).length },
  rebirths: { name: 'Outra Vez', lore: 'Vhar acorda no primeiro dia.', unit: 'renascimentos', marks: [1, 3, 6, 10, 20, 40], value: (s) => s.rebirths },
  falls: { name: 'Cair Também Ensina', lore: 'As cinzas já sabem o caminho.', unit: 'quedas do grupo', marks: [1, 20, 100, 500], value: (s) => s.tally.falls },
  upgrades: { name: 'Ferro Dobrado', lore: 'O martelo não pergunta.', unit: 'aprimoramentos na forja', marks: [1, 25, 100, 400, 1_500], value: (s) => s.tally.upgrades },
  collection: { name: 'Relicário', lore: 'Cada peça foi de alguém.', unit: 'peças descobertas', marks: [1, 12, 30, 50, 78], value: (s) => s.found.length },
  trials: { name: 'Provado', lore: 'Eles esperaram. Você voltou.', unit: 'selos de provação', marks: [1, 4, 8, 16, 32, 64], value: (s) => sealCount(s.seals) },
};
/** Cinzas a mais por marco. */
export const MARK_GOLD = 0.02;
export const markCount = (feats: Feats) => FEAT_IDS.reduce((n, id) => n + (feats[id] ?? 0), 0);
export const marksMet = (feat: Feat, s: Ledger) => { const v = feat.value(s); return feat.marks.filter((m) => v >= m).length; };

// ---------- Coleção ----------

/** Página da coleção: três peças; completa, fortalece o grupo para sempre. */
export interface Page { key: string; zone?: number; hero?: (typeof HERO_IDS)[number]; set?: number }
export const PAGES: Page[] = [...LEGENDS.map((_, zone) => ({ key: `z${zone}`, zone })), ...HERO_IDS.flatMap((hero) => CLASS_SETS[hero].map((_, set) => ({ key: `${hero}${set}`, hero, set })))];
export const PAGE_POWER = 0.01;
/** Chave da peça na coleção, ou null se é um item comum. */
export const pieceKey = (item: Pick<Item, 'hero' | 'name' | 'slot' | 'rarity'>) =>
  item.hero ? `${item.hero}${item.name}.${item.slot}` : item.rarity === LEGENDARY ? `z${item.name}.${item.slot}` : null;
export const PIECES = new Set(PAGES.flatMap((p) => SLOTS.map((s) => `${p.key}.${s}`)));
export const pageFull = (found: string[], page: Page) => SLOTS.every((s) => found.includes(`${page.key}.${s}`));
export const fullPages = (found: string[]) => PAGES.filter((p) => pageFull(found, p)).length;
