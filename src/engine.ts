// Simulação pura: não conhece DOM, PixiJS nem relógio. Quem chama informa o tempo decorrido.
import {
  ASCENSION_LEVEL, BALANCE, BASE_MODS, ELITES, ENEMIES, HEROES, HERO_IDS, MAX_PARTY, OATH_LEVEL, STAGES_PER_ZONE, STATUS, ULTIMATE, ZONES, talentPoints,
  type Effect, type EliteId, type EnemyId, type HeroId, type Mods, type Path, type Skill, type StatusKind, type TalentNode, type Target, type Trigger, type TriggerOn, type ZoneDef, type PathId
} from './data';
import {
  BAG_SIZE, FORGE_COST, MAX_PLUS, SLOTS, activeSets, canWear, fitScore, forgeItem, gearBonus, itemScore, legendOf, pieceOf, rollItem, salvageValue, upgradeCost, type Gear, type Item, type Slot,
} from './gear';
import { REBIRTH_STAGE, attackBonus, dropBonus, extraPoints, goldBonus, healthBonus, LEGACY, legacyCost, offlineHours, soulsFor, startLevel, upgradeDiscount, type Legacy, type LegacyId } from './legacy';
import { activeBonds } from './lore';
import { FEATS, FEAT_IDS, MARK_GOLD, PAGE_POWER, emptyTally, fullPages, markCount, marksMet, pieceKey, type FeatId, type Feats, type Tally } from './deeds';
import { SEAL_POWER, TRIALS, TRIAL_STAGE, noSeals, sealCount, trialSouls, trialStage, type Seals } from './trials';

export const TICK = 0.1;

export type Talents = Record<string, number>;

/** O que o grupo faz sem esperar o jogador. */
export interface Orders {
  /** Gasta as cinzas em níveis depois de cada vitória. */
  level: boolean;
  /** Depois de uma derrota, volta a avançar passado um tempo. */
  retry: boolean;
  /** Depois de uma derrota, junta cinzas no último chefe vencido. */
  boss: boolean;
}
export const ORDER_IDS = ['level', 'retry', 'boss'] as const satisfies (keyof Orders)[];
/** Segundos de descanso entre a derrota e a nova tentativa. */
export const RETRY_SECONDS = 300;

export interface Save {
  version: 1;
  gold: number;
  stage: number;
  maxStage: number;
  /** true: avança ao vencer. false: repete a fase atual para juntar cinzas. */
  pushing: boolean;
  /** O avanço parou por derrota, e não por escolha do jogador. */
  fallen: boolean;
  /** null: o jogador ainda não decidiu. */
  orders: Orders | null;
  /** Nível de cada herói já desbloqueado. */
  levels: Partial<Record<HeroId, number>>;
  talents: Partial<Record<HeroId, Talents>>;
  gear: Partial<Record<HeroId, Gear>>;
  bag: Item[];
  shards: number;
  /** Itens até esta raridade viram fragmentos ao cair. -1 desliga. */
  autoSalvage: number;
  nextItem: number;
  party: HeroId[];
  /** Fase mais alta de todas as vidas. */
  bestStage: number;
  /** Nível mais alto de cada herói em vidas passadas: mantém as memórias reveladas. */
  memories: Partial<Record<HeroId, number>>;
  /** Talentos da vida anterior, reaprendidos sozinhos conforme há pontos. */
  plan: Partial<Record<HeroId, Talents>>;
  souls: number;
  legacy: Legacy;
  rebirths: number;
  /** Graus vencidos em cada provação. */
  seals: Seals;
  tally: Tally;
  feats: Feats;
  /** Peças lendárias e de conjunto já encontradas alguma vez. */
  found: string[];
  lastSeen: number;
}

export interface Status { kind: StatusKind; value: number; left: number; source: number }

export interface Unit {
  uid: number;
  side: 'hero' | 'enemy';
  hero?: HeroId;
  /** Aparência usada pelo renderizador. */
  sprite: string;
  name: string;
  boss: boolean;
  elite?: EliteId;
  hp: number;
  maxHp: number;
  atk: number;
  mods: Mods;
  interval: number;
  threat: number;
  shield: number;
  attackIn: number;
  skills: { skill: Skill; ready: number }[];
  statuses: Status[];
  /** `count` conta ocorrências; `spent` marca as de uma vez por luta. */
  triggers: { trigger: Trigger; count: number; spent: boolean }[];
}

export type GameEvent =
  | { type: 'attack'; uid: number; target: number }
  | { type: 'skill'; uid: number; skill: Skill; targets: number[]; /** Reação automática, sem gesto de conjuração. */ proc: boolean }
  | { type: 'damage'; uid: number; amount: number; crit: boolean; from: number; dot?: StatusKind }
  | { type: 'heal'; uid: number; amount: number }
  /** O chefe entrou na segunda fase. */
  | { type: 'wrath'; uid: number }
  | { type: 'revive'; uid: number }
  | { type: 'loot'; item: Item; salvaged: boolean }
  | { type: 'feat'; feat: FeatId; mark: number }
  | { type: 'trial'; id: number; rank: number; won: boolean }
  | { type: 'unlock'; hero: HeroId };

export interface Battle {
  heroes: Unit[];
  enemies: Unit[];
  phase: 'march' | 'fight' | 'victory' | 'defeat';
  /** Segundos na fase atual do combate. */
  time: number;
  /** Reações à espera do fim da ação atual. */
  procs: { unit: Unit; trigger: Trigger }[];
  /** Dentro de uma reação: golpes não disparam novas reações de golpe. */
  quiet: boolean;
  /** Luta de provação: não mexe na jornada. */
  trial?: { id: number; rank: number };
  /** Por herói, o que fez e sofreu nesta luta. */
  log: Map<number, Deeds>;
}
export interface Deeds { dealt: number; taken: number; mended: number; fell?: { at: number; by: string; dot?: StatusKind } }

/** O retrato de uma derrota, para explicar o que faltou. */
export interface Fall {
  stage: number; trial?: { id: number; rank: number }; foes: string; boss: boolean; seconds: number; timeout: boolean;
  /** Parte da vida inimiga que restou, de 0 a 1. */
  left: number;
  heroes: ({ id: HeroId; maxHp: number } & Deeds)[];
}

export interface Game { /** A última derrota desde que o jogo abriu. */ fall?: Fall; save: Save; battle: Battle; events: GameEvent[]; rng: () => number; /** Segundos desde a derrota. */ rest: number; /** Cinzas gastas pelas ordens desde que o jogo abriu. */ spent: number }

