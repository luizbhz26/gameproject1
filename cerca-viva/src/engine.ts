// Simulação do jogo inteiro: acampamento, estrada, invasões e ações do jogador.
import {
  BUILDS, FOES, GOAL_KM, JOBS, MAX_PARTY, MOLOTOV_COST, RADIO, RES, RES_NAME, SKIES, TRAITS, WEAPONS, beds, buildCost, cap, farmRate, fenceMax, healRate, radioEvery, tierMul, upgradeCost,
  type Bonus, type Build, type FoeDef, type FoeId, type Res, type Stock, type Task, type WeaponDef,
} from './data';
import { RUN, advance, alliesLeft, burn, foesLeft, step, type Battle, type Ctx, type Ev, type Tone, type Unit, FENCE_X, LANES } from './battle';
import { foeScale, makeCamp, makeOffer, makePerson, makeRoutes, makeStage, makeStranger, makeWeapon, pick, type Camp, type Person, type Rng, type Secret, type Stage, type Stranger, type Weapon } from './gen';

export const PACKED = ['comida', 'municao', 'remedio', 'molotov'] as const;
export type Packed = (typeof PACKED)[number];
export type Pack = Record<Packed, number>;
export interface Orders { full: boolean; hurt: boolean; again: boolean; fire: boolean; route: 'segura' | 'falta' | 'rica' }
export interface Trip {
  stage: Stage; node: number; phase: 'walk' | 'fight' | 'stop' | 'back'; t: number; dist: number; members: number[]; bag: Stock; weapons: Weapon[];
  pack: Pack; battle: Battle | null; routes: Stage[]; pick: number; camp: number | null; hungry: boolean; wiped: boolean; why: string; kills: number;
}
export interface Log { at: number; text: string; tone: Tone }
export interface State {
  version: 1; seed: number; rng: number; time: number; next: number;
  res: Stock; people: Person[]; builds: Record<Build, number>; fence: number; gate: Stranger[]; camps: Camp[]; stash: Weapon[];
  trip: Trip | null; pack: Pack; orders: Orders; start: number; maxKm: number;
  raid: { in: number; won: number; foe: number | null; battle: Battle | null }; alarm: boolean;
  secrets: Record<number, { kind: Secret; in: number }>; signal: number; radio: number; goal: number; log: Log[]; kills: number; fallen: number;
}

