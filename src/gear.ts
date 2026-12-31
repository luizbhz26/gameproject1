// Equipamentos: conteúdo e regras puras dos itens. O engine cuida de quando caem e de quem usa.
import { STAGES_PER_ZONE, ZONES, type Effect, type HeroId, type Mods, type Skill, type SkillFx } from './data';

export const SLOTS = ['weapon', 'armor', 'relic'] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { weapon: 'Arma', armor: 'Armadura', relic: 'Relíquia' };

export interface RarityDef {
  name: string; color: string;
  /** Multiplica o atributo principal e, de leve, os secundários. */
  power: number;
  affixes: number;
  /** Fragmentos ao desmanchar. */
  shards: number;
  /** Custo do primeiro aprimoramento. */
  upgrade: number;
}
export const RARITIES: RarityDef[] = [
  { name: 'Comum', color: '#b3aa9d', power: 1, affixes: 0, shards: 1, upgrade: 1 },
  { name: 'Incomum', color: '#86b873', power: 1.35, affixes: 1, shards: 3, upgrade: 2 },
  { name: 'Raro', color: '#6ba3e6', power: 1.8, affixes: 2, shards: 8, upgrade: 5 },
  { name: 'Épico', color: '#c184ee', power: 2.4, affixes: 3, shards: 20, upgrade: 12 },
  { name: 'Lendário', color: '#f5b04a', power: 3.1, affixes: 3, shards: 60, upgrade: 30 },
];
export const LEGENDARY = RARITIES.length - 1;
export const MAX_PLUS = 10;
export const BAG_SIZE = 40;

export interface Item {
  id: number;
  slot: Slot;
  rarity: number;
  /** Fase em que caiu: define a força do atributo principal. */
  level: number;
  plus: number;
  /** Índice do epíteto; em lendários, a zona de origem. */
  name: number;
  mods: Partial<Mods>;
  locked: boolean;
}

export type Gear = Partial<Record<Slot, Item>>;

// ---------- Lendários: um conjunto por chefe ----------

const one = (name: string, fx: SkillFx, cooldown: number, ...effects: Effect[]): Skill => ({ name, fx, cooldown, effects });

export interface Legend { name: string; skill: Skill }
export const LEGENDS: { color: number; items: Record<Slot, Legend> }[] = [
  { color: 0xff6a3c, items: {
    weapon: { name: 'Vigília de Oswin', skill: one('Golpe do Rei Morto', 'blade', 16, { do: 'damage', to: 'enemy', power: 3 }, { do: 'status', to: 'enemy', status: 'weaken', value: 0.2, time: 5 }) },
    armor: { name: 'Couraça do Último Muro', skill: one('Último Muro', 'bone', 18, { do: 'shield', to: 'allies', power: 0.1 }) },
    relic: { name: 'Coroa Partida', skill: one('Ordem Esquecida', 'blood', 20, { do: 'status', to: 'allies', status: 'rally', value: 0.15, time: 6 }) },
  } },
  { color: 0xa8e040, items: {
    weapon: { name: 'Espinho de Helga', skill: one('Seiva Negra', 'poison', 16, { do: 'status', to: 'enemies', status: 'poison', value: 0.4, time: 6 }) },
    armor: { name: 'Casca do Enforcado', skill: one('Carne Emprestada', 'poison', 16, { do: 'heal', to: 'hurt', power: 3 }) },
    relic: { name: 'Olho do Brejo', skill: one('Olhar Podre', 'poison', 18, { do: 'status', to: 'enemies', status: 'vulnerable', value: 0.12, time: 5 }) },
  } },
  { color: 0x9cd0ff, items: {
    weapon: { name: 'Ceifa Velada', skill: one('Corte de Prata', 'blade', 16, { do: 'damage', to: 'enemies', power: 1.6, drain: 0.3 }) },
    armor: { name: 'Manto de Ysolde', skill: one('Véu Partilhado', 'holy', 20, { do: 'status', to: 'allies', status: 'guard', value: 0.15, time: 5 }) },
    relic: { name: 'Lágrima de Prata', skill: one('Pranto', 'holy', 16, { do: 'heal', to: 'allies', power: 1.6 }) },
  } },
  { color: 0xff9a20, items: {
    weapon: { name: 'Fome de Azgaroth', skill: one('Devorar', 'fire', 15, { do: 'damage', to: 'weakest', power: 2.8, execute: 2 }) },
    armor: { name: 'Pele de Magma', skill: one('Crosta Ardente', 'fire', 18, { do: 'shield', to: 'self', power: 0.12 }, { do: 'status', to: 'enemies', status: 'burn', value: 0.3, time: 5 }) },
    relic: { name: 'Primeira Centelha', skill: one('Centelha', 'fire', 20, { do: 'status', to: 'allies', status: 'haste', value: 0.15, time: 6 }) },
  } },
];
export const legendOf = (item: Item): Legend | null => (item.rarity === LEGENDARY ? LEGENDS[item.name].items[item.slot] : null);

// ---------- Nomes ----------

const EPITHETS = [
  'das Cinzas', 'do Sino Mudo', 'de Vhar', 'do Coveiro', 'da Vigia', 'do Lobo Cego', 'da Última Vela', 'do Perjúrio', 'da Fome', 'do Cadafalso',
  'da Lua Partida', 'do Peregrino', 'da Cripta', 'do Corvo', 'da Penitência', 'do Eclipse',
];
const WEAPON_NOUN: Record<HeroId, string> = { knight: 'Espada', priestess: 'Turíbulo', pyromancer: 'Chama', huntress: 'Arco', necromancer: 'Foice', executioner: 'Machado' };