export function newSave(now = 0): Save {
  return {
    version: 1, gold: 0, stage: 1, maxStage: 1, pushing: true, fallen: false, orders: null,
    levels: { knight: 1, priestess: 1, pyromancer: 1 }, talents: {}, gear: {}, bag: [], shards: 0, autoSalvage: -1, nextItem: 1,
    party: ['knight', 'priestess', 'pyromancer'],
    bestStage: 1, memories: {}, plan: {}, souls: 0, legacy: {}, rebirths: 0, seals: noSeals(), tally: emptyTally(), feats: {}, found: [], lastSeen: now,
  };
}

export function createGame(save: Save, rng: () => number = Math.random): Game {
  const game: Game = { save, rng, events: [], rest: 0, spent: 0, battle: { heroes: [], enemies: [], phase: 'march', time: 0, procs: [], quiet: false, log: new Map() } };
  unlockHeroes(game);
  for (const item of [...save.bag, ...Object.values(save.gear).flatMap((g) => Object.values(g))]) discover(save, item);
  // O que já foi feito antes de os feitos existirem entra sem alarde.
  settleFeats(game, false);
  startBattle(game);
  return game;
}

// ---------- Talentos ----------

/** Na ordem em que convém aprender: o Eco, que não tem fim, vem depois da ascensão. */
export const allNodes = (id: HeroId): TalentNode[] => [...HEROES[id].trunk, ...HEROES[id].paths.flatMap((p) => [...p.nodes.slice(0, -1), ...p.rise.nodes, ...p.nodes.slice(-1)])];
export const chosenPath = (id: HeroId, talents: Talents = {}) => HEROES[id].paths.find((p) => talents[p.nodes[0].id]);
/** O caminho já evoluiu para a classe final? */
export const ascended = (path: Path | undefined, talents: Talents = {}) => !!path && !!talents[path.rise.nodes[0].id];
export const className = (id: HeroId, talents?: Talents) => {
  const path = chosenPath(id, talents);
  return (ascended(path, talents) ? path!.rise : path ?? HEROES[id]).className;
};
/** Chave da aparência: vazia, o caminho, ou o caminho com '+' depois da ascensão. */
export const lookPath = (id: HeroId, talents?: Talents) => {
  const path = chosenPath(id, talents);
  return path ? path.id + (ascended(path, talents) ? '+' : '') : '';
};
export const spentPoints = (talents: Talents = {}) => Object.values(talents).reduce((a, b) => a + b, 0);
export const totalPoints = (level: number, legacy: Legacy) => talentPoints(level) + extraPoints(legacy);
export const freePoints = (save: Save, id: HeroId) => totalPoints(save.levels[id] ?? 0, save.legacy) - spentPoints(save.talents[id]);

/** Motivo pelo qual o talento não pode ser aprendido agora, ou null se pode. */
export function talentBlock(save: Save, id: HeroId, nodeId: string): string | null {
  const level = save.levels[id];
  if (level === undefined) return 'Herói ainda não encontrado.';
  const { trunk, paths } = HEROES[id];
  const talents = save.talents[id] ?? {};
  const chain = [trunk, ...paths.flatMap((p) => [p.nodes, p.rise.nodes])].find((c) => c.some((n) => n.id === nodeId));
  if (!chain) return 'Talento desconhecido.';
  const index = chain.findIndex((n) => n.id === nodeId);
  if ((talents[nodeId] ?? 0) >= chain[index].ranks) return 'Já está no máximo.';
  const node = chain[index];
  const rival = node.fork && chain.find((n) => n.fork && n !== node && talents[n.id]);
  if (rival) return `Já segue o dogma ${rival.name}.`;
  // Dogmas dividem o mesmo degrau: qualquer um deles abre o seguinte.
  let before = index - 1;
  while (node.fork && chain[before]?.fork) before--;
  const needed = before < 0 ? [] : chain[before].fork ? chain.filter((n) => n.fork) : [chain[before]];
  if (needed.length && !needed.some((n) => talents[n.id])) return `Requer ${needed.map((n) => n.name).join(' ou ')}.`;
  if (chain !== trunk) {
    const chosen = chosenPath(id, talents);
    const path = paths.find((p) => p.nodes === chain || p.rise.nodes === chain)!;
    if (chosen && chosen !== path) return `Já jurou o caminho de ${chosen.className}.`;
    if (chain === path.rise.nodes) {
      const dogmas = path.nodes.filter((n) => n.fork);
      if (!dogmas.some((n) => talents[n.id])) return `A ascensão exige um dogma: ${dogmas.map((n) => n.name).join(' ou ')}.`;
      if (level < ASCENSION_LEVEL) return `A ascensão exige nível ${ASCENSION_LEVEL}.`;
    }
    if (level < OATH_LEVEL) return `O juramento exige nível ${OATH_LEVEL}.`;
  }
  if (freePoints(save, id) < 1) return 'Sem pontos. Cada 2 níveis rendem 1 ponto.';
  return null;
}

/** Atributos e habilidades finais de um herói. */
export function deriveHero(id: HeroId, level: number, talents: Talents = {}, gear: Gear = {}, party: HeroId[] = [], legacy: Legacy = {}, might = 1) {
  const def = HEROES[id];
  const mods = { ...BASE_MODS };
  if (party.includes(id)) for (const bond of activeBonds(party)) for (const [key, value] of Object.entries(bond.mods)) mods[key as keyof Mods] += value;
  const skills = [def.innate];
  const triggers = [def.trait];
  for (const slot of SLOTS) {
    const item = gear[slot];
    if (!item) continue;
    for (const [key, value] of Object.entries(item.mods)) mods[key as keyof Mods] += value;
    for (const [key, value] of Object.entries(pieceOf(item)?.mods ?? {})) mods[key as keyof Mods] += value;
    const legend = legendOf(item);
    if (legend) skills.push(legend.skill);
  }
  for (const { set, count } of activeSets(gear)) {
    if (count >= 2) for (const [key, value] of Object.entries(set.two)) mods[key as keyof Mods] += value;
    if (count >= 3) triggers.push(set.three);
  }
  for (const node of allNodes(id)) {
    const rank = talents[node.id] ?? 0;
    if (!rank) continue;
    for (const [key, value] of Object.entries(node.mods ?? {})) mods[key as keyof Mods] += value * rank;
    if (node.skill) skills.push(node.skill);
    if (node.trigger) triggers.push(node.trigger);
  }
  const scale = BALANCE.heroGrowth ** (level - 1);
  const bonus = gearBonus(gear);
  return { hp: def.hp * might * healthBonus(legacy) * scale * (1 + mods.hp) * (1 + bonus.hp), atk: def.atk * might * attackBonus(legacy) * scale * (1 + mods.atk) * (1 + bonus.atk), mods, skills, triggers };
}

/** Atributos de um herói com tudo o que o save lhe dá. */
export const heroStats = (save: Save, id: HeroId) =>
  deriveHero(id, save.levels[id] ?? 1, save.talents[id], save.gear[id], save.party, save.legacy, mightOf(save));