export const WALK = 1.5, STOP = 1, BACK = 5.5;
export const RAID_EVERY = 330, WARN = 60;
const zero = (): Stock => ({ comida: 0, sucata: 0, municao: 0, remedio: 0, pecas: 0, molotov: 0 });
const rngOf = (s: State): Rng => () => {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function newGame(seed: number): State {
  const s: State = {
    version: 1, seed, rng: seed, time: 0, next: 1, res: { comida: 40, sucata: 20, municao: 50, remedio: 4, pecas: 0, molotov: 2 }, people: [],
    builds: { cerca: 0, torre: 0, horta: 0, dormitorio: 0, deposito: 0, oficina: 0, enfermaria: 0, radio: 0 }, fence: fenceMax(0), gate: [], camps: [], stash: [],
    trip: null, pack: { comida: 12, municao: 40, remedio: 2, molotov: 1 }, orders: { full: true, hurt: true, again: false, fire: false, route: 'falta' }, start: 1, maxKm: 0,
    raid: { in: 300, won: 0, foe: null, battle: null }, alarm: false, secrets: {}, signal: 200, radio: 0, goal: 0, log: [], kills: 0, fallen: 0,
  };
  const r = rngOf(s);
  (['seguranca', 'esporte', 'roca'] as const).forEach((job, i) => {
    const p = makePerson(r, s.next++, s.people.map((q) => q.name), job);
    p.task = i < 2 ? 'busca' : 'horta';
    p.weapon = { id: s.next++, type: (['pistola', 'taco', 'faca'] as const)[i], tier: 1 };
    s.people.push(p);
  });
  say(s, [], 'O posto ainda tem telhado, água e uma cerca torta. Serve.', 'neutro');
  return s;
}

// ---------- Consultas ----------

export function bonus(p: Person, k: keyof Bonus): number { return ((JOBS[p.job].bonus as Bonus)[k] ?? 1) * ((TRAITS[p.trait].bonus as Bonus)[k] ?? 1); }
export const maxHp = (p: Person) => 75 * 1.08 ** (p.level - 1) * bonus(p, 'hp');
const gun = (p: Person): WeaponDef => WEAPONS[p.weapon?.type ?? 'faca'];
export const damage = (p: Person) => (p.weapon ? gun(p).dmg * tierMul(p.weapon.tier) : 4) * 1.05 ** (p.level - 1) * bonus(p, 'fight');
export const xpNeed = (level: number) => Math.round(13 * 1.29 ** (level - 1));
export const away = (s: State, p: Person) => !!s.trip?.members.includes(p.id);
export const partyOf = (s: State) => s.people.filter((p) => p.task === 'busca');
export const bagCap = (s: State, ids: number[]) => s.people.reduce((a, p) => a + (ids.includes(p.id) ? 20 + 3 * p.level : 0), 25);
export const bagUsed = (t: Trip) => RES.reduce((a, r) => a + t.bag[r], 0);
export const limit = (s: State) => cap(s.builds.deposito);
export const can = (s: State, cost: Partial<Stock>) => RES.every((r) => s.res[r] >= (cost[r] ?? 0));
export const fed = (s: State) => s.res.comida > 0;
export const repairCost = (s: State) => Math.ceil((fenceMax(s.builds.cerca) - s.fence) / (7 * 1.15 ** s.builds.cerca));
export const defenders = (s: State) => s.people.filter((p) => !away(s, p) && !p.hurt && p.hp > 0.15 && (p.task === 'guarda' || p.task === 'busca' || s.alarm));
/** Quanto cada coisa rende ou gasta por minuto no acampamento. */
export function rates(s: State): Stock {
  const out = zero(), eff = fed(s) ? 1 : 0.5;
  for (const p of s.people) {
    if (away(s, p)) continue;
    out.comida -= 0.9 * bonus(p, 'food');
    if (p.hurt || (s.alarm && s.raid.battle)) continue;
    if (p.task === 'horta') out.comida += farmRate(s.builds.horta) * bonus(p, 'farm') * eff;
    if (p.task === 'sucata') out.sucata += (7 + s.maxKm * 0.3) * bonus(p, 'loot') * eff;
    if (p.task === 'oficina' && s.builds.oficina && s.res.sucata > 0) { const n = (4 + s.builds.oficina) * bonus(p, 'craft') * eff; out.municao += n; out.sucata -= n * 0.4; }
    if (p.task === 'enfermaria' && s.builds.enfermaria) out.remedio += (0.6 + 0.15 * s.builds.enfermaria) * bonus(p, 'heal') * eff;
  }
  return out;
}
export const raidPower = (s: State) => 1 + Math.min(s.raid.won, 30) * 0.15 + s.maxKm * 0.5;
export const cured = (s: State) => s.builds.enfermaria >= 2;

function say(s: State, out: Ev[], text: string, tone: Tone = 'neutro') {
  s.log.unshift({ at: s.time, text, tone });
  s.log.length = Math.min(s.log.length, 60);
  out.push({ t: 'log', text, tone });
}
function gain(s: State, res: Res, n: number) { s.res[res] = Math.max(s.res[res], Math.min(limit(s), s.res[res] + n)); }
function pay(s: State, cost: Partial<Stock>) { for (const r of RES) s.res[r] -= cost[r] ?? 0; }
function teach(out: Ev[], p: Person, xp: number) {
  p.xp += xp * bonus(p, 'xp');
  while (p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; p.hp = Math.min(1, p.hp + 0.25); out.push({ t: 'level', who: p.id }); }
}

// ---------- Ações do jogador ----------

export function setTask(s: State, id: number, task: Task): string | null {
  const p = s.people.find((q) => q.id === id);
  if (!p) return null;
  if (away(s, p)) return `${p.name} está na estrada.`;
  if (task === 'busca' && p.task !== 'busca' && partyOf(s).length >= MAX_PARTY) return `O grupo de busca leva até ${MAX_PARTY} pessoas.`;
  if (task === 'oficina' && !s.builds.oficina) return 'Construa a oficina primeiro.';
  if (task === 'enfermaria' && !s.builds.enfermaria) return 'Construa a enfermaria primeiro.';
  p.task = task;
  return null;
}
export function depart(s: State, out: Ev[] = [], camp: number | null = null): string | null {
  if (s.trip) return 'O grupo já está na estrada.';
  const going = partyOf(s).filter((p) => !p.hurt && p.hp > 0.2);
  if (!going.length) return 'Ninguém em condições de sair.';
  if (s.raid.battle) return 'Tem invasão na cerca. O grupo fica até acabar.';
  const pack = {} as Pack;
  for (const r of PACKED) { pack[r] = Math.min(Math.floor(s.res[r]), s.pack[r]); s.res[r] -= pack[r]; }
  const target = s.camps.find((c) => c.id === camp);
  const stage = target ? { ...makeStage(s.seed, Math.max(3, target.km), 900 + target.id, 'vizinho'), name: target.name } : makeRoutes(s.seed, s.start)[0];
  s.trip = { stage, node: 0, phase: 'walk', t: 0, dist: 0, members: going.map((p) => p.id), bag: zero(), weapons: [], pack, battle: null, routes: [], pick: 0, camp: target ? target.id : null, hungry: false, wiped: false, why: '', kills: 0 };
  if (!target) plan(s, s.trip);
  eat(s, s.trip);
  say(s, out, `${list(going.map((p) => p.name))} ${going.length > 1 ? 'saíram' : 'saiu'} para ${target ? 'atacar ' + target.name : stage.name}.`);
  return null;
}
const list = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`);
export function recall(s: State, why = 'Chamada do acampamento.') { const t = s.trip; if (!t || t.phase === 'back') return; t.phase = 'back'; t.t = 0; t.battle = null; t.why = why; }
export function throwFire(s: State, out: Ev[], camp: boolean): boolean {
  const b = camp ? s.raid.battle : s.trip?.battle, from: { molotov: number } | undefined = camp ? s.res : s.trip?.pack;
  if (!b || !from || from.molotov < 1 || !burn(b, ctxOf(s, out, camp))) return false;
  from.molotov--;
  return true;
}
export function build(s: State, id: Build): boolean {
  const l = s.builds[id], cost = buildCost(id, l);
  if (l >= BUILDS[id].max || !can(s, cost)) return false;
  pay(s, cost);
  s.builds[id]++;
  if (id === 'cerca') s.fence += fenceMax(l + 1) - fenceMax(l);
  return true;
}
export function repair(s: State): boolean {
  const cost = Math.min(repairCost(s), Math.floor(s.res.sucata));
  if (cost < 1) return false;
  s.res.sucata -= cost;
  s.fence = Math.min(fenceMax(s.builds.cerca), s.fence + cost * 7 * 1.15 ** s.builds.cerca);
  return true;
}
export function brew(s: State): boolean {
  if (!s.builds.oficina || s.res.sucata < MOLOTOV_COST || s.res.molotov >= limit(s)) return false;
  s.res.sucata -= MOLOTOV_COST; s.res.molotov++;
  return true;
}
export function whyNot(s: State, g: Stranger): string | null {
  if (s.people.length >= beds(s.builds.dormitorio)) return 'Não há cama livre.';
  const d = g.demand;
  if (!d) return null;
  if ('res' in d) return s.res[d.res] >= d.n ? null : `Faltam ${Math.ceil(d.n - s.res[d.res])} de ${RES_NAME[d.res].toLowerCase()}.`;
  return s.builds[d.build] >= d.level ? null : `Só entra com ${BUILDS[d.build].name.toLowerCase()} no nível ${d.level}.`;
}
export function answer(s: State, id: number, yes: boolean, out: Ev[] = []): string | null {
  const g = s.gate.find((x) => x.person.id === id);
  if (!g) return null;
  if (yes) {
    const no = whyNot(s, g);
    if (no) return no;
    if (g.demand && 'res' in g.demand) s.res[g.demand.res] -= g.demand.n;
    g.person.task = 'sucata';
    s.people.push(g.person);
    if (g.secret !== 'nada') s.secrets[g.person.id] = { kind: g.secret, in: g.secret === 'mordida' ? 80 : 160 };
    say(s, out, `${g.person.name} agora dorme no acampamento.`, 'bom');
  } else say(s, out, `${g.person.name} seguiu pela estrada.`);
  s.gate = s.gate.filter((x) => x !== g);
  return null;
}
function drop(s: State, p: Person) {
  s.people = s.people.filter((q) => q !== p);
  delete s.secrets[p.id];
  if (p.weapon) s.stash.push(p.weapon);
}
export function dismiss(s: State, id: number, out: Ev[] = []): string | null {
  const p = s.people.find((q) => q.id === id);
  if (!p) return null;
  if (away(s, p)) return `${p.name} está na estrada.`;
  if (s.people.length < 2) return 'Alguém precisa ficar.';
  drop(s, p);
  say(s, out, `${p.name} foi embora com um cantil e um aperto de mão.`);
  return null;
}
export function equip(s: State, who: number, weapon: number | null) {
  const p = s.people.find((q) => q.id === who);
  if (!p || away(s, p)) return;
  const w = s.stash.find((x) => x.id === weapon) ?? null;
  if (weapon !== null && !w) return;
  if (p.weapon) s.stash.push(p.weapon);
  p.weapon = w;
  s.stash = s.stash.filter((x) => x !== w);
}
export const scrapValue = (w: Weapon) => Math.round(5 * 1.3 ** (w.tier - 1));
export function scrap(s: State, id: number) { const w = s.stash.find((x) => x.id === id); if (!w) return; gain(s, 'sucata', scrapValue(w)); s.stash = s.stash.filter((x) => x !== w); }
export function upgrade(s: State, who: number): string | null {
  const p = s.people.find((q) => q.id === who), w = p?.weapon;
  if (!p || !w) return null;
  if (away(s, p)) return `${p.name} está na estrada.`;
  if (!s.builds.oficina) return 'Construa a oficina primeiro.';
  if (w.tier > s.builds.oficina) return `Exige oficina no nível ${w.tier}.`;
  const cost = upgradeCost(w.tier);
  if (!can(s, cost)) return 'Faltam sucata ou peças.';
  pay(s, cost);
  w.tier++;
  return null;
}
/** Marca um inimigo para o grupo concentrar os golpes. */
export function markFoe(s: State, camp: boolean, id: number) { const b = camp ? s.raid.battle : s.trip?.battle; if (b) b.mark = b.mark === id ? undefined : id; }
export const weaponScore = (w: Weapon) => { const d: WeaponDef = WEAPONS[w.type]; return ((d.dmg * tierMul(w.tier)) / d.cd) * (d.range > 40 ? 1.2 : 1) * (1 + ((d.hits ?? 1) - 1) * 0.25); };
/** Melhor arma para cada um, começando pelo grupo de busca. */
export function armAll(s: State) {
  const people = [...s.people].filter((p) => !away(s, p)).sort((a, b) => +(b.task === 'busca') - +(a.task === 'busca') || +(b.task === 'guarda') - +(a.task === 'guarda') || damage(b) - damage(a));
  for (const p of people) if (p.weapon) { s.stash.push(p.weapon); p.weapon = null; }
  // Com pouca munição, arma de fogo vale menos que um bom machado.
  const dry = s.res.municao < 30, worth = (w: Weapon) => weaponScore(w) * (dry && WEAPONS[w.type].ammo ? 0.35 : 1);
  s.stash.sort((a, b) => worth(b) - worth(a));
  for (const p of people) p.weapon = s.stash.shift() ?? null;
}
export function trade(s: State, id: number, out: Ev[] = []): boolean {
  const c = s.camps.find((x) => x.id === id), o = c?.offer;
  if (!c || !o || s.res[o.give] < o.giveN) return false;
  s.res[o.give] -= o.giveN; gain(s, o.get, o.getN);
  c.offer = null; c.bond = Math.min(100, c.bond + 6);
  say(s, out, `Troca feita com ${c.name}.`, 'bom');
  return true;
}
export const giftCost = (c: Camp) => Math.round(10 * (1 + c.km * 0.07));
export function gift(s: State, id: number, out: Ev[] = []): boolean {
  const c = s.camps.find((x) => x.id === id);
  if (!c || c.bond >= 100 || s.res.comida < giftCost(c)) return false;
  s.res.comida -= giftCost(c); c.bond = Math.min(100, c.bond + 10);
  say(s, out, `${c.name} recebeu a comida.`, 'bom');
  return true;
}
export const stance = (c: Camp) => (c.bond >= 70 ? 'Aliado' : c.bond >= 25 ? 'Cauteloso' : 'Hostil');

// ---------- Metas ----------

export interface Goal { text: string; done: (s: State) => boolean; gift: Partial<Stock> }
export const GOALS: Goal[] = [
  { text: 'Mande o grupo de busca para a estrada', done: (s) => !!s.trip || s.maxKm > 0, gift: { municao: 15 } },
  { text: 'Limpe o quilômetro 1', done: (s) => s.maxKm >= 1, gift: { sucata: 20 } },
  { text: 'Reforce a cerca antes da primeira invasão', done: (s) => s.builds.cerca >= 1, gift: { comida: 15 } },
  { text: 'Construa a horta', done: (s) => s.builds.horta >= 1, gift: { sucata: 20 } },
  { text: 'Resista a uma invasão', done: (s) => s.raid.won >= 1, gift: { sucata: 30, molotov: 1 } },
  { text: 'Tenha quatro pessoas no acampamento', done: (s) => s.people.length >= 4, gift: { comida: 25 } },
  { text: 'Construa a oficina', done: (s) => s.builds.oficina >= 1, gift: { pecas: 3 } },
  { text: 'Fure o bloqueio do quilômetro 5', done: (s) => s.maxKm >= 5, gift: { pecas: 5, sucata: 40 } },
  { text: 'Faça uma troca ou ataque um vizinho', done: (s) => s.camps.some((c) => c.offer === null), gift: { municao: 40 } },
  { text: 'Erga a torre de vigia até o nível 3', done: (s) => s.builds.torre >= 3, gift: { pecas: 6 } },
  { text: 'Fure o bloqueio do quilômetro 10', done: (s) => s.maxKm >= 10, gift: { pecas: 10, remedio: 10 } },
  { text: 'Tenha oito pessoas no acampamento', done: (s) => s.people.length >= 8, gift: { comida: 80 } },
  { text: 'Chegue ao quilômetro 25', done: (s) => s.maxKm >= 25, gift: { pecas: 40 } },
  { text: 'Chegue ao mar, no quilômetro 50', done: (s) => s.maxKm >= GOAL_KM, gift: { pecas: 200 } },
];
export function claim(s: State): boolean {
  const g = GOALS[s.goal];
  if (!g?.done(s)) return false;
  for (const r of RES) if (g.gift[r]) gain(s, r, g.gift[r]!);
  s.goal++;
  return true;
}

// ---------- Estrada ----------

function plan(s: State, t: Trip) {
  t.routes = makeRoutes(s.seed, t.stage.km + 1);
  const lack = (x: Stage) => x.nodes.reduce((a, n) => a + (n.kind === 'achado' ? RES.reduce((b, r) => b + (n.loot[r] ?? 0) * (r === 'pecas' ? 4 : 1) * (1.15 - Math.min(1, (s.res[r] + t.bag[r]) / limit(s))), 0) : 0), 0);
  const rich = (x: Stage) => x.nodes.reduce((a, n) => a + (n.kind === 'achado' ? RES.reduce((b, r) => b + (n.loot[r] ?? 0), 0) : 2), 0);
  const score = (x: Stage) => (s.orders.route === 'segura' ? -x.danger : s.orders.route === 'rica' ? rich(x) : lack(x));
  t.pick = t.routes.reduce((best, x, i) => (score(x) > score(t.routes[best]) ? i : best), 0);
}
export const replan = (s: State) => { if (s.trip && s.trip.camp === null) plan(s, s.trip); };
function eat(s: State, t: Trip) {
  const need = Math.ceil(t.members.reduce((a, id) => a + bonus(s.people.find((p) => p.id === id)!, 'food'), 0));
  t.hungry = t.pack.comida < need;
  t.pack.comida = Math.max(0, t.pack.comida - need);
}
export const mealSize = (s: State) => Math.ceil(partyOf(s).reduce((a, p) => a + bonus(p, 'food'), 0));

function allyUnit(b: Battle, p: Person, x: number, lane: number, boost = 1): Unit {
  const w = gun(p), max = maxHp(p);
  const u: Unit = { id: b.next++, side: 0, who: p.id, foe: null, weapon: p.weapon?.type ?? null, seed: p.seed, x, home: x, lane, hp: p.hp * max, max, dmg: damage(p) * boost, cd: w.cd, wait: 0.2 + lane * 0.13, range: w.range, speed: 50, armor: 0, act: 'idle', since: 0, cry: 0 };
  b.units.push(u);
  return u;
}
/** Quem luta de perto vai na frente. */
export const formation = (people: Person[]) => [...people].sort((a, b) => gun(a).range - gun(b).range || maxHp(b) - maxHp(a));

function ctxOf(s: State, out: Ev[], camp: boolean): Ctx {
  const t = s.trip;
  return {
    rng: rngOf(s), out, aim: camp || !t ? 1 : SKIES[t.stage.sky].aim,
    ammo: () => { const from = camp ? s.res : t!.pack; if (from.municao < 1) return false; from.municao--; return true; },
    med: () => { if (camp || !t || t.pack.remedio < 1) return 0; t.pack.remedio--; return 0.45; },
    fence: null,
  };
}
const foeXp = (foe: FoeId, km: number) => ((FOES[foe] as FoeDef).hp * foeScale(km).hp) / 7;

function learn(s: State, out: Ev[], from: number, km: number) {
  for (const e of out.slice(from)) if (e.t === 'die' && e.unit.foe) {
    s.kills++;
    const fighters = (e.camp ? s.raid.battle : s.trip?.battle)?.units.filter((u) => u.side === 0 && u.who >= 0 && u.hp > 0) ?? [];
    for (const u of fighters) { const p = s.people.find((q) => q.id === u.who); if (p) teach(out, p, foeXp(e.unit.foe, km) / Math.max(1, fighters.length) ** 0.6); }
  }
}
function sync(s: State, b: Battle) { for (const u of b.units) if (u.who >= 0) { const p = s.people.find((q) => q.id === u.who); if (p) p.hp = u.hp / u.max; } }

function loot(s: State, t: Trip, out: Ev[], res: Res, n: number) {
  const room = bagCap(s, t.members) - bagUsed(t), got = Math.min(Math.round(n), room);
  if (got > 0) { t.bag[res] += got; out.push({ t: 'got', res, n: got }); }
}

function arrive(s: State, t: Trip, out: Ev[]) {
  const node = t.stage.nodes[t.node], r = rngOf(s), km = t.stage.km;
  const team = t.members.map((id) => s.people.find((p) => p.id === id)!);
  if (node.kind === 'horda') {
    const b: Battle = { km, units: [], queue: [], t: 0, camp: false, next: 1 };
    formation(team.filter((p) => p.hp > 0)).forEach((p, i) => allyUnit(b, p, 122 - i * 27, i % LANES));
    b.queue = node.foes.map((foe, i) => ({ foe, at: i * 0.45 }));
    t.battle = b; t.phase = 'fight';
    if (node.foes.some((f) => (FOES[f] as FoeDef).boss)) out.push({ t: 'scene', what: 'boss' });
    return;
  }
  t.phase = 'stop';
  if (node.kind === 'achado') {
    const k = 1 + team.reduce((a, p) => a + (p.hp > 0 ? bonus(p, 'loot') - 1 : 0), 0) * 0.6;
    for (const res of RES) if (node.loot[res]) loot(s, t, out, res, node.loot[res]! * k);
    if (node.weapon) { const w = makeWeapon(r, s.next++, km, t.stage.boss); t.weapons.push(w); say(s, out, `O grupo achou ${WEAPONS[w.type].name.toLowerCase()} de nível ${w.tier}.`, 'bom'); }
  } else if (node.kind === 'gente') {
    if (s.gate.length < 4) {
      const g = makeStranger(r, s.next, km, [...s.people.map((p) => p.name), ...s.gate.map((x) => x.person.name)]);
      s.next += 2; s.gate.push(g);
      say(s, out, `${g.person.name} ouviu falar do acampamento e espera no portão.`, 'bom');
      out.push({ t: 'scene', what: 'gate' });
    }
  } else {
    if (s.camps.length < 6) {
      const c = makeCamp(r, s.next++, km, s.camps.map((x) => x.name));
      s.camps.push(c);
      say(s, out, `Há gente em ${c.name}. ${stance(c) === 'Hostil' ? 'Apontaram armas.' : 'Acenaram de longe.'}`);
    } else {
      const c = pick(r, s.camps);
      c.offer = makeOffer(r, km, c.bond); c.refresh = 300;
      say(s, out, `${c.name} mandou uma proposta nova.`);
    }
  }
}

function finishNode(s: State, t: Trip, out: Ev[]) {
  const team = t.members.map((id) => s.people.find((p) => p.id === id)!).filter((p) => p.hp > 0);
  const care = 0.03 + (team.some((p) => p.job === 'saude') ? 0.05 : 0) - (t.hungry ? 0.09 : 0);
  for (const p of team) p.hp = Math.max(0.05, Math.min(1, p.hp + care));
  t.battle = null; t.node++; t.t = 0; t.phase = 'walk';
  if (t.node >= t.stage.nodes.length) {
    const km = t.stage.km;
    if (t.camp !== null) {
      const c = s.camps.find((x) => x.id === t.camp);
      if (c) { c.bond = 0; c.people -= 3; c.offer = null; c.refresh = 600; if (c.people < 3) { s.camps = s.camps.filter((x) => x !== c); say(s, out, `${c.name} não existe mais.`, 'ruim'); } else say(s, out, `${c.name} foi saqueado. Eles vão lembrar.`, 'ruim'); }
      return recall(s, 'Ataque concluído.');
    }
    if (km > s.maxKm) {
      // Quem sai da frente da estrada continua saindo da frente.
      if (s.start > s.maxKm) s.start = km + 1;
      s.maxKm = km;
      if (km % 5 === 0) {
        const voice = RADIO[km / 5 - 1];
        if (voice) { s.radio = km / 5; say(s, out, `Rádio: "${voice}"`, 'radio'); out.push({ t: 'scene', what: 'radio' }); }
      }
    }
    out.push({ t: 'scene', what: 'km' });
    t.stage = t.routes[t.pick] ?? makeRoutes(s.seed, km + 1)[0];
    t.node = 0;
    plan(s, t);
    if (s.orders.full && bagUsed(t) >= bagCap(s, t.members)) return recall(s, 'Mochila cheia.');
    if (s.orders.hurt && t.pack.comida < t.members.length) return recall(s, 'Acabou a comida.');
    eat(s, t);
  }
  const hp = t.members.reduce((a, id) => a + s.people.find((p) => p.id === id)!.hp, 0) / t.members.length;
  if (s.orders.hurt && hp < 0.42) recall(s, 'Gente demais ferida.');
}

function tickTrip(s: State, dt: number, out: Ev[]) {
  const t = s.trip!;
  t.t += dt;
  if (t.phase === 'walk') { t.dist += RUN * dt; if (t.t >= (t.stage.nodes[t.node].kind === 'horda' ? 0.5 : WALK)) { t.t = 0; arrive(s, t, out); } }
  else if (t.phase === 'stop') { if (t.t >= STOP) finishNode(s, t, out); }
  else if (t.phase === 'fight') {
    const b = t.battle!, n = out.length;
    t.dist += advance(b, dt);
    step(b, dt, ctxOf(s, out, false));
    if (s.orders.fire && t.pack.molotov > 0 && b.units.filter((u) => u.side && u.hp > 0 && u.x < 260).length >= 4) throwFire(s, out, false);
    sync(s, b); learn(s, out, n, t.stage.km);
    t.kills += out.slice(n).filter((e) => e.t === 'die' && e.unit.foe).length;
    if (!alliesLeft(b)) {
      t.wiped = true; s.fallen++;
      for (const r of RES) t.bag[r] = Math.floor(t.bag[r] / 2);
      say(s, out, `O grupo caiu no km ${t.stage.km}. Voltaram arrastados, com metade da mochila.`, 'ruim');
      out.push({ t: 'scene', what: 'wipe' });
      // Sem isso, um grupo fraco repetiria a mesma derrota a noite toda.
      if (t.camp === null && t.stage.km === s.start) s.start = Math.max(1, s.start - 1);
      recall(s, 'O grupo caiu.');
    } else if (!foesLeft(b)) finishNode(s, t, out);
  } else {
    t.dist -= RUN * 1.25 * dt;
    if (t.t < BACK) return;
    for (const r of RES) gain(s, r, t.bag[r] + ((t.pack as Partial<Stock>)[r] ?? 0));
    s.stash.push(...t.weapons);
    while (s.stash.length > 24) scrap(s, [...s.stash].sort((a, b) => weaponScore(a) - weaponScore(b))[0].id);
    for (const id of t.members) { const p = s.people.find((q) => q.id === id)!; if (p.hp <= 0) { p.hurt = 90; p.hp = 0.05; } }
    const total = bagUsed(t);
    say(s, out, `O grupo voltou com ${total} ${total === 1 ? 'item' : 'itens'}. ${t.why}`, t.wiped ? 'ruim' : 'bom');
    s.trip = null;
    out.push({ t: 'scene', what: 'home' });
  }
}

// ---------- Acampamento ----------

function startRaid(s: State, out: Ev[]) {
  const r = rngOf(s), power = raidPower(s), b: Battle = { km: power, units: [], queue: [], t: 0, camp: true, next: 1 };
  const enemy = s.camps.filter((c) => stance(c) === 'Hostil');
  const camp = enemy.length && s.raid.won > 1 && r() < 0.35 ? pick(r, enemy) : null;
  const pool: FoeId[] = camp ? ['saqueador', 'saqueador', 'atirador'] : ['andarilho', 'andarilho', 'andarilho', 'corredor', ...(power > 4 ? (['inchado', 'blindado'] as const) : []), ...(power > 7 ? (['gritador', 'corredor'] as const) : [])];
  const n = Math.min(camp ? 9 : 18, Math.round((camp ? 3 : 4) + power * 0.55));
  b.queue = Array.from({ length: n }, (_, i) => ({ foe: pick(r, pool), at: 0.5 + i * (camp ? 0.7 : 0.9) }));
  formation(defenders(s)).forEach((p, i) => allyUnit(b, p, FENCE_X - 34 - i * 17, i % LANES, bonus(p, 'guard')));
  for (const c of s.camps) if (stance(c) === 'Aliado') {
    const k = foeScale(power);
    b.units.push({ id: b.next++, side: 0, who: -1, foe: null, weapon: 'rifle', seed: c.seed, x: FENCE_X - 60, home: FENCE_X - 60 - b.units.length * 9, lane: b.units.length % LANES, hp: 90 * k.hp, max: 90 * k.hp, dmg: 14 * k.hp, cd: 1.4, wait: 1, range: 250, speed: 50, armor: 0, act: 'idle', since: 0, cry: 0 });
    break;
  }
  s.raid.battle = b; s.raid.foe = camp ? camp.id : null;
  say(s, out, camp ? `${camp.name} atacou o acampamento.` : 'Uma horda chegou na cerca.', 'ruim');
  out.push({ t: 'scene', what: 'raid' });
}
/** Com o sino tocado no meio da luta, quem ainda estava trabalhando corre para a cerca. */
export function setAlarm(s: State, on: boolean) {
  s.alarm = on;
  const b = s.raid.battle;
  if (on && b) defenders(s).filter((p) => !b.units.some((u) => u.who === p.id)).forEach((p, i) => { const u = allyUnit(b, p, 130 - i * 12, i % LANES, bonus(p, 'guard')); u.home = FENCE_X - 50 - i * 17; });
}

function tickRaid(s: State, dt: number, out: Ev[]) {
  const b = s.raid.battle;
  if (!b) { s.raid.in -= dt; if (s.raid.in <= 0) startRaid(s, out); return; }
  const c = ctxOf(s, out, true), n = out.length, box = { hp: s.fence, tower: s.builds.torre };
  c.fence = box;
  step(b, dt, c);
  s.fence = box.hp;
  sync(s, b); learn(s, out, n, b.km);
  const won = !foesLeft(b), lost = !won && !alliesLeft(b) && b.units.some((u) => u.side === 1 && u.hp > 0 && u.x < 150);
  if (!won && !lost) return;
  const r = rngOf(s);
  for (const u of b.units) if (u.who >= 0 && u.hp <= 0) { const p = s.people.find((q) => q.id === u.who); if (p) { p.hurt = 90; p.hp = 0.05; } }
  if (won) {
    s.raid.won++;
    const got = Math.round(18 + b.km * 6), parts = Math.floor(b.km / 2.5);
    gain(s, 'sucata', got); gain(s, 'pecas', parts);
    say(s, out, `A cerca aguentou. Os restos renderam ${got} de sucata${parts ? ` e ${parts} de peças` : ''}.`, 'bom');
  } else {
    s.raid.won = Math.max(0, s.raid.won - 1);
    for (const res of RES) s.res[res] = Math.floor(s.res[res] * 0.75);
    const home = s.people.filter((p) => !away(s, p) && !p.hurt);
    if (home.length) { const p = pick(r, home); p.hurt = 60; p.hp = Math.min(p.hp, 0.2); }
    s.fence = Math.max(s.fence, fenceMax(s.builds.cerca) * 0.3);
    say(s, out, 'Passaram pela cerca e levaram um quarto do depósito.', 'ruim');
  }
  s.raid.battle = null; s.raid.in = RAID_EVERY; s.alarm = false;
  out.push({ t: 'scene', what: won ? 'won' : 'lost' });
}

function tickCamp(s: State, dt: number, out: Ev[]) {
  const min = dt / 60, rate = rates(s);
  for (const r of RES) { if (rate[r] > 0) gain(s, r, rate[r] * min); else s.res[r] = Math.max(0, s.res[r] + rate[r] * min); }
  const nurses = s.people.reduce((a, p) => a + (p.task === 'enfermaria' && !away(s, p) && !p.hurt && s.builds.enfermaria ? bonus(p, 'heal') : 0), 0);
  const heal = healRate(s.builds.enfermaria) * (1 + nurses * 0.5) * (fed(s) ? 1 : 0.25);
  const busy = new Set(s.raid.battle?.units.map((u) => u.who));
  for (const p of s.people) {
    if (away(s, p) || busy.has(p.id)) continue;
    if (p.hurt) { p.hurt = Math.max(0, p.hurt - dt * (heal / healRate(0))); continue; }
    p.hp = Math.min(1, p.hp + heal * dt);
    if (p.task === 'guarda') { s.fence = Math.min(fenceMax(s.builds.cerca), s.fence + fenceMax(s.builds.cerca) * 0.0016 * bonus(p, 'guard') * dt); teach(out, p, 0.05 * dt * (1 + s.maxKm * 0.1)); }
  }
  for (const c of s.camps) { c.refresh -= dt; if (c.refresh <= 0) { c.refresh = 300; c.offer = stance(c) === 'Hostil' ? null : makeOffer(rngOf(s), Math.max(1, s.maxKm), c.bond); } }
  if (s.builds.radio) {
    s.signal -= dt;
    if (s.signal <= 0) {
      s.signal = radioEvery(s.builds.radio);
      if (s.gate.length < 4) { const g = makeStranger(rngOf(s), s.next, Math.max(1, s.maxKm), [...s.people.map((p) => p.name), ...s.gate.map((x) => x.person.name)]); s.next += 2; s.gate.push(g); say(s, out, `${g.person.name} seguiu o sinal do rádio até o portão.`, 'bom'); out.push({ t: 'scene', what: 'gate' }); }
    }
  }
  for (const [key, x] of Object.entries(s.secrets)) {
    const p = s.people.find((q) => q.id === +key);
    if (!p) { delete s.secrets[+key]; continue; }
    if (away(s, p) || s.raid.battle) continue;
    if ((x.in -= dt) > 0) continue;
    delete s.secrets[p.id];
    if (x.kind === 'ladrao') {
      const top = (['comida', 'sucata', 'municao', 'remedio'] as const).reduce((a, b) => (s.res[b] > s.res[a] ? b : a)), n = Math.floor(s.res[top] * 0.3);
      s.res[top] -= n;
      p.weapon = null;
      drop(s, p);
      say(s, out, `${p.name} sumiu de madrugada com ${n} de ${RES_NAME[top].toLowerCase()}.`, 'ruim');
    } else if (s.builds.enfermaria && s.res.remedio >= 6) {
      s.res.remedio -= 6; p.hurt = 120; p.hp = 0.1;
      say(s, out, `${p.name} escondia uma mordida. A enfermaria gastou 6 remédios e salvou sua vida.`, 'neutro');
    } else {
      drop(s, p);
      const near = s.people.filter((q) => !away(s, q) && !q.hurt);
      if (near.length) { const q = pick(rngOf(s), near); q.hurt = 90; q.hp = 0.1; }
      say(s, out, `${p.name} escondia uma mordida e virou durante a noite.`, 'ruim');
    }
  }
  if (!s.trip && s.orders.again && !s.raid.battle && s.raid.in > 45) {
    const team = partyOf(s), fit = team.filter((p) => !p.hurt);
    if (fit.length && fit.length === team.length && team.every((p) => p.hp > 0.9) && s.res.comida >= mealSize(s) + 4) depart(s, out);
  }
}

export function tick(s: State, dt: number, out: Ev[]) {
  s.time += dt;
  tickCamp(s, dt, out);
  tickRaid(s, dt, out);
  if (s.trip) tickTrip(s, dt, out);
}

/** Tempo com o jogo fechado: a mesma simulação, em passos maiores. */
export function catchUp(s: State, seconds: number) {
  const before = { ...s.res }, km = s.maxKm, won = s.raid.won, kills = s.kills, people = s.people.length, mark = s.time;
  for (let left = seconds; left > 0; left -= 0.25) { const out: Ev[] = []; tick(s, Math.min(0.25, left), out); }
  const got = {} as Stock;
  for (const r of RES) got[r] = Math.floor(s.res[r]) - Math.floor(before[r]);
  return { seconds, got, km: s.maxKm - km, won: s.raid.won - won, kills: s.kills - kills, people: s.people.length - people, log: s.log.filter((l) => l.at > mark).slice(0, 6) };
}
