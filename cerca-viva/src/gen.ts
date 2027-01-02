// Geração procedural: a mesma semente dá sempre a mesma estrada.
import { BOSSES, FOES, JOB_IDS, PLACES, PLACE_IDS, RES, SKIES, TRAIT_IDS, WEAPONS, WEAPON_IDS, type Build, type FoeId, type Job, type PlaceDef, type PlaceId, type Res, type Sky, type Task, type Trait, type WeaponId } from './data';

export type Rng = () => number;
export function seeded(seed: number): Rng {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (...parts: number[]) => {
  let h = 0x811c9dc5;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x01000193); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return h >>> 0;
};
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)];
export const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
export function weighted<K extends string>(r: Rng, table: Partial<Record<K, number>>): K {
  const rows = (Object.entries(table) as [K, number][]).filter(([, w]) => w > 0);
  let roll = r() * rows.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of rows) if ((roll -= w) < 0) return k;
  return rows[rows.length - 1][0];
}

// ---------- Gente ----------

export interface Weapon { id: number; type: WeaponId; tier: number }
export interface Person { id: number; name: string; job: Job; trait: Trait; seed: number; level: number; xp: number; hp: number; hurt: number; task: Task; weapon: Weapon | null }
export type Secret = 'nada' | 'mordida' | 'ladrao';
export type Demand = { res: Res; n: number } | { build: Build; level: number } | null;
export interface Stranger { person: Person; secret: Secret; clue: string; demand: Demand }

const NAMES = ['Aline', 'Bento', 'Caio', 'Dandara', 'Elias', 'Fabi', 'Gil', 'Helena', 'Iara', 'Jonas', 'Kelly', 'Lázaro', 'Mara', 'Nino', 'Odete', 'Pietra', 'Quim', 'Rosa', 'Saulo', 'Tainá', 'Ubirajara', 'Vera', 'Wesley', 'Yuri', 'Zélia', 'Ivo', 'Cida', 'Dirceu', 'Edna', 'Jandira', 'Téo', 'Lurdes', 'Murilo', 'Neide', 'Raul', 'Socorro', 'Tonho', 'Valdir', 'Duda', 'Ariel'];
export function makePerson(r: Rng, id: number, taken: string[] = [], job?: Job): Person {
  const free = NAMES.filter((n) => !taken.includes(n));
  return { id, name: pick(r, free.length ? free : NAMES), job: job ?? pick(r, JOB_IDS), trait: pick(r, TRAIT_IDS), seed: Math.floor(r() * 1e9), level: 1, xp: 0, hp: 1, hurt: 0, task: 'sucata', weapon: null };
}

const CLUES: Record<Secret, string[]> = {
  nada: ['Mostra as mãos vazias antes de falar.', 'Traz um cachorro de pelúcia na mochila.', 'Pergunta primeiro pela saúde de vocês.', 'Sabe o nome de todas as plantas da beira da estrada.', 'Dormiu três noites em cima de um caminhão.'],
  mordida: ['Não deixa ninguém chegar perto do braço esquerdo.', 'Sua frio, mesmo na sombra.', 'Manga comprida no calor, e um cheiro de álcool.'],
  ladrao: ['Conta as latas do depósito com os olhos.', 'Já sabe onde fica o portão dos fundos.', 'A história muda um pouco cada vez que conta.'],
};
export function makeStranger(r: Rng, id: number, km: number, taken: string[]): Stranger {
  const person = makePerson(r, id, taken);
  person.level = Math.max(1, Math.round(km * (0.35 + r() * 0.3)));
  if (r() < 0.55) person.weapon = makeWeapon(r, id + 1, km);
  const roll = r(), secret: Secret = roll < 0.13 ? 'mordida' : roll < 0.25 ? 'ladrao' : 'nada';
  // A pista quase sempre é verdadeira; às vezes gente honesta só parece estranha.
  const clue = pick(r, CLUES[secret === 'nada' && r() < 0.14 ? (r() < 0.5 ? 'mordida' : 'ladrao') : secret]);
  const d = r();
  const demand: Demand = d < 0.4 ? null
    : d < 0.75 ? (() => { const res = pick(r, ['comida', 'remedio', 'municao'] as const); return { res, n: Math.round((res === 'remedio' ? 4 : 10) * (1 + km * 0.06)) }; })()
      : { build: pick(r, ['cerca', 'dormitorio', 'horta', 'enfermaria'] as const), level: Math.max(1, Math.min(8, Math.round(1 + km / 6))) };
  return { person, secret, clue, demand };
}
export function makeWeapon(r: Rng, id: number, km: number, good = false): Weapon {
  const table: Partial<Record<WeaponId, number>> = {};
  for (const w of WEAPON_IDS) if (WEAPONS[w].from <= km + (good ? 3 : 0)) table[w] = w === 'faca' ? 0.5 : 1;
  return { id, type: weighted(r, table), tier: Math.max(1, Math.round(km / 4 + (good ? 1 : 0) + r())) };
}

// ---------- Estrada ----------

export type Node =
  | { kind: 'horda'; foes: FoeId[] }
  | { kind: 'achado'; loot: Partial<Record<Res, number>>; weapon: boolean }
  | { kind: 'gente' }
  | { kind: 'vizinhos' };
export interface Stage { km: number; seed: number; place: PlaceId; name: string; sky: Sky; nodes: Node[]; danger: number; boss: boolean }