/** Força permanente dos selos e das páginas completas da coleção. */
export const mightOf = (save: Save) => 1 + sealCount(save.seals) * SEAL_POWER + fullPages(save.found) * PAGE_POWER;
export const goldOf = (save: Save) => goldBonus(save.legacy) * (1 + markCount(save.feats) * MARK_GOLD);

// ---------- Economia e fases ----------

/** Custo para subir `count` níveis a partir de `level` (soma de progressão geométrica). */
export function levelCost(level: number, count = 1): number {
  const r = BALANCE.levelCostGrowth;
  return Math.ceil((BALANCE.levelCostBase * r ** (level - 1) * (r ** count - 1)) / (r - 1));
}

export function maxAffordable(level: number, gold: number): number {
  let count = 0;
  while (levelCost(level, count + 1) <= gold) count++;
  return count;
}

export const isBossStage = (stage: number) => stage % STAGES_PER_ZONE === 0;

export function zoneOf(stage: number): { zone: ZoneDef; cycle: number; step: number } {
  const index = Math.floor((stage - 1) / STAGES_PER_ZONE);
  return { zone: ZONES[index % ZONES.length], cycle: Math.floor(index / ZONES.length) + 1, step: ((stage - 1) % STAGES_PER_ZONE) + 1 };
}

/** Onde a luta atual acontece: numa provação, é o lugar do chefe dela. */
export const placeOf = ({ battle, save }: Game) => (battle.trial ? { zone: ZONES[battle.trial.id], cycle: 2, step: STAGES_PER_ZONE } : zoneOf(save.stage));

const enemyCount = (stage: number) => 2 + ((stage - 1) % 3);

export function stageGold(stage: number): number {
  const each = BALANCE.goldPerEnemy * BALANCE.goldGrowth ** (stage - 1);
  return Math.round(each * (isBossStage(stage) ? BALANCE.bossGold : enemyCount(stage)));
}

// ---------- Montagem do combate ----------

let nextUid = 1;

const freshTriggers = (triggers: Trigger[]) => triggers.map((trigger) => ({ trigger, count: 0, spent: false }));
const readySkills = (skills: Skill[]) => skills.map((skill, i) => ({ skill, ready: skill.cooldown * 0.5 + i }));

/** Os atributos de um herói nesta luta, com a regra da provação. */
function fightStats(save: Save, id: HeroId, trial?: Battle['trial']) {
  const stats = heroStats(save, id);
  if (trial) for (const [key, value] of Object.entries(TRIALS[trial.id].heroes ?? {})) stats.mods[key as keyof Mods] += value;
  return stats;
}

function makeHero(save: Save, id: HeroId, trial?: Battle['trial']): Unit {
  const def = HEROES[id];
  const { hp, atk, mods, skills, triggers } = fightStats(save, id, trial);
  return {
    uid: nextUid++, side: 'hero', hero: id, sprite: id, name: def.name, boss: false, hp, maxHp: hp, atk, mods,
    interval: def.interval, threat: def.threat, shield: 0, attackIn: def.interval * 0.4, skills: readySkills(skills), statuses: [], triggers: freshTriggers(triggers),
  };
}

/** Quanto os inimigos da fase são mais fortes que os da primeira. A subida fica mais íngreme aos poucos. */
export function enemyPower(stage: number): number {
  const { from, to, over, turn, deep } = BALANCE.enemyGrowth, s = Math.min(stage, turn) - 1;
  const a = Math.log(from), b = Math.log(to);
  return Math.exp(b * s - (b - a) * over * (1 - Math.exp(-s / over))) * deep ** Math.max(0, stage - turn);
}

/** Chance de um elite aparecer na fase. */
export const eliteChance = (stage: number) =>
  stage < BALANCE.eliteStage || isBossStage(stage) ? 0 : Math.min(0.6, 0.15 + (stage - BALANCE.eliteStage) * 0.008);

function makeEnemies(stage: number, rng: () => number, trial?: Battle['trial']): Unit[] {
  const { zone, cycle, step } = trial ? { zone: ZONES[trial.id], cycle: 2, step: STAGES_PER_ZONE } : zoneOf(stage);
  const scale = enemyPower(stage), { more, by } = BALANCE.enemyToughness, flesh = scale * (1 + more * Math.min(1, (stage - 1) / by));
  const make = (sprite: string, name: string, hp: number, atk: number, interval: number, skills: Skill[], triggers: Trigger[], boss: boolean, i: number): Unit => ({
    uid: nextUid++, side: 'enemy', sprite, name, boss, hp: hp * flesh, maxHp: hp * flesh, atk: atk * scale,
    mods: { ...BASE_MODS }, interval, threat: 1, shield: 0,
    // Escalonado para os inimigos não baterem todos juntos.
    attackIn: interval * (0.6 + i * 0.15), skills: readySkills(skills), statuses: [], triggers: freshTriggers(triggers),
  });
  if (trial) {
    const { boss } = zone, rule = TRIALS[trial.id];
    const unit = make(boss.sprite, boss.name, BALANCE.bossHp * rule.hp, BALANCE.bossAtk, boss.interval, [...boss.skills, boss.later], [boss.wrath, ...(rule.triggers ?? [])], true, 0);
    for (const [key, value] of Object.entries(rule.boss ?? {})) unit.mods[key as keyof Mods] += value;
    return [unit];
  }
  if (isBossStage(stage)) {
    const { boss } = zone;
    return [make(boss.sprite, boss.name, BALANCE.bossHp, BALANCE.bossAtk, boss.interval, cycle > 1 ? [...boss.skills, boss.later] : boss.skills,
      stage >= BALANCE.wrathStage ? [boss.wrath] : [], true, 0)];
  }
  const count = enemyCount(stage);
  const units = Array.from({ length: count }, (_, i) => {
    const heavy = i === 0 && step > 5 && count > 2;
    const id: EnemyId = heavy ? zone.heavy : zone.enemies[(stage + i) % zone.enemies.length];
    const def = ENEMIES[id];
    const skill = def.skill ?? (cycle > 1 ? def.veteran : undefined);
    return make(id, def.name, def.hp, def.atk, def.interval, skill ? [skill] : [], [], false, i);
  });
  if (rng() < eliteChance(stage)) {
    const kinds = Object.keys(ELITES) as EliteId[];
    for (const unit of units.slice(0, stage >= BALANCE.twinEliteStage ? 2 : 1)) {
      const elite = kinds[Math.floor(rng() * kinds.length)], def = ELITES[elite];
      Object.assign(unit, { elite, name: `${unit.name} ${def.name}`, hp: unit.hp * def.hp, maxHp: unit.maxHp * def.hp, atk: unit.atk * def.atk });
      for (const [key, value] of Object.entries(def.mods)) unit.mods[key as keyof Mods] += value;
      if (def.trigger) unit.triggers.push({ trigger: def.trigger, count: 0, spent: false });
    }
  }
  return units;
}

