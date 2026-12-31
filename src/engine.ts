// Simulação pura: não conhece DOM, canvas nem relógio. Quem chama informa o tempo decorrido.
import {
  BALANCE, ENEMIES, HEROES, HERO_IDS, MAX_PARTY, STAGES_PER_ZONE, ZONES,
  type EnemyId, type HeroId, type ZoneDef,
} from './data';

export const TICK = 0.1;

export interface Save {
  version: 1;
  gold: number;
  stage: number;
  maxStage: number;
  /** true: avança ao vencer. false: repete a fase atual para juntar ouro. */
  pushing: boolean;
  /** Nível de cada herói já desbloqueado. */
  levels: Partial<Record<HeroId, number>>;
  party: HeroId[];
  lastSeen: number;
}

export interface Unit {
  uid: number;
  side: 'hero' | 'enemy';
  id: HeroId | EnemyId;
  name: string;
  boss: boolean;
  hp: number;
  maxHp: number;
  atk: number;
  interval: number;
  threat: number;
  shield: number;
  attackIn: number;
  skillIn: number;
}

export type GameEvent =
  | { type: 'attack'; uid: number }
  | { type: 'skill'; uid: number; name: string }
  | { type: 'damage' | 'heal'; uid: number; amount: number }
  | { type: 'unlock'; hero: HeroId };

export interface Battle {
  heroes: Unit[];
  enemies: Unit[];
  phase: 'fight' | 'victory' | 'defeat';
  /** Segundos na fase atual do combate. */
  time: number;
}

export interface Game {
  save: Save;
  battle: Battle;
  events: GameEvent[];
  rng: () => number;
}

export function newSave(now = 0): Save {
  return {
    version: 1, gold: 0, stage: 1, maxStage: 1, pushing: true,
    levels: { knight: 1, priestess: 1, pyromancer: 1 },
    party: ['knight', 'priestess', 'pyromancer'],
    lastSeen: now,
  };
}

export function createGame(save: Save, rng: () => number = Math.random): Game {
  const game: Game = { save, rng, events: [], battle: { heroes: [], enemies: [], phase: 'fight', time: 0 } };
  unlockHeroes(game);
  startBattle(game);
  return game;
}

// ---------- Números ----------

export const heroStats = (id: HeroId, level: number) => {
  const scale = BALANCE.heroGrowth ** (level - 1);
  return { hp: HEROES[id].hp * scale, atk: HEROES[id].atk * scale };
};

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
  return {
    zone: ZONES[index % ZONES.length],
    cycle: Math.floor(index / ZONES.length) + 1,
    step: ((stage - 1) % STAGES_PER_ZONE) + 1,
  };
}

export function stageGold(stage: number): number {
  const each = BALANCE.goldPerEnemy * BALANCE.goldGrowth ** (stage - 1);
  return Math.round(each * (isBossStage(stage) ? BALANCE.bossGold : enemyCount(stage)));
}

const enemyCount = (stage: number) => 2 + ((stage - 1) % 3);

// ---------- Montagem do combate ----------

let nextUid = 1;

function makeHero(id: HeroId, level: number): Unit {
  const def = HEROES[id];
  const { hp, atk } = heroStats(id, level);
  return {
    uid: nextUid++, side: 'hero', id, name: def.name, boss: false, hp, maxHp: hp, atk,
    interval: def.interval, threat: def.threat, shield: 0, attackIn: def.interval * 0.5, skillIn: def.skill.cooldown * 0.5,
  };
}

function makeEnemies(stage: number): Unit[] {
  const { zone } = zoneOf(stage);
  const boss = isBossStage(stage);
  const scale = BALANCE.enemyGrowth ** (stage - 1);
  return Array.from({ length: boss ? 1 : enemyCount(stage) }, (_, i) => {
    const id = boss ? zone.boss : zone.enemies[(stage + i) % zone.enemies.length];
    const def = ENEMIES[id];
    const hp = def.hp * scale * (boss ? BALANCE.bossHp : 1);
    return {
      uid: nextUid++, side: 'enemy' as const, id, name: boss ? zone.bossName : def.name, boss, hp, maxHp: hp,
      atk: def.atk * scale * (boss ? BALANCE.bossAtk : 1), interval: def.interval, threat: 1, shield: 0,
      // Entradas escalonadas para os inimigos não baterem todos juntos.
      attackIn: def.interval * (0.7 + i * 0.15), skillIn: 7,
    };
  });
}

function startBattle(game: Game): void {
  const { save } = game;
  game.battle = {
    heroes: save.party.map((id) => makeHero(id, save.levels[id] ?? 1)),
    enemies: makeEnemies(save.stage),
    phase: 'fight',
    time: 0,
  };
}

// ---------- Combate ----------

const alive = (units: Unit[]) => units.filter((u) => u.hp > 0);
const hpRatio = (u: Unit) => u.hp / u.maxHp;
const mostHurt = (units: Unit[]) => units.reduce((a, b) => (hpRatio(b) < hpRatio(a) ? b : a));

function pickByThreat(units: Unit[], rng: () => number): Unit {
  let roll = rng() * units.reduce((sum, u) => sum + u.threat, 0);
  for (const unit of units) {
    roll -= unit.threat;
    if (roll < 0) return unit;
  }
  return units[units.length - 1];
}