function makeHorde(r: Rng, place: PlaceDef, km: number, size: number): FoeId[] {
  const table: Partial<Record<FoeId, number>> = { ...place.foes };
  if (km < 3) { delete table.inchado; delete table.gritador; delete table.blindado; }
  const n = Math.max(1, Math.min(8, Math.round(size * (1.3 + km * 0.09 + r() * 1.3))));
  return Array.from({ length: n }, () => weighted(r, table));
}

export function makeStage(seed: number, km: number, route: number, force?: PlaceId): Stage {
  const s = hash(seed, km, route), r = seeded(s);
  const boss = !force && km % 5 === 0;
  const options: Partial<Record<PlaceId, number>> = {};
  for (const id of PLACE_IDS) if (PLACES[id].from <= km) options[id] = 1;
  const id = force ?? (boss ? 'bloqueio' : weighted(r, options));
  const place: PlaceDef = PLACES[id];
  const skies = Object.fromEntries(Object.entries(SKIES).map(([k, v]) => [k, v.weight])) as Record<Sky, number>;
  const sky: Sky = km === 1 ? 'limpo' : weighted(r, skies);
  const size = place.danger * SKIES[sky].foes;
  const nodes: Node[] = [];
  const horde = (k = 1) => nodes.push({ kind: 'horda', foes: makeHorde(r, place, km, size * k) });
  const find = (k = 1) => {
    const loot: Partial<Record<Res, number>> = {}, grow = (0.85 + r() * 0.4) * (1 + km * 0.07) * SKIES[sky].loot * k;
    for (const res of RES) {
      const base = place.loot[res]; if (!base) continue;
      const n = base * grow, whole = Math.floor(n) + (r() < n % 1 ? 1 : 0);
      if (whole) loot[res] = whole;
    }
    nodes.push({ kind: 'achado', loot, weapon: r() < (place.weapons ?? 0.07) });
  };
  horde(0.8); find();
  const extras = int(r, 1, 3);
  for (let i = 0; i < extras; i++) {
    const roll = r();
    if (force) { horde(); find(); }
    else if (!boss && roll < 0.1 + 0.07 * (place.people ?? 0)) nodes.push({ kind: 'gente' });
    else if (!boss && km > 1 && roll < 0.24 + 0.07 * (place.people ?? 0)) nodes.push({ kind: 'vizinhos' });
    else if (roll < 0.65) horde(); else find(0.7);
  }
  if (boss) nodes.push({ kind: 'horda', foes: [BOSSES[(km / 5 - 1) % BOSSES.length], 'andarilho'] });
  else horde(1.15);
  find(boss ? 1.6 : 1);
  return { km, seed: s, place: id, name: force ? '' : `${id === 'bairro' ? '' : place.name + ' '}${pick(r, place.names)}`, sky, nodes, danger: size, boss };
}
/** Trechos à escolha no próximo quilômetro; bloqueio não tem desvio. */
export function makeRoutes(seed: number, km: number): Stage[] {
  if (km % 5 === 0) return [makeStage(seed, km, 0)];
  const out: Stage[] = [];
  for (let i = 0; out.length < 3 && i < 12; i++) {
    const s = makeStage(seed, km, i);
    if (!out.some((o) => o.place === s.place)) out.push(s);
  }
  return out;
}

// ---------- Vizinhos ----------

export interface Offer { give: Res; giveN: number; get: Res; getN: number }
export interface Camp { id: number; name: string; people: number; bond: number; km: number; seed: number; offer: Offer | null; refresh: number }
const CAMP_A = ['Galpão', 'Quilombo', 'Ocupação', 'Rancho', 'Balsa', 'Mutirão', 'Torre', 'Estação'];
const CAMP_B = ['do Rio Seco', 'das Antenas', 'da Dona Zefa', 'do Trevo', 'do Silo', 'da Pedreira', 'dos Caminhoneiros', 'da Igrejinha', 'do Circo', 'da Represa'];
export function makeCamp(r: Rng, id: number, km: number, taken: string[]): Camp {
  let name = '';
  for (let i = 0; i < 20 && (!name || taken.includes(name)); i++) name = `${pick(r, CAMP_A)} ${pick(r, CAMP_B)}`;
  return { id, name, people: int(r, 4, 9) + Math.floor(km / 5), bond: int(r, 8, 62), km, seed: Math.floor(r() * 1e9), offer: makeOffer(r, km, 40), refresh: 300 };
}
const WORTH: Stock2 = { comida: 1, sucata: 1.1, municao: 1.1, remedio: 2, pecas: 5, molotov: 7 };
type Stock2 = Record<Res, number>;
export function makeOffer(r: Rng, km: number, bond: number): Offer {
  const give = pick(r, ['comida', 'sucata', 'municao', 'remedio'] as const);
  const get = pick(r, RES.filter((x) => x !== give));
  const value = (12 + r() * 14) * (1 + km * 0.06), fair = 0.75 + bond * 0.006;
  return { give, giveN: Math.max(1, Math.round(value / WORTH[give])), get, getN: Math.max(1, Math.round((value * fair) / WORTH[get])) };
}
export const foeScale = (km: number) => ({ hp: 1.1 ** (km - 1), dmg: 1.075 ** (km - 1) });
export const isHuman = (id: FoeId) => 'human' in FOES[id];