/** As recargas seguem de uma luta para a outra, e correm na marcha. Contra um chefe, o grupo guarda as supremas para os primeiros segundos. */
function carryOver(hero: Unit, before: Unit | undefined, rested: number, boss: boolean): Unit {
  let held = 0;
  hero.skills.forEach((slot, i) => {
    const old = before?.skills.find((s) => s.skill === slot.skill);
    if (old) slot.ready = Math.max(i * 0.3, old.ready - rested);
    if (boss && slot.skill.cooldown >= ULTIMATE) slot.ready = Math.min(slot.ready, 2.5 + 2 * held++);
  });
  return hero;
}

function startBattle(game: Game, trial?: Battle['trial']): void {
  const { save, battle } = game;
  // Quem cai recomeça do zero.
  const before = battle.phase === 'defeat' ? [] : battle.heroes, boss = !!trial || isBossStage(save.stage);
  game.battle = {
    // Quem mais atrai golpes vai na frente.
    heroes: [...save.party].sort((a, b) => HEROES[b].threat - HEROES[a].threat).map((id) => carryOver(makeHero(save, id, trial), before.find((u) => u.hero === id), BALANCE.marchSeconds, boss)),
    enemies: makeEnemies(trial ? trialStage(trial.rank) : save.stage, game.rng, trial),
    trial,
    log: new Map(),
    phase: 'march',
    time: 0,
    procs: [],
    quiet: false,
  };
}

// ---------- Combate ----------

const isAlive = (u: Unit) => u.hp > 0;
const hpRatio = (u: Unit) => u.hp / u.maxHp;
const mostHurt = (units: Unit[]) => units.reduce((a, b) => (hpRatio(b) < hpRatio(a) ? b : a));

function statusValue(unit: Unit, kind: StatusKind): number {
  for (const s of unit.statuses) if (s.kind === kind) return s.value;
  return 0;
}

function pickByThreat(units: Unit[], rng: () => number): Unit {
  const weight = (u: Unit) => u.threat * (statusValue(u, 'taunt') ? 4 : 1);
  let roll = rng() * units.reduce((sum, u) => sum + weight(u), 0);
  for (const unit of units) {
    roll -= weight(unit);
    if (roll < 0) return unit;
  }
  return units[units.length - 1];
}

/** Tira escudo e depois vida. Não aplica nenhum modificador. */
function hurt(target: Unit, amount: number): void {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  target.hp = Math.max(0, target.hp - (amount - absorbed));
}

// ---------- Reações ----------

/** Conta uma ocorrência e, se for a vez, agenda a reação para depois da ação atual. */
function react(game: Game, unit: Unit, on: TriggerOn): void {
  const { battle } = game;
  const aboutLife = on === 'kill' || on === 'half' || on === 'low' || on === 'fallen';
  if (battle.quiet && !aboutLife) return;
  for (const t of unit.triggers) {
    if (t.trigger.on !== on || t.spent) continue;
    if (++t.count < (t.trigger.every ?? 1)) continue;
    t.count = 0;
    t.spent = !!t.trigger.once;
    battle.procs.push({ unit, trigger: t.trigger });
  }
}

function runProcs(game: Game): void {
  const { battle } = game;
  battle.quiet = true;
  // Só mortes geram novas reações aqui, então a fila sempre termina.
  for (let next = battle.procs.shift(); next; next = battle.procs.shift()) {
    const { unit, trigger } = next;
    if (!isAlive(unit)) continue;
    const [own, other] = unit.side === 'hero' ? [battle.heroes, battle.enemies] : [battle.enemies, battle.heroes];
    if (unit.boss && trigger.on === 'half') game.events.push({ type: 'wrath', uid: unit.uid });
    useSkill(game, unit, trigger, own.filter(isAlive), other.filter(isAlive), true);
  }
  battle.quiet = false;
}

function logOf({ battle: { log } }: Game, unit: Unit): Deeds {
  let d = log.get(unit.uid);
  if (!d) log.set(unit.uid, (d = { dealt: 0, taken: 0, mended: 0 }));
  return d;
}

/** Fere e avisa quem reage a perda de vida e a mortes. */
function wound(game: Game, target: Unit, amount: number, source?: Unit, dot?: StatusKind): void {
  const before = hpRatio(target);
  if (before <= 0) return;
  const { log, time } = game.battle, mine = target.side === 'hero' ? logOf(game, target) : null;
  if (source?.side === 'hero' && !mine) logOf(game, source).dealt += Math.min(amount, target.hp + target.shield);
  if (mine) mine.taken += amount;
  hurt(target, amount);
  if (mine && target.hp <= 0) log.get(target.uid)!.fell = { at: time, by: source?.name ?? '', dot };
  const after = hpRatio(target);
  if (after > 0) {
    if (before >= 0.5 && after < 0.5) react(game, target, 'half');
    if (before >= 0.35 && after < 0.35) react(game, target, 'low');
    return;
  }
  if (source && isAlive(source) && source.side !== target.side) react(game, source, 'kill');
  for (const ally of target.side === 'hero' ? game.battle.heroes : game.battle.enemies) if (isAlive(ally)) react(game, ally, 'fallen');
}

const mitigation = (target: Unit) =>
  (1 - Math.min(0.6, target.mods.guard)) * (1 - statusValue(target, 'guard')) * (1 + statusValue(target, 'vulnerable'));

function strike(game: Game, source: Unit, target: Unit, power: number): number {
  const crit = game.rng() < source.mods.crit;
  const amount = source.atk * power * (0.9 + game.rng() * 0.2)
    * (1 + statusValue(source, 'rally')) * (1 - statusValue(source, 'weaken'))
    * (crit ? 1 + source.mods.critDmg : 1) * (target.boss ? 1 + source.mods.boss : 1) * mitigation(target);
  wound(game, target, amount, source);
  game.events.push({ type: 'damage', uid: target.uid, amount, crit, from: source.uid });
  react(game, target, 'struck');
  if (crit) react(game, source, 'crit');
  if (source.mods.lifesteal) restore(game, source, amount * source.mods.lifesteal, source);
  if (target.mods.thorns) {
    const back = amount * target.mods.thorns;
    wound(game, source, back, target);
    game.events.push({ type: 'damage', uid: source.uid, amount: back, crit: false, from: target.uid });
  }
  return amount;
}

function restore(game: Game, target: Unit, amount: number, by?: Unit, announce = true): void {
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0 || !isAlive(target)) return;
  target.hp += healed;
  if (by?.side === 'hero') logOf(game, by).mended += healed;
  if (announce) game.events.push({ type: 'heal', uid: target.uid, amount: healed });
}