function damage(game: Game, target: Unit, base: number): number {
  const amount = base * (0.9 + game.rng() * 0.2);
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  target.hp = Math.max(0, target.hp - (amount - absorbed));
  game.events.push({ type: 'damage', uid: target.uid, amount });
  return amount;
}

function heal(game: Game, target: Unit, amount: number): void {
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0) return;
  target.hp += healed;
  game.events.push({ type: 'heal', uid: target.uid, amount: healed });
}

/** Usa a habilidade do herói. Retorna false se ela ficaria sem efeito (e deve esperar). */
function useHeroSkill(game: Game, unit: Unit, allies: Unit[], foes: Unit[]): boolean {
  const { skill } = HEROES[unit.id as HeroId];
  const announce = () => game.events.push({ type: 'skill', uid: unit.uid, name: skill.name });
  switch (skill.kind) {
    case 'shield':
      announce();
      unit.shield = unit.maxHp * skill.power;
      return true;
    case 'heal': {
      const target = mostHurt(allies);
      if (hpRatio(target) > 0.85) return false;
      announce();
      heal(game, target, unit.atk * skill.power);
      return true;
    }
    case 'aoe':
      announce();
      for (const foe of foes) damage(game, foe, unit.atk * skill.power);
      return true;
    case 'snipe':
      announce();
      damage(game, foes.reduce((a, b) => (b.hp < a.hp ? b : a)), unit.atk * skill.power);
      return true;
    case 'drain': {
      announce();
      const dealt = damage(game, foes[0], unit.atk * skill.power);
      for (const ally of allies) heal(game, ally, (dealt * 0.4) / allies.length);
      return true;
    }
    case 'execute': {
      announce();
      const target = mostHurt(foes);
      damage(game, target, unit.atk * skill.power * (hpRatio(target) < 0.35 ? 3 : 1));
      return true;
    }
  }
}

function act(game: Game, unit: Unit): void {
  const { battle } = game;
  const allies = alive(unit.side === 'hero' ? battle.heroes : battle.enemies);
  const foes = alive(unit.side === 'hero' ? battle.enemies : battle.heroes);
  if (unit.hp <= 0 || foes.length === 0) return;

  unit.skillIn -= TICK;
  if (unit.skillIn <= 0) {
    if (unit.side === 'hero') {
      if (useHeroSkill(game, unit, allies, foes)) {
        unit.skillIn = HEROES[unit.id as HeroId].skill.cooldown;
        return;
      }
    } else if (unit.boss) {
      game.events.push({ type: 'skill', uid: unit.uid, name: 'Fúria Sombria' });
      for (const foe of foes) damage(game, foe, unit.atk * 0.8);
      unit.skillIn = 7;
      return;
    }
  }

  unit.attackIn -= TICK;
  if (unit.attackIn <= 0) {
    unit.attackIn += unit.interval;
    game.events.push({ type: 'attack', uid: unit.uid });
    damage(game, unit.side === 'hero' ? foes[0] : pickByThreat(foes, game.rng), unit.atk);
  }
}

export function tick(game: Game): void {
  const { battle, save } = game;
  battle.time += TICK;

  if (battle.phase !== 'fight') {
    if (battle.time >= BALANCE.pauseSeconds) startBattle(game);
    return;
  }

  for (const unit of [...battle.heroes, ...battle.enemies]) act(game, unit);

  if (alive(battle.enemies).length === 0) {
    battle.phase = 'victory';
    battle.time = 0;
    save.gold += stageGold(save.stage);
    if (save.pushing) {
      save.stage++;
      save.maxStage = Math.max(save.maxStage, save.stage);
      unlockHeroes(game);
    }
  } else if (alive(battle.heroes).length === 0 || battle.time >= BALANCE.maxFightSeconds) {
    battle.phase = 'defeat';
    battle.time = 0;
    // Recua e passa a juntar ouro, até o jogador decidir avançar de novo.
    save.stage = Math.max(1, save.stage - 1);
    save.pushing = false;
  }
}

/** Simula um período inteiro de uma vez (aba em segundo plano ou jogo fechado). */
export function advance(game: Game, seconds: number): { seconds: number; gold: number; stages: number } {
  const simulated = Math.min(Math.max(0, seconds), BALANCE.offlineCapSeconds);
  const { gold, maxStage } = game.save;
  for (let i = Math.round(simulated / TICK); i > 0; i--) {
    game.events.length = 0;
    tick(game);
  }
  game.events.length = 0;
  return { seconds: simulated, gold: game.save.gold - gold, stages: game.save.maxStage - maxStage };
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

export function levelUp(game: Game, id: HeroId, count: number): boolean {
  const { save, battle } = game;
  const level = save.levels[id];
  if (level === undefined || count < 1) return false;
  const cost = levelCost(level, count);
  if (save.gold < cost) return false;
  save.gold -= cost;
  save.levels[id] = level + count;

  const unit = battle.heroes.find((u) => u.id === id);
  if (unit) {
    const { hp, atk } = heroStats(id, level + count);
    if (unit.hp > 0) unit.hp += hp - unit.maxHp;
    unit.maxHp = hp;
    unit.atk = atk;
  }
  return true;
}

/** Coloca ou tira um herói do grupo e recomeça o combate. */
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
  if (pushing && save.stage < save.maxStage) {
    save.stage = save.maxStage;
    startBattle(game);
  }
}