export const itemName = (item: Item, hero?: HeroId) =>
  legendOf(item)?.name ?? `${item.slot === 'weapon' && hero ? WEAPON_NOUN[hero] : SLOT_NAMES[item.slot]} ${EPITHETS[item.name]}`;

// ---------- Força ----------

/** Atributo principal: multiplica o ataque (arma), a vida (armadura) ou metade de cada (relíquia). */
export const mainValue = (item: Item) => (0.08 + 0.004 * item.level) * RARITIES[item.rarity].power * (1 + 0.1 * item.plus);

export function gearBonus(gear: Gear = {}): { hp: number; atk: number } {
  const relic = gear.relic ? mainValue(gear.relic) / 2 : 0;
  return { atk: (gear.weapon ? mainValue(gear.weapon) : 0) + relic, hp: (gear.armor ? mainValue(gear.armor) : 0) + relic };
}

type Roll = [keyof Mods, number, number];
const AFFIXES: Record<Slot, Roll[]> = {
  weapon: [['crit', 0.02, 0.05], ['critDmg', 0.08, 0.2], ['haste', 0.03, 0.08], ['boss', 0.05, 0.12], ['lifesteal', 0.01, 0.025], ['skill', 0.05, 0.1]],
  armor: [['guard', 0.02, 0.04], ['regen', 0.001, 0.003], ['thorns', 0.04, 0.1], ['hp', 0.05, 0.1], ['cdr', 0.02, 0.05]],
  relic: [['cdr', 0.03, 0.07], ['skill', 0.05, 0.12], ['heal', 0.05, 0.12], ['haste', 0.02, 0.06], ['crit', 0.02, 0.04]],
};
export const MOD_KEYS: Record<Slot, (keyof Mods)[]> = {
  weapon: AFFIXES.weapon.map((a) => a[0]), armor: AFFIXES.armor.map((a) => a[0]), relic: AFFIXES.relic.map((a) => a[0]),
};

/** Nota única para comparar itens do mesmo espaço. */
export function itemScore(item: Item): number {
  let score = mainValue(item);
  for (const [key, , high] of AFFIXES[item.slot]) score += ((item.mods[key] ?? 0) / high) * 0.05;
  return score + (item.rarity === LEGENDARY ? 0.15 : 0);
}

export const upgradeCost = (item: Item) => Math.ceil(RARITIES[item.rarity].upgrade * 1.35 ** item.plus);
/** Desmanchar devolve metade do que foi gasto em aprimoramentos. */
export function salvageValue(item: Item): number {
  let spent = 0;
  for (let plus = 0; plus < item.plus; plus++) spent += upgradeCost({ ...item, plus });
  return RARITIES[item.rarity].shards + Math.floor(spent / 2);
}

// ---------- Queda ----------

export type DropKind = 'normal' | 'elite' | 'boss' | 'firstBoss';
export const DROPS: Record<DropKind, { chance: number; weights: number[] }> = {
  normal: { chance: 0.1, weights: [62, 27, 9, 1.8, 0.2] },
  elite: { chance: 0.35, weights: [15, 48, 28, 8, 1] },
  boss: { chance: 0.45, weights: [0, 45, 38, 13, 4] },
  firstBoss: { chance: 1, weights: [0, 0, 70, 24, 6] },
};

export function rollItem(kind: DropKind, stage: number, id: number, rng: () => number, luck = 1): Item | null {
  const { chance, weights } = DROPS[kind];
  if (rng() >= chance * luck) return null;
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  let rarity = weights.findIndex((w) => (roll -= w) < 0);
  if (rarity < 0) rarity = weights.length - 1;
  return makeItem(rarity, stage, id, rng);
}

export function makeItem(rarity: number, stage: number, id: number, rng: () => number): Item {
  const slot = SLOTS[Math.floor(rng() * SLOTS.length)];
  const pool = [...AFFIXES[slot]];
  const mods: Partial<Mods> = {};
  for (let i = 0; i < RARITIES[rarity].affixes; i++) {
    const [key, low, high] = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    mods[key] = Math.round((low + (high - low) * rng()) * 1e4) / 1e4;
  }
  const zone = Math.floor((stage - 1) / STAGES_PER_ZONE) % ZONES.length;
  return { id, slot, rarity, level: stage, plus: 0, name: rarity === LEGENDARY ? zone : Math.floor(rng() * EPITHETS.length), mods, locked: false };
}

/** Lê um item salvo; null se algum campo não fizer sentido. */
export function parseItem(raw: unknown): Item | null {
  const r = raw as Item;
  const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
  if (!r || typeof r !== 'object' || !SLOTS.includes(r.slot) || !int(r.id, 1, Number.MAX_SAFE_INTEGER) || !int(r.rarity, 0, LEGENDARY)
    || !int(r.level, 1, 1e6) || !int(r.plus, 0, MAX_PLUS) || !int(r.name, 0, (r.rarity === LEGENDARY ? LEGENDS : EPITHETS).length - 1)) return null;
  const mods: Partial<Mods> = {};
  for (const [key, , high] of AFFIXES[r.slot]) {
    const v = r.mods?.[key];
    if (typeof v === 'number' && v > 0) mods[key] = Math.min(v, high);
  }
  return { id: r.id, slot: r.slot, rarity: r.rarity, level: r.level, plus: r.plus, name: r.name, mods, locked: r.locked === true };
}