function applyStatus(source: Unit, target: Unit, effect: Extract<Effect, { do: 'status' }>): void {
  const { status: kind } = effect;
  let { value, time } = effect;
  if (kind === 'burn' || kind === 'bleed' || kind === 'poison') value *= source.atk * (1 + source.mods.skill);
  if (kind === 'regen') value *= source.atk * (1 + source.mods.heal);
  if (kind === 'stun') {
    value = 1;
    if (target.boss) time *= 0.4;
  }
  const current = target.statuses.find((s) => s.kind === kind);
  if (!current) target.statuses.push({ kind, value, left: time, source: source.uid });
  else {
    current.value = Math.max(current.value, value);
    current.left = Math.max(current.left, time);
  }
}

function pickTargets(to: Target, unit: Unit, allies: Unit[], foes: Unit[], rng: () => number): Unit[] {
  switch (to) {
    case 'self': return [unit];
    case 'allies': return allies;
    case 'hurt': return [mostHurt(allies)];
    case 'enemies': return foes;
    case 'enemy': return foes.length ? [unit.side === 'hero' ? foes[0] : pickByThreat(foes, rng)] : [];
    case 'weakest': return foes.length ? [foes.reduce((a, b) => (b.hp < a.hp ? b : a))] : [];
  }
}

/** Curas esperam até alguém precisar; o resto é usado assim que recarrega. */
const worthUsing = (skill: Skill, allies: Unit[]) =>
  !skill.effects.some((e) => e.do === 'heal') || hpRatio(mostHurt(allies)) < 0.85;

function useSkill(game: Game, unit: Unit, skill: Skill, allies: Unit[], foes: Unit[], proc = false): void {
  const touched = new Set<number>();
  const event = { type: 'skill' as const, uid: unit.uid, skill, targets: [] as number[], proc };
  game.events.push(event);
  // O mesmo alvo recebe todos os efeitos da habilidade.
  const chosen = new Map<Target, Unit[]>();
  for (const effect of skill.effects) {
    if (effect.do === 'revive') {
      const fallen = (unit.side === 'hero' ? game.battle.heroes : game.battle.enemies).find((u) => !isAlive(u));
      if (!fallen) continue;
      Object.assign(fallen, { hp: fallen.maxHp * effect.power, shield: 0, statuses: [], attackIn: fallen.interval });
      game.events.push({ type: 'revive', uid: fallen.uid });
      touched.add(fallen.uid);
      continue;
    }
    if (!chosen.has(effect.to)) chosen.set(effect.to, pickTargets(effect.to, unit, allies, foes, game.rng));
    for (const target of chosen.get(effect.to)!) {
      touched.add(target.uid);
      switch (effect.do) {
        case 'damage':
          for (let i = 0; i < (effect.hits ?? 1) && isAlive(target); i++) {
            const bonus = (effect.execute && hpRatio(target) < 0.35 ? effect.execute : 1)
              * (effect.vs && target.statuses.some((s) => s.kind === effect.vs!.status) ? 1 + effect.vs.bonus : 1);
            const dealt = strike(game, unit, target, effect.power * bonus * (1 + unit.mods.skill));
            if (effect.drain) for (const ally of allies) restore(game, ally, (dealt * effect.drain) / allies.length, unit);
          }
          break;
        case 'heal':
          restore(game, target, unit.atk * effect.power * (1 + unit.mods.heal), unit);
          break;
        case 'shield': {
          const shield = Math.max(target.shield, unit.maxHp * effect.power * (1 + unit.mods.heal));
          if (unit.side === 'hero') logOf(game, unit).mended += shield - target.shield;
          target.shield = shield;
          break;
        }
        case 'status':
          if (isAlive(target)) applyStatus(unit, target, effect);
          break;
        case 'cleanse':
          target.statuses = target.statuses.filter((s) => STATUS[s.kind].good);
          break;
        case 'rush':
          for (const s of target.skills) s.ready -= effect.time;
      }
    }
  }
  event.targets = [...touched];
}

function updateStatuses(game: Game, unit: Unit): void {
  for (const s of unit.statuses) {
    const before = s.left;
    s.left -= TICK;
    // Efeitos contínuos agem uma vez por segundo.
    if (Math.floor(before + 1e-6) === Math.floor(s.left + 1e-6)) continue;
    const { battle } = game, source = [...battle.heroes, ...battle.enemies].find((u) => u.uid === s.source);
    if (s.kind === 'regen') restore(game, unit, s.value, source);
    else if (!STATUS[s.kind].good && (s.kind === 'burn' || s.kind === 'bleed' || s.kind === 'poison')) {
      const amount = s.value * mitigation(unit);
      wound(game, unit, amount, source, s.kind);
      game.events.push({ type: 'damage', uid: unit.uid, amount, crit: false, from: s.source, dot: s.kind });
    }
  }
  if (unit.statuses.some((s) => s.left <= 1e-6)) unit.statuses = unit.statuses.filter((s) => s.left > 1e-6);
  if (unit.mods.regen) restore(game, unit, unit.maxHp * unit.mods.regen * TICK, undefined, false);
}

function act(game: Game, unit: Unit): void {
  if (!isAlive(unit)) return;
  updateStatuses(game, unit);
  if (!isAlive(unit)) return;

  const { battle } = game;
  const allies = (unit.side === 'hero' ? battle.heroes : battle.enemies).filter(isAlive);
  const foes = (unit.side === 'hero' ? battle.enemies : battle.heroes).filter(isAlive);
  if (!foes.length) return;

  for (const s of unit.skills) s.ready -= TICK;
  if (statusValue(unit, 'stun')) return;
  unit.attackIn -= TICK * (1 + unit.mods.haste + statusValue(unit, 'haste'));

  // A mais avançada na árvore tem prioridade.
  for (let i = unit.skills.length - 1; i >= 0; i--) {
    const slot = unit.skills[i];
    if (slot.ready > 0 || !worthUsing(slot.skill, allies)) continue;
    slot.ready = slot.skill.cooldown * (1 - Math.min(0.5, unit.mods.cdr));
    // Um breve intervalo entre ações, para cada uma ser lida na tela.
    for (const other of unit.skills) other.ready = Math.max(other.ready, 0.8);
    unit.attackIn = Math.max(unit.attackIn, 0.6);
    useSkill(game, unit, slot.skill, allies, foes);
    react(game, unit, 'skill');
    if (unit.side === 'hero' && slot.skill.cooldown >= ULTIMATE) game.save.tally.ultimates++;
    return;
  }

  if (unit.attackIn <= 0) {
    unit.attackIn += unit.interval;
    const target = unit.side === 'hero' ? foes[0] : pickByThreat(foes, game.rng);
    game.events.push({ type: 'attack', uid: unit.uid, target: target.uid });
    strike(game, unit, target, 1);
    react(game, unit, 'attack');
  }
}

export function tick(game: Game): void {
  const { battle, save } = game;
  battle.time += TICK;
  if (save.fallen) game.rest += TICK;

  if (battle.phase === 'march') {
    if (battle.time >= (battle.enemies.some((e) => e.boss) ? BALANCE.bossMarchSeconds : BALANCE.marchSeconds)) {
      Object.assign(battle, { phase: 'fight', time: 0 });
      for (const u of [...battle.heroes, ...battle.enemies]) react(game, u, 'start');
      runProcs(game);
    }
    return;
  }
  if (battle.phase !== 'fight') {
    const pause = battle.phase === 'victory' && battle.enemies.some((e) => e.boss) ? BALANCE.bossVictorySeconds : BALANCE.pauseSeconds[battle.phase];
    if (battle.time < pause) return;
    // Espera a luta em curso acabar: a nova tentativa nunca corta um combate.
    if (retryIn(game) === 0) Object.assign(save, { stage: save.maxStage, pushing: true, fallen: false });
    startBattle(game);
    return;
  }

  for (const unit of [...battle.heroes, ...battle.enemies]) {
    act(game, unit);
    runProcs(game);
  }

  if (!battle.enemies.some(isAlive)) {
    battle.phase = 'victory';
    battle.time = 0;
    save.tally.kills += battle.enemies.length;
    for (const e of battle.enemies) { if (e.boss) save.tally.bosses++; if (e.elite) save.tally.elites++; }
    if (battle.trial) { winTrial(game, battle.trial); return; }
    save.gold += Math.round(stageGold(save.stage) * goldOf(save));
    const first = save.pushing && save.stage === save.maxStage;
    const item = rollItem(!isBossStage(save.stage) ? (battle.enemies.some((e) => e.elite) ? 'elite' : 'normal') : first ? 'firstBoss' : 'boss', save.stage, save.nextItem, game.rng, dropBonus(save.legacy), HERO_IDS.filter((id) => save.levels[id] !== undefined));
    if (item) gainItem(game, item);
    if (save.pushing) {
      save.stage++;
      save.maxStage = Math.max(save.maxStage, save.stage);
      save.bestStage = Math.max(save.bestStage, save.maxStage);
      unlockHeroes(game);
    }
    if (save.orders?.level) {
      const before = save.gold;
      levelParty(game);
      game.spent += before - save.gold;
    }
    settleFeats(game);
  } else if (!battle.heroes.some(isAlive) || battle.time >= BALANCE.maxFightSeconds) {
    game.fall = describeFall(game);
    battle.phase = 'defeat';
    battle.time = 0;
    save.tally.falls++;
    settleFeats(game);
    // Perder uma provação não custa nada à jornada.
    if (battle.trial) { game.events.push({ type: 'trial', ...battle.trial, won: false }); return; }
    // Recua e passa a juntar cinzas, até o jogador decidir avançar de novo.
    const boss = Math.floor((save.maxStage - 1) / STAGES_PER_ZONE) * STAGES_PER_ZONE;
    save.stage = save.pushing && save.orders?.boss && boss ? boss : Math.max(1, save.stage - 1);
    if (save.pushing) { save.fallen = true; game.rest = 0; }
    save.pushing = false;
  }
}

function describeFall({ battle, save }: Game): Fall {
  const sum = (pick: (u: Unit) => number) => battle.enemies.reduce((n, u) => n + pick(u), 0);
  return {
    stage: save.stage, trial: battle.trial, foes: [...new Set(battle.enemies.map((e) => e.name))].join(', '), boss: battle.enemies.some((e) => e.boss),
    seconds: battle.time, timeout: battle.heroes.some(isAlive), left: sum((u) => u.hp) / sum((u) => u.maxHp),
    heroes: battle.heroes.map((u) => ({ id: u.hero!, maxHp: u.maxHp, ...(battle.log.get(u.uid) ?? { dealt: 0, taken: 0, mended: 0 }) })),
  };
}

// ---------- Provações, feitos e coleção ----------

export const trialsOpen = (save: Save) => save.bestStage >= TRIAL_STAGE;
/** Desafia o próximo grau de uma provação. */
export function startTrial(game: Game, id: number): boolean {
  if (!trialsOpen(game.save) || !TRIALS[id]) return false;
  startBattle(game, { id, rank: game.save.seals[id] + 1 });
  return true;
}
/** Desiste da provação e volta à jornada. */
export function leaveTrial(game: Game): void { if (game.battle.trial) startBattle(game); }

function winTrial(game: Game, { id, rank }: { id: number; rank: number }): void {
  const { save } = game;
  save.seals[id] = Math.max(save.seals[id], rank);
  save.souls += trialSouls(rank);
  const item = rollItem('firstBoss', trialStage(rank), save.nextItem, game.rng, 1, HERO_IDS.filter((h) => save.levels[h] !== undefined));
  if (item) gainItem(game, item);
  game.events.push({ type: 'trial', id, rank, won: true });
  settleFeats(game);
}

/** Anota os marcos recém-alcançados. */
function settleFeats(game: Game, announce = true): void {
  const { save } = game;
  for (const id of FEAT_IDS) {
    const met = marksMet(FEATS[id], save), before = save.feats[id] ?? 0;
    if (met <= before) continue;
    save.feats[id] = met;
    if (announce) game.events.push({ type: 'feat', feat: id, mark: met });
  }
}

function discover(save: Save, item: Item): void {
  const key = pieceKey(item);
  if (key && !save.found.includes(key)) save.found.push(key);
}

/** Segundos até o grupo tentar de novo por conta própria, ou null se vai esperar o jogador. */
export const retryIn = (game: Game): number | null => (game.save.fallen && game.save.orders?.retry ? Math.max(0, RETRY_SECONDS - game.rest) : null);

/** Retrato do progresso, para contar depois o que mudou na ausência do jogador. */
export const snapshot = ({ save, spent }: Game) => ({ gold: save.gold + spent, maxStage: save.maxStage, nextItem: save.nextItem, shards: save.shards, levels: { ...save.levels } });
export type Snapshot = ReturnType<typeof snapshot>;
export function changesSince(game: Game, from: Snapshot) {
  const { save } = game, now = snapshot(game), ids = HERO_IDS.filter((id) => save.levels[id] !== undefined);
  return {
    gold: now.gold - from.gold, stages: now.maxStage - from.maxStage, items: now.nextItem - from.nextItem, shards: now.shards - from.shards,
    joined: ids.filter((id) => from.levels[id] === undefined),
    levels: ids.reduce((n, id) => n + (from.levels[id] === undefined ? 0 : save.levels[id]! - from.levels[id]!), 0),
  };
}

/** Simula um período inteiro de uma vez (aba em segundo plano ou jogo fechado). */
export function advance(game: Game, seconds: number): { seconds: number; gold: number; stages: number; items: number; shards: number } {
  const simulated = Math.min(Math.max(0, seconds), offlineHours(game.save.legacy) * 3600);
  const before = snapshot(game);
  for (let i = Math.round(simulated / TICK); i > 0; i--) {
    game.events.length = 0;
    tick(game);
  }
  game.events.length = 0;
  const { gold, stages, items, shards } = changesSince(game, before);
  return { seconds: simulated, gold, stages, items, shards };
}

// ---------- Ações do jogador ----------

function unlockHeroes(game: Game): void {
  const { save } = game;
  for (const id of HERO_IDS) {
    if (save.levels[id] !== undefined || save.maxStage < HEROES[id].unlockStage) continue;
    // Chega perto do nível do grupo, para já ser uma opção real.
    const average = save.party.reduce((sum, p) => sum + (save.levels[p] ?? 1), 0) / save.party.length;
    save.levels[id] = Math.max(1, Math.floor(average * 0.8));
    if (save.party.length < MAX_PARTY) save.party.push(id);
    game.events.push({ type: 'unlock', hero: id });
  }
}

/** Atualiza o herói em combate depois de subir nível ou mudar talentos. */
function refreshUnit(game: Game, id: HeroId): void {
  const unit = game.battle.heroes.find((u) => u.hero === id);
  if (!unit) return;
  const { hp, atk, mods, skills, triggers } = fightStats(game.save, id, game.battle.trial);
  unit.hp *= hp / unit.maxHp;
  unit.maxHp = hp;
  unit.atk = atk;
  unit.mods = mods;
  unit.triggers = triggers.map((trigger) => unit.triggers.find((t) => t.trigger === trigger) ?? { trigger, count: 0, spent: false });
  unit.skills = skills.map((skill) => unit.skills.find((s) => s.skill === skill) ?? { skill, ready: skill.cooldown * 0.5 });
}

export function levelUp(game: Game, id: HeroId, count: number): boolean {
  const { save } = game;
  const level = save.levels[id];
  if (level === undefined || count < 1) return false;
  const cost = levelCost(level, count);
  if (save.gold < cost) return false;
  save.gold -= cost;
  save.levels[id] = level + count;
  followPlan(save, id);
  refreshUnit(game, id);
  return true;
}

export function learnTalent(game: Game, id: HeroId, nodeId: string): boolean {
  if (talentBlock(game.save, id, nodeId)) return false;
  const talents = (game.save.talents[id] ??= {});
  talents[nodeId] = (talents[nodeId] ?? 0) + 1;
  const plan = game.save.plan[id], sworn = chosenPath(id, talents);
  // Jurar outro caminho encerra o que vinha sendo seguido.
  if (plan && sworn && chosenPath(id, plan) !== sworn) delete game.save.plan[id];
  refreshUnit(game, id);
  return true;
}

/** Devolve todos os pontos, sem custo. */
export function resetTalents(game: Game, id: HeroId): void {
  delete game.save.talents[id];
  delete game.save.plan[id];
  refreshUnit(game, id);
}

// ---------- Equipamentos ----------

function gainItem(game: Game, item: Item): void {
  const { save } = game;
  save.nextItem++;
  discover(save, item);
  let salvaged = item.rarity <= save.autoSalvage;
  if (salvaged) save.shards += salvageValue(item);
  else {
    save.bag.push(item);
    if (save.bag.length > BAG_SIZE) {
      // Mochila cheia: o pior item destravado vira fragmentos (pode ser o que acabou de cair).
      const loose = save.bag.filter((i) => !i.locked);
      const worst = loose.reduce((a, b) => (b.rarity < a.rarity || (b.rarity === a.rarity && itemScore(b) < itemScore(a)) ? b : a));
      salvaged = worst === item;
      save.shards += salvageValue(worst);
      save.bag = save.bag.filter((i) => i !== worst);
    }
  }
  game.events.push({ type: 'loot', item, salvaged });
}

export function equip(game: Game, id: HeroId, itemId: number): boolean {
  const { save } = game;
  const item = save.bag.find((i) => i.id === itemId);
  if (!item || save.levels[id] === undefined || !canWear(item, id)) return false;
  const gear = (save.gear[id] ??= {});
  const old = gear[item.slot];
  save.bag = save.bag.filter((i) => i !== item);
  if (old) save.bag.push(old);
  gear[item.slot] = item;
  refreshUnit(game, id);
  return true;
}

export function unequip(game: Game, id: HeroId, slot: Slot): boolean {
  const { save } = game;
  const item = save.gear[id]?.[slot];
  if (!item || save.bag.length >= BAG_SIZE) return false;
  delete save.gear[id]![slot];
  save.bag.push(item);
  refreshUnit(game, id);
  return true;
}

/** Troca cada espaço pelo melhor item da mochila. Retorna quantos mudaram. */
export function equipBest(game: Game, id: HeroId): number {
  let changed = 0;
  for (const slot of SLOTS) {
    const options = game.save.bag.filter((i) => i.slot === slot && canWear(i, id));
    if (!options.length) continue;
    const gear = game.save.gear[id], worth = (i: Item) => fitScore(i, gear);
    const best = options.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    const current = gear?.[slot];
    if ((!current || worth(best) > worth(current)) && equip(game, id, best.id)) changed++;
  }
  return changed;
}

/** Procura um item na mochila ou em uso. */
export function findItem(save: Save, itemId: number): { item: Item; hero?: HeroId } | null {
  const loose = save.bag.find((i) => i.id === itemId);
  if (loose) return { item: loose };
  for (const hero of HERO_IDS) for (const slot of SLOTS) {
    const item = save.gear[hero]?.[slot];
    if (item?.id === itemId) return { item, hero };
  }
  return null;
}

export const upgradePrice = (save: Save, item: Item) => Math.ceil(upgradeCost(item) * upgradeDiscount(save.legacy));

export function upgradeItem(game: Game, itemId: number): boolean {
  const { save } = game;
  const found = findItem(save, itemId);
  if (!found || found.item.plus >= MAX_PLUS) return false;
  const cost = upgradePrice(save, found.item);
  if (save.shards < cost) return false;
  save.shards -= cost;
  found.item.plus++;
  save.tally.upgrades++;
  settleFeats(game);
  if (found.hero) refreshUnit(game, found.hero);
  return true;
}

/** Forja uma peça de conjunto escolhida, na força da fase mais alta da jornada. */
export function forge(game: Game, id: HeroId, index: number, slot: Slot): Item | null {
  const { save } = game;
  if (save.levels[id] === undefined || save.shards < FORGE_COST || save.bag.length >= BAG_SIZE) return null;
  save.shards -= FORGE_COST;
  const item = forgeItem(id, index, slot, save.maxStage, save.nextItem++, game.rng);
  save.bag.push(item);
  return item;
}

/** Desmancha itens da mochila que atendem ao filtro e não estão travados. */
export function salvage(game: Game, match: (item: Item) => boolean): number {
  const { save } = game;
  const gone = save.bag.filter((i) => !i.locked && match(i));
  save.shards += gone.reduce((sum, i) => sum + salvageValue(i), 0);
  save.bag = save.bag.filter((i) => !gone.includes(i));
  return gone.length;
}

/** Vai repetir uma fase já alcançada, por exemplo para caçar itens de um chefe. */
export function goToStage(game: Game, stage: number): boolean {
  const { save } = game;
  if (stage < 1 || stage > save.maxStage || stage === save.stage) return false;
  save.stage = stage;
  save.pushing = save.fallen = false;
  startBattle(game);
  return true;
}

// ---------- Renascimento ----------

export const canRebirth = (save: Save) => save.maxStage >= REBIRTH_STAGE;

/** Reaprende, na ordem da árvore, o que cabe dos talentos da vida anterior. */
function followPlan(save: Save, id: HeroId): void {
  const plan = save.plan[id];
  if (!plan) return;
  // Primeiro abre tudo o que puder, depois aprofunda por igual; o talento sem fim fica com a sobra.
  for (const cap of [1, 2, 3, 4, 5, Infinity]) for (const node of allNodes(id)) {
    while (freePoints(save, id) > 0 && (save.talents[id]?.[node.id] ?? 0) < Math.min(cap, plan[node.id] ?? 0) && !talentBlock(save, id, node.id)) {
      const talents = (save.talents[id] ??= {});
      talents[node.id] = (talents[node.id] ?? 0) + 1;
    }
  }
}

/** Tudo o que um caminho tem a oferecer, com o primeiro dos dois dogmas. */
export function pathPlan(id: HeroId, path: PathId): Talents {
  const { trunk, paths } = HEROES[id], { nodes, rise } = paths.find((p) => p.id === path)!, dogma = nodes.find((n) => n.fork);
  return Object.fromEntries([...trunk, ...nodes, ...rise.nodes].filter((n) => !n.fork || n === dogma).map((n) => [n.id, n.ranks]));
}

/** Entrega os talentos a um caminho: gasta os pontos de agora e os que vierem. `null` devolve a escolha ao jogador. */
export function followPath(game: Game, id: HeroId, path: PathId | null): boolean {
  const { save } = game, sworn = chosenPath(id, save.talents[id]);
  if (save.levels[id] === undefined || (path && sworn && sworn.id !== path)) return false;
  if (path) { save.plan[id] = pathPlan(id, path); followPlan(save, id); } else delete save.plan[id];
  refreshUnit(game, id);
  return true;
}

/** Troca níveis, cinzas, talentos e fase por almas. Retorna as almas ganhas, ou 0 se ainda não pode. */
export function rebirth(game: Game): number {
  const { save } = game;
  if (!canRebirth(save)) return 0;
  const souls = soulsFor(save.maxStage);
  save.souls += souls;
  save.rebirths++;
  for (const id of HERO_IDS) {
    const level = save.levels[id];
    if (level === undefined) continue;
    save.memories[id] = Math.max(save.memories[id] ?? 1, level);
    const learned = save.talents[id], plan = save.plan[id];
    // Quem seguia um caminho continua nele, com o que escolheu por fora.
    if (learned) save.plan[id] = plan && chosenPath(id, plan) === chosenPath(id, learned) ? { ...plan, ...Object.fromEntries(Object.entries(learned).map(([k, v]) => [k, Math.max(v, plan[k] ?? 0)])) } : learned;
  }
  Object.assign(save, { gold: 0, stage: 1, maxStage: 1, pushing: true, fallen: false, talents: {} });
  awaken(game);
  return souls;
}

/** Garante o nível mínimo do legado e refaz o combate. */
function awaken(game: Game): void {
  const { save } = game;
  // Antes do primeiro passo da nova vida, todos partem do nível do legado.
  for (const id of HERO_IDS) if (save.levels[id] !== undefined) {
    save.levels[id] = startLevel(save.legacy);
    followPlan(save, id);
  }
  startBattle(game);
}

export function buyLegacy(game: Game, id: LegacyId): boolean {
  const { save } = game;
  const owned = save.legacy[id] ?? 0, cost = legacyCost(id, owned);
  if (owned >= LEGACY[id].max || save.souls < cost) return false;
  save.souls -= cost;
  save.legacy[id] = owned + 1;
  // Vale desde já: quem está abaixo do novo nível inicial é erguido até ele.
  if (id === 'memory') for (const h of HERO_IDS) if (save.levels[h] !== undefined) save.levels[h] = Math.max(save.levels[h]!, startLevel(save.legacy));
  for (const h of HERO_IDS) if (save.levels[h] !== undefined) { followPlan(save, h); refreshUnit(game, h); }
  return true;
}

/** Coloca ou tira um herói do grupo e recomeça o combate. */
/** Quantos níveis `levelParty` compraria agora e por quanto, sem gastar nada. */
export function partyQuote(save: Save, max = 1000): { count: number; cost: number } {
  const levels = save.party.map((id) => save.levels[id]!);
  let count = 0, cost = 0;
  while (count < max) {
    const i = levels.indexOf(Math.min(...levels)), next = levelCost(levels[i]);
    if (cost + next > save.gold) break;
    cost += next; levels[i]++; count++;
  }
  return { count, cost };
}

/** Um da reserva entra no lugar de um do grupo. */
export function swapParty(game: Game, out: HeroId, into: HeroId): boolean {
  const { save } = game;
  if (!save.party.includes(out) || save.party.includes(into) || save.levels[into] === undefined) return false;
  save.party = save.party.map((p) => (p === out ? into : p));
  startBattle(game);
  return true;
}

export function toggleParty(game: Game, id: HeroId): boolean {
  const { save } = game;
  if (save.levels[id] === undefined) return false;
  if (save.party.includes(id)) {
    if (save.party.length === 1) return false;
    save.party = save.party.filter((p) => p !== id);
  } else {
    if (save.party.length >= MAX_PARTY) return false;
    save.party = [...save.party, id];
  }
  startBattle(game);
  return true;
}

/** Liga/desliga o avanço. Ao ligar, volta direto para a fase mais alta já alcançada. */
export function setPushing(game: Game, pushing: boolean): void {
  const { save } = game;
  save.pushing = pushing;
  save.fallen = false;
  if (pushing && save.stage < save.maxStage) {
    save.stage = save.maxStage;
    startBattle(game);
  }
}

/** Sobe sempre quem está mais atrás no grupo. Devolve quantos níveis comprou. */
export function levelParty(game: Game, max = 1000): number {
  let bought = 0;
  while (bought < max) {
    const id = game.save.party.reduce((a, b) => (game.save.levels[b]! < game.save.levels[a]! ? b : a));
    if (!levelUp(game, id, 1)) break;
    bought++;
  }
  return bought;
}
