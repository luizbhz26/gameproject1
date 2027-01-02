import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOOKS } from '../src/art/looks';
import { ASCENSION_LEVEL, BALANCE, ELITES, ENEMIES, HEROES, HERO_IDS, ZONES, type EnemyId, type HeroId, type Trigger } from '../src/data';
import {
  RETRY_SECONDS, TICK, changesSince, retryIn, snapshot, advance, allNodes, className, forge, buyLegacy, canRebirth, freePoints, heroStats, rebirth, chosenPath, createGame, deriveHero, learnTalent, resetTalents, talentBlock, equip, equipBest, goToStage, eliteChance, enemyPower, salvage, unequip, upgradeItem, isBossStage, levelCost, levelParty, levelUp, maxAffordable, newSave, setPushing, tick, toggleParty, zoneOf,
  type Game, type Save,
} from '../src/engine';
import { BAG_SIZE, FORGE_COST, LEGENDARY, LEGENDS, SLOTS, canWear, parseItem, itemScore, makeItem, rollItem, salvageValue, upgradeCost, type Item } from '../src/gear';
import { LEGACY, LEGACY_IDS, REBIRTH_STAGE, legacyCost, nextSoulStage, soulsFor, type LegacyId } from '../src/legacy';
import { BONDS, BOSS_STORIES, CHAPTER_LEVELS, ENEMY_STORIES, HERO_STORIES, activeBonds, firstSeen } from '../src/lore';
import { describeSkill, describeTrigger } from '../src/describe';
import { DAILY, MAX_COPIES, addCopy, claimSave, decodeSave, encodeSave, keepCopy, loadSave, ownsSave, parseSave, readCopies, storeSave } from '../src/save';
import { CLASS_SETS } from '../src/sets';

function seeded(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finish(game: ReturnType<typeof createGame>) {
  while (game.battle.phase === 'march' || game.battle.phase === 'fight') tick(game);
}

function spendAll(game: ReturnType<typeof createGame>, path: 0 | 1 | 2) {
  for (const id of Object.keys(game.save.levels) as HeroId[]) {
    const { trunk, paths } = HEROES[id];
    for (const node of [...trunk, ...paths[path].nodes.slice(0, -1), ...paths[path].rise.nodes, ...paths[path].nodes.slice(-1)]) while (learnTalent(game, id, node.id));
  }
}

describe('progressão', () => {
  it('o grupo inicial vence a primeira fase sem ajuda', () => {
    for (let seed = 0; seed < 30; seed++) {
      const game = createGame(newSave(), seeded(seed));
      finish(game);
      expect(game.battle.phase).toBe('victory');
      expect(game.save.stage).toBe(2);
      expect(game.save.gold).toBeGreaterThan(0);
    }
  });

  it('derrota recua uma fase e para de avançar', () => {
    const game = createGame({ ...newSave(), stage: 40, maxStage: 40 }, seeded());
    finish(game);
    expect(game.battle.phase).toBe('defeat');
    expect(game.save).toMatchObject({ stage: 39, maxStage: 40, pushing: false });
    setPushing(game, true);
    expect(game.save.stage).toBe(40);
  });

  it.each([0, 1] as const)('um jogador ativo encontra um ritmo razoável (caminho %i)', (path) => {
    const game = createGame(newSave(), seeded(7));
    const reached: Record<number, number> = {};
    const falls: number[] = []; // derrotas por zona
    for (let minute = 1; minute <= 120; minute++) {
      for (let i = 0; i < 6; i++) {
        advance(game, 10);
        for (;;) {
          const id = [...game.save.party].sort((a, b) => game.save.levels[a]! - game.save.levels[b]!)[0];
          if (!levelUp(game, id, 1)) break;
        }
      }
      spendAll(game, path);
      for (const id of game.save.party) equipBest(game, id);
      salvage(game, () => true);
      for (;;) {
        const worn = game.save.party.flatMap((id) => Object.values(game.save.gear[id] ?? {})).sort((a, b) => a.plus - b.plus);
        if (!worn.some((i) => upgradeItem(game, i.id))) break;
      }
      if (!game.save.pushing) {
        const zone = Math.floor((game.save.maxStage - 1) / 10);
        falls[zone] = (falls[zone] ?? 0) + 1;
        setPushing(game, true);
      }
      reached[minute] = game.save.maxStage;
    }
    if (process.env.PACE) process.stderr.write([1, 5, 10, 20, 30, 60, 120].map((m) => `${m}min: fase ${reached[m]}`).join(' | ') + ` | derrotas por zona ${JSON.stringify(falls)} ${JSON.stringify(game.save.levels)}\n`);
    expect(reached[5]).toBeGreaterThanOrEqual(5);
    expect(reached[60]).toBeGreaterThan(20);
    expect(reached[120]).toBeLessThan(120);
  });

  it('zonas têm 10 fases, com chefe na última', () => {
    expect(zoneOf(10)).toMatchObject({ step: 10, cycle: 1 });
    expect(zoneOf(11)).toMatchObject({ step: 1, cycle: 1 });
    expect(zoneOf(41).cycle).toBe(1);
    expect(zoneOf(ZONES.length * 10 + 1).cycle).toBe(2);
    expect(isBossStage(10)).toBe(true);
    expect(isBossStage(11)).toBe(false);
  });
});

describe('grupo e níveis', () => {
  it('cobra o custo certo e recusa sem ouro', () => {
    const game = createGame({ ...newSave(), gold: 100 }, seeded());
    const count = maxAffordable(1, 100);
    expect(levelCost(1, count)).toBeLessThanOrEqual(100);
    expect(levelCost(1, count + 1)).toBeGreaterThan(100);
    expect(levelUp(game, 'knight', count)).toBe(true);
    expect(game.save.gold).toBe(100 - levelCost(1, count));
    expect(levelUp(game, 'knight', 50)).toBe(false);
    expect(levelUp(game, 'executioner', 1)).toBe(false);
  });

  it('desbloqueia heróis pela fase e respeita o limite do grupo', () => {
    const game = createGame({ ...newSave(), stage: 12, maxStage: 12 }, seeded());
    expect(game.save.party).toContain('huntress');
    expect(HEROES.necromancer.unlockStage).toBe(12);
    expect(game.save.levels.necromancer).toBeDefined();
    expect(toggleParty(game, 'necromancer')).toBe(false);
    toggleParty(game, 'pyromancer');
    expect(toggleParty(game, 'necromancer')).toBe(true);
    expect(game.save.party).toHaveLength(4);
  });
});

describe('talentos', () => {
  const veteran = (level = 60) => createGame({ ...newSave(), levels: { knight: level, priestess: level, pyromancer: level } }, seeded());

  it('exige a ordem, o nível do juramento e pontos livres', () => {
    const game = veteran(8);
    expect(talentBlock(game.save, 'knight', 't2')).toMatch('Requer');
    expect(talentBlock(game.save, 'knight', 'a1')).toMatch('nível 10');
    for (let i = 0; i < 4; i++) expect(learnTalent(game, 'knight', 't1')).toBe(true);
    expect(learnTalent(game, 'knight', 't1')).toBe(false);
  });

  it('o juramento exclui o outro caminho até redistribuir', () => {
    const game = veteran();
    expect(learnTalent(game, 'knight', 'a1')).toBe(true);
    expect(chosenPath('knight', game.save.talents.knight)?.className).toBe('Guardião do Túmulo');
    expect(learnTalent(game, 'knight', 'b1')).toBe(false);
    resetTalents(game, 'knight');
    expect(learnTalent(game, 'knight', 'b1')).toBe(true);
  });

  it('toda habilidade de todo herói funciona em combate', () => {
    for (const id of HERO_IDS) for (const path of [0, 1, 2] as const) {
      const game = createGame({ ...newSave(), stage: 40, maxStage: 40, levels: { [id]: 60 }, party: [id] }, seeded());
      spendAll(game, path);
      const { skills } = deriveHero(id, 60, game.save.talents[id]);
      expect(skills).toHaveLength(5);
      const used = new Set<string>();
      game.battle.heroes[0].mods.regen = 0;
      for (let i = 0; i < 600; i++) {
        game.events.length = 0;
        // Ferido, mas nunca morto, para as curas também dispararem.
        for (const u of [...game.battle.heroes, ...game.battle.enemies]) u.hp = u.maxHp * 0.5;
        tick(game);
        for (const e of game.events) if (e.type === 'skill') used.add(e.skill.name);
        for (const u of [...game.battle.heroes, ...game.battle.enemies]) expect(Number.isFinite(u.hp)).toBe(true);
      }
      for (const s of skills) expect(used, `${id}: ${s.name}`).toContain(s.name);
    }
  });

  it('ids de talentos são únicos por herói', () => {
    for (const id of HERO_IDS) expect(new Set(allNodes(id).map((n) => n.id)).size).toBe(allNodes(id).length);
  });
});

describe('equipamentos', () => {
  const withBag = (...rarities: number[]) => {
    const rng = seeded(3);
    const bag = rarities.map((r, i) => makeItem(r, 20, i + 1, rng));
    return createGame({ ...newSave(), bag, nextItem: bag.length + 1 }, seeded());
  };

  it('primeira vitória sobre um chefe sempre dá item raro ou melhor', () => {
    for (let seed = 0; seed < 200; seed++) expect(rollItem('firstBoss', 10, 1, seeded(seed))!.rarity).toBeGreaterThanOrEqual(2);
  });

  it('as raridades respeitam as chances', () => {
    const rng = seeded(5), counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 40000; i++) { const item = rollItem('boss', 10, 1, rng); if (item) counts[item.rarity]++; }
    const total = counts.reduce((a, b) => a + b);
    expect(total / 40000).toBeCloseTo(0.45, 1);
    expect(counts[0]).toBe(0);
    expect(counts[LEGENDARY] / total).toBeCloseTo(0.04, 1);
  });

  it('equipar troca com a mochila, fortalece e nunca perde itens', () => {
    const game = withBag(0, 1, 2, 3, 4, 4, 3);
    const before = deriveHero('knight', 1).atk;
    equipBest(game, 'knight');
    equipBest(game, 'priestess');
    const worn = Object.values(game.save.gear).flatMap((g) => Object.values(g));
    expect(worn.length + game.save.bag.length).toBe(7);
    const s = deriveHero('knight', 1, {}, game.save.gear.knight);
    expect(s.atk + s.hp / 20).toBeGreaterThan(before);
    const [slot, item] = Object.entries(game.save.gear.knight!)[0] as ['weapon', Item];
    expect(unequip(game, 'knight', slot)).toBe(true);
    expect(equip(game, 'executioner', item.id)).toBe(false);
    expect(game.save.bag).toContain(item);
  });

  it('lendários concedem a habilidade própria', () => {
    const game = withBag(4);
    equip(game, 'knight', 1);
    expect(game.battle.heroes.find((u) => u.hero === 'knight')!.skills).toHaveLength(2);
  });

  it('aprimorar cobra fragmentos e desmanchar poupa os travados', () => {
    const game = withBag(3, 0);
    const [epic, common] = game.save.bag;
    expect(upgradeItem(game, epic.id)).toBe(false);
    game.save.shards = 100;
    const cost = upgradeCost(epic), score = itemScore(epic);
    expect(upgradeItem(game, epic.id)).toBe(true);
    expect(game.save.shards).toBe(100 - cost);
    expect(itemScore(epic)).toBeGreaterThan(score);
    expect(salvageValue(epic)).toBeLessThan(20 + cost);
    epic.locked = true;
    expect(salvage(game, () => true)).toBe(1);
    expect(game.save.bag).toEqual([epic]);
    expect(common.locked).toBe(false);
  });

  it('a mochila nunca passa do limite e guarda os melhores', () => {
    const levels = { knight: 60, priestess: 60, pyromancer: 60 };
    const game = createGame({ ...newSave(), levels, stage: 20, maxStage: 20, pushing: false }, seeded());
    const result = advance(game, 4 * 3600);
    expect(result.items).toBeGreaterThan(BAG_SIZE);
    expect(game.save.bag).toHaveLength(BAG_SIZE);
    expect(result.shards).toBeGreaterThan(0);
    expect(new Set(game.save.bag.map((i) => i.id)).size).toBe(BAG_SIZE);
  });

  it('só repete fases já alcançadas, sem avançar sozinho', () => {
    const game = createGame({ ...newSave(), stage: 12, maxStage: 12 }, seeded());
    expect(goToStage(game, 13)).toBe(false);
    expect(goToStage(game, 10)).toBe(true);
    expect(game.save).toMatchObject({ stage: 10, pushing: false, maxStage: 12 });
    expect(game.battle.enemies[0].boss).toBe(true);
  });

  it('o save guarda itens, descarta os inválidos e aceita saves antigos', () => {
    const game = withBag(2, 4, 1);
    equip(game, 'knight', 1);
    expect(parseSave(JSON.stringify(game.save))).toEqual(game.save);
    const bad = { ...game.save, bag: [{ ...game.save.bag[0], rarity: 9 }, { ...game.save.bag[0], mods: { crit: 99 } }, game.save.bag[0], null] };
    const read = parseSave(JSON.stringify(bad))!;
    expect(read.bag).toHaveLength(1);
    const { gear, bag, shards, autoSalvage, nextItem, bestStage, memories, plan, souls, legacy, rebirths, ...old } = newSave(5);
    void [gear, bag, shards, autoSalvage, nextItem, bestStage, memories, plan, souls, legacy, rebirths];
    expect(parseSave(JSON.stringify(old))).toEqual(newSave(5));
  });
});

describe('classes: reações e dogmas', () => {
  /** Combate com um herói e gatilhos escolhidos contra a fase dada. */
  const arena = (trigger: Trigger, stage = 1) => {
    const game = createGame({ ...newSave(), levels: { knight: 40, priestess: 40 }, party: ['knight', 'priestess'], stage, maxStage: Math.max(stage, 1) }, seeded(4));
    const [hero, friend] = game.battle.heroes;
    hero.triggers = [{ trigger, count: 0, spent: false }];
    friend.triggers = [];
    return { game, hero, friend };
  };
  const make = (on: Trigger['on'], effects: Trigger['effects'], extra: Partial<Trigger> = {}): Trigger => ({ name: 'Teste', fx: 'dark', cooldown: 0, on, effects, ...extra });
  const run = (game: ReturnType<typeof createGame>, seconds: number) => {
    const procs: string[] = [];
    for (let i = 0; i < seconds / 0.1; i++) { game.events.length = 0; tick(game); for (const e of game.events) if (e.type === 'skill' && e.proc) procs.push(e.skill.name); if (game.battle.phase === 'victory') break; }
    return procs;
  };

  it('todo talento, traço e fúria se descreve e tem alvo válido', () => {
    for (const id of HERO_IDS) {
      expect(describeTrigger(HEROES[id].trait)).toMatch(/: .+\.$/);
      for (const node of allNodes(id)) {
        if (node.trigger) expect(describeTrigger(node.trigger)).not.toMatch(/undefined|NaN/);
        if (node.skill) expect(describeSkill(node.skill)).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('só um dogma por caminho, e qualquer um abre o Eco', () => {
    for (const id of HERO_IDS) for (const p of ['a', 'b', 'c'] as const) {
      const levels = { [id]: 120 } as Partial<Record<HeroId, number>>;
      const game = createGame({ ...newSave(), levels, party: [id], maxStage: 40 }, seeded());
      const chain = HEROES[id].paths.find((x) => x.id === p)!.nodes;
      for (const n of chain.slice(0, -3)) while (learnTalent(game, id, n.id));
      expect(talentBlock(game.save, id, `${p}5`)).toMatch(' ou ');
      expect(learnTalent(game, id, `${p}8`)).toBe(true);
      expect(talentBlock(game.save, id, `${p}7`)).toMatch('dogma');
      expect(learnTalent(game, id, `${p}5`)).toBe(true);
      expect(parseSave(JSON.stringify(game.save))!.talents[id]).toEqual(game.save.talents[id]);
    }
  });

  it('reações de início e "uma vez por luta" acontecem uma vez', () => {
    const { game } = arena(make('start', [{ do: 'shield', to: 'allies', power: 0.1 }]));
    expect(run(game, 2.2)).toEqual(['Teste']);
    expect(game.battle.heroes.every((u) => u.shield > 0)).toBe(true);
  });

  it('abate dispara reação mesmo dentro de outra, sem laço infinito', () => {
    const { game, hero } = arena(make('kill', [{ do: 'damage', to: 'enemies', power: 1000 }]), 3);
    hero.atk = 1e6;
    run(game, 10);
    expect(game.battle.phase).toBe('victory');
  });

  it('reerguer traz de volta um aliado caído, uma vez', () => {
    const { game, friend } = arena(make('fallen', [{ do: 'revive', power: 0.4 }], { once: true }));
    game.battle.enemies.forEach((e) => { e.hp = e.maxHp = 1e9; });
    run(game, 2.1);
    let revived = 0;
    for (let i = 0; i < 2; i++) {
      friend.hp = 0.001; friend.shield = 0; friend.statuses = [{ kind: 'poison', value: 50, left: 3, source: game.battle.enemies[0].uid }];
      for (let k = 0; k < 15; k++) { game.events.length = 0; tick(game); revived += game.events.filter((e) => e.type === 'revive').length; }
    }
    expect(revived).toBe(1);
    expect(friend.hp).toBe(0);
  });
});

describe('dificuldade gradual', () => {
  it('cresce sempre: acelera até o Abismo e segue firme depois dele', () => {
    const growth = (s: number) => enemyPower(s + 1) / enemyPower(s);
    expect(enemyPower(1)).toBeCloseTo(1);
    for (let s = 1; s < BALANCE.enemyGrowth.turn - 1; s++) expect(growth(s + 1)).toBeGreaterThanOrEqual(growth(s) - 1e-9);
    for (let s = BALANCE.enemyGrowth.turn; s < 200; s++) expect(growth(s)).toBeCloseTo(BALANCE.enemyGrowth.deep);
    expect(growth(1)).toBeLessThan(BALANCE.enemyGrowth.to);
    for (let s = 1; s < 200; s++) if (!isBossStage(s) && !isBossStage(s + 1)) expect(eliteChance(s + 1)).toBeGreaterThanOrEqual(eliteChance(s));
  });

  it('elites só surgem na hora certa e com o dom aplicado', () => {
    const roster = (stage: number) => Array.from({ length: 200 }, (_, seed) => createGame({ ...newSave(), stage, maxStage: stage }, seeded(seed)).battle.enemies);
    expect(roster(9).flat().some((e) => e.elite)).toBe(false);
    const elites = roster(28).flat().filter((e) => e.elite);
    expect(new Set(elites.map((e) => e.elite)).size).toBe(Object.keys(ELITES).length);
    expect(elites.find((e) => e.elite === 'armored')!.mods.guard).toBeCloseTo(0.3);
    expect(Math.max(...roster(48).map((r) => r.filter((e) => e.elite).length))).toBe(2);
  });

  it('chefes se enfurecem uma vez, só a partir da fase certa', () => {
    const wraths = (stage: number) => {
      const levels = { knight: 40, priestess: 40, pyromancer: 40 };
      const game = createGame({ ...newSave(), levels, stage, maxStage: stage }, seeded());
      let count = 0;
      while (game.battle.phase === 'march' || game.battle.phase === 'fight') { game.events.length = 0; tick(game); count += game.events.filter((e) => e.type === 'wrath').length; }
      return count;
    };
    expect(wraths(10)).toBe(0);
    expect(wraths(20)).toBe(1);
  });
});

describe('renascimento', () => {
  const veteran = (stage = 45) => createGame({
    ...newSave(), gold: 999, stage, maxStage: stage, bestStage: stage, shards: 7, bag: [makeItem(4, 40, 1, seeded())], nextItem: 2,
    levels: { knight: 60, priestess: 60, pyromancer: 60 }, talents: { knight: { t1: 5, t2: 1, t3: 5, b1: 1, b2: 3 } },
  }, seeded());

  it('só depois de Azgaroth, e rende mais quanto mais longe', () => {
    const early = veteran(REBIRTH_STAGE - 1);
    expect(canRebirth(early.save)).toBe(false);
    expect(rebirth(early)).toBe(0);
    expect(early.save.levels.knight).toBe(60);
    for (let s = REBIRTH_STAGE; s < 150; s++) {
      expect(soulsFor(s + 1)).toBeGreaterThanOrEqual(soulsFor(s));
      expect(soulsFor(nextSoulStage(s))).toBeGreaterThan(soulsFor(s));
    }
  });

  it('zera a jornada e guarda o que é permanente', () => {
    const game = veteran();
    const gained = rebirth(game);
    expect(gained).toBe(soulsFor(45));
    expect(game.save).toMatchObject({ gold: 0, stage: 1, maxStage: 1, bestStage: 45, souls: gained, rebirths: 1, shards: 7, pushing: true, talents: {} });
    expect(new Set(Object.values(game.save.levels))).toEqual(new Set([1]));
    expect(game.save.levels.necromancer).toBe(1);
    expect(game.save.memories.knight).toBe(60);
    expect(game.save.bag).toHaveLength(1);
    expect(game.battle.heroes[0].maxHp).toBeCloseTo(heroStats(game.save, 'knight').hp);
    expect(parseSave(JSON.stringify(game.save))).toEqual(game.save);
  });

  it('reaprende os talentos antigos sozinho, até o jogador mudar de ideia', () => {
    const game = veteran();
    const before = structuredClone(game.save.talents.knight);
    rebirth(game);
    game.save.gold = 1e9;
    levelUp(game, 'knight', 9);
    expect(game.save.talents.knight).toEqual({ t1: 1, t2: 1, t3: 1, b1: 1, b2: 1 });
    levelUp(game, 'knight', 50);
    expect(game.save.talents.knight).toEqual(before);
    resetTalents(game, 'knight');
    levelUp(game, 'knight', 2);
    expect(game.save.talents.knight).toBeUndefined();
  });

  it('o legado cobra almas, respeita o máximo e fortalece', () => {
    const game = veteran();
    expect(buyLegacy(game, 'blade')).toBe(false);
    game.save.souls = 1e6;
    const { atk, hp } = heroStats(game.save, 'knight'), points = freePoints(game.save, 'knight');
    for (const id of LEGACY_IDS) {
      const had = game.save.souls;
      expect(buyLegacy(game, id)).toBe(true);
      expect(had - game.save.souls).toBe(legacyCost(id, 0));
      expect(LEGACY[id].effect(1)).not.toMatch(/undefined|NaN/);
    }
    expect(heroStats(game.save, 'knight').atk / atk).toBeCloseTo(1.15);
    expect(heroStats(game.save, 'knight').hp / hp).toBeCloseTo(1.15);
    expect(freePoints(game.save, 'knight')).toBe(points + 1);
    while (buyLegacy(game, 'vigil'));
    expect(game.save.legacy.vigil).toBe(LEGACY.vigil.max);
    expect(advance(game, 1e6).seconds).toBe(16 * 3600);
    game.save.levels.knight = 1;
    buyLegacy(game, 'memory');
    expect(game.save.levels.knight).toBe(11);
  });

  it('cada vida vai mais longe que a anterior', () => {
    const game = createGame(newSave(), seeded(11));
    const lives: { best: number; minutes: number; souls: number; to41: number }[] = [];
    let since = 0, best = 0, stuck = 0, to41 = 0;
    for (let minute = 1; minute <= 12 * 60 && lives.length < 5; minute++) {
      for (let i = 0; i < 4; i++) {
        advance(game, 15);
        for (;;) {
          const id = [...game.save.party].sort((a, b) => game.save.levels[a]! - game.save.levels[b]!)[0];
          if (!levelUp(game, id, 1)) break;
        }
      }
      spendAll(game, 1);
      for (const id of game.save.party) equipBest(game, id);
      salvage(game, () => true);
      for (;;) { const worn = game.save.party.flatMap((id) => Object.values(game.save.gear[id] ?? {})).sort((a, b) => a.plus - b.plus); if (!worn.some((i) => upgradeItem(game, i.id))) break; }
      if (!game.save.pushing) setPushing(game, true);
      if (game.save.maxStage > best) { best = game.save.maxStage; stuck = 0; } else stuck++;
      if (!to41 && best >= 41) to41 = minute - since;
      if (canRebirth(game.save) && stuck >= 12) {
        const souls = rebirth(game);
        lives.push({ best, minutes: minute - since, souls, to41 });
        const wish: LegacyId[] = ['blade', 'flesh', 'ember', 'blade', 'flesh', 'memory', 'oath'];
        for (let i = 0, misses = 0; misses < wish.length; i++) misses = buyLegacy(game, wish[i % wish.length]) ? 0 : misses + 1;
        since = minute; best = 0; stuck = 0; to41 = 0;
      }
    }
    if (process.env.PACE) process.stderr.write(lives.map((l) => JSON.stringify(l)).join('\n') + '\n');
    expect(lives.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < lives.length; i++) {
      expect(lives[i].best).toBeGreaterThanOrEqual(lives[i - 1].best);
      expect(lives[i].to41).toBeLessThan(lives[i - 1].to41);
    }
    expect(lives.at(-1)!.best).toBeGreaterThan(lives[0].best + 5);
  }, 30_000);
});

describe('evoluções e conjuntos de classe', () => {
  it('a ascensão pede dogma e nível, muda o nome e fica no save', () => {
    for (const id of HERO_IDS) for (const path of HEROES[id].paths) {
      const game = createGame({ ...newSave(), levels: { [id]: 120 }, party: [id], maxStage: 60 }, seeded());
      const top = path.rise.nodes[0].id;
      for (const n of path.nodes.slice(0, -3)) while (learnTalent(game, id, n.id));
      expect(talentBlock(game.save, id, top)).toMatch('dogma');
      expect(learnTalent(game, id, `${path.id}7`)).toBe(true);
      game.save.levels[id] = ASCENSION_LEVEL - 1;
      expect(talentBlock(game.save, id, top)).toMatch(/nível|ponto/i);
      game.save.levels[id] = 120;
      expect(learnTalent(game, id, top)).toBe(true);
      expect(className(id, game.save.talents[id])).toBe(path.rise.className);
      expect(LOOKS[`${id}:${path.id}+`]).toBeDefined();
      expect(parseSave(JSON.stringify(game.save))!.talents[id]).toEqual(game.save.talents[id]);
    }
  });

  it('peça de classe só serve no dono, e o conjunto soma bônus com duas e três', () => {
    const game = createGame({ ...newSave(), levels: { knight: 30, priestess: 30 }, party: ['knight', 'priestess'], maxStage: 30, shards: FORGE_COST * 3 }, seeded());
    const set = CLASS_SETS.knight[1];
    const items = SLOTS.map((slot) => forge(game, 'knight', 1, slot)!);
    expect(game.save.shards).toBe(0);
    expect(forge(game, 'knight', 1, 'weapon')).toBeNull();
    for (const i of items) { expect(i.rarity).toBeGreaterThanOrEqual(2); expect(canWear(i, 'priestess')).toBe(false); expect(equip(game, 'priestess', i.id)).toBe(false); expect(parseItem(structuredClone(i))).toEqual(i); }
    const has = () => heroStats(game.save, 'knight').triggers.includes(set.three);
    equip(game, 'knight', items[0].id);
    const one = heroStats(game.save, 'knight').mods.crit;
    equip(game, 'knight', items[1].id);
    expect(heroStats(game.save, 'knight').mods.crit).toBeCloseTo(one + set.two.crit!);
    expect(has()).toBe(false);
    equip(game, 'knight', items[2].id);
    expect(has()).toBe(true);
    expect(parseSave(JSON.stringify(game.save))!.gear.knight).toEqual(game.save.gear.knight);
  });

  it('item de classe adulterado não entra no save', () => {
    const item = { id: 1, slot: 'weapon', rarity: 3, level: 9, plus: 0, name: 1, mods: {}, locked: false };
    expect(parseItem({ ...item, hero: 'knight' })).not.toBeNull();
    for (const bad of [{ hero: 'rei' }, { hero: 'knight', name: 3 }, { hero: 'knight', rarity: 1 }, { hero: null }]) expect(parseItem({ ...item, ...bad })).toBeNull();
  });

  it('peças de classe caem só para heróis que já chegaram, e toda reação se descreve', () => {
    const rng = seeded(4), seen = new Set<string>();
    for (let i = 0; i < 4000; i++) { const item = rollItem('boss', 50, i, rng, 1, ['knight', 'huntress']); if (item?.hero) seen.add(`${item.hero}${item.name}${item.slot}`); }
    expect(seen.size).toBe(18);
    expect([...seen].every((s) => /^(knight|huntress)/.test(s))).toBe(true);
    for (const id of HERO_IDS) for (const s of CLASS_SETS[id]) expect(describeTrigger(s.three)).not.toMatch(/undefined|NaN/);
  });

  it('cada zona tem chefe, conjunto lendário e figura próprios', () => {
    expect(ZONES).toHaveLength(8);
    expect(LEGENDS).toHaveLength(ZONES.length);
    expect(new Set(ZONES.map((z) => z.scenery)).size).toBe(ZONES.length);
    for (const z of ZONES) for (const id of [...z.enemies, z.heavy, z.boss.sprite]) expect(LOOKS[id], id).toBeDefined();
    expect(enemyPower(41) / enemyPower(40)).toBeCloseTo(BALANCE.enemyGrowth.deep);
  });
});

describe('ordens do grupo', () => {
  const weak = (orders: Partial<Save['orders'] & object> | null, maxStage = 25) => createGame({
    ...newSave(), stage: maxStage, maxStage, levels: { knight: 8 }, party: ['knight'], orders: orders && { level: false, retry: false, boss: false, ...orders },
  }, seeded());
  const untilFall = (game: Game) => { for (let i = 0; i < 5000 && game.save.pushing; i++) tick(game); };

  it('sem ordens, a derrota recua uma fase e espera o jogador', () => {
    const game = weak(null);
    untilFall(game);
    expect(game.save).toMatchObject({ stage: 24, pushing: false, fallen: true, gold: 0 });
    expect(retryIn(game)).toBeNull();
    for (let t = 0; t < RETRY_SECONDS * 2; t += TICK) { tick(game); expect(game.save.pushing).toBe(false); }
  });

  it('tenta de novo depois do descanso, sem cortar a luta em curso', () => {
    const game = weak({ retry: true });
    untilFall(game);
    expect(retryIn(game)).toBeCloseTo(RETRY_SECONDS);
    let waited = 0;
    while (!game.save.pushing && waited < RETRY_SECONDS * 2) { const { phase } = game.battle; tick(game); waited += TICK; if (game.save.pushing) expect(['defeat', 'victory']).toContain(phase); }
    expect(waited).toBeGreaterThanOrEqual(RETRY_SECONDS - 1);
    expect(game.save).toMatchObject({ stage: 25, pushing: true, fallen: false });
  });

  it('quem mandou parar não é desobedecido', () => {
    for (const stop of [(g: Game) => setPushing(g, false), (g: Game) => goToStage(g, 3)]) {
      const game = weak({ retry: true }, 12);
      untilFall(game);
      stop(game);
      expect(retryIn(game)).toBeNull();
      advance(game, RETRY_SECONDS * 3);
      expect(game.save).toMatchObject({ pushing: false, maxStage: 12 });
    }
  });

  it('junta no último chefe vencido, e recua dele se não der conta', () => {
    const game = weak({ boss: true }, 30);
    untilFall(game);
    expect(game.save.stage).toBe(20);
    for (let i = 0; i < 5000 && game.save.stage === 20; i++) tick(game);
    expect(game.save.stage).toBe(19);
    const early = weak({ boss: true }, 7);
    early.save.levels.knight = 1;
    untilFall(early);
    expect(early.save.maxStage).toBeLessThan(11);
    expect(early.save.stage).toBe(early.save.maxStage - 1);
  });

  it('sobe níveis após a vitória, e o relato conta as cinzas gastas', () => {
    const game = createGame({ ...newSave(), orders: { level: true, retry: false, boss: false } }, seeded());
    const from = snapshot(game), result = advance(game, 600), seen = changesSince(game, from);
    expect(game.save.levels.knight).toBeGreaterThan(5);
    expect(seen.levels).toBeGreaterThan(10);
    expect(result.gold).toBeGreaterThan(game.save.gold);
    expect(seen.gold).toBe(result.gold);
    expect(seen.joined).toContain('huntress');
  });

  it('com as ordens, um grupo esquecido vai muito além', () => {
    const far = (on: boolean) => { const g = createGame({ ...newSave(), orders: { level: on, retry: on, boss: on } }, seeded(2)); advance(g, 8 * 3600); return g.save.maxStage; };
    expect(far(true)).toBeGreaterThan(far(false) + 15);
  });

  it('ordens vão para o save; os antigos ficam sem decidir', () => {
    const save = { ...newSave(), pushing: false, fallen: true, orders: { level: true, retry: false, boss: true } };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
    const { orders, fallen, ...old } = save;
    expect(orders && fallen && parseSave(JSON.stringify(old))).toMatchObject({ orders: null, fallen: false });
    expect(parseSave(JSON.stringify({ ...save, orders: { level: 'sim', invadir: true } }))!.orders).toEqual({ level: false, retry: false, boss: false });
  });
});

describe('proteção do progresso', () => {
  const KEY = 'gameproject1.save', data = new Map<string, string>();
  beforeEach(() => { data.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } }); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const at = (stage: number) => ({ ...newSave(), stage, maxStage: stage, bestStage: stage });

  it('avisa quando o save não pode ser lido e não o apaga', () => {
    expect(loadSave()).toEqual({ save: null, broken: false });
    for (const bad of ['{"version":1,"gold":', '{"version":2}']) {
      data.set(KEY, bad);
      expect(loadSave()).toEqual({ save: null, broken: true });
      expect(data.get(KEY)).toBe(bad);
      expect(data.get(`${KEY}.corrompido`)).toBe(bad);
    }
    storeSave(at(5), 1);
    expect(loadSave()).toMatchObject({ broken: false, save: { stage: 5 } });
  });

  it('só a última aba a pedir é dona do progresso', () => {
    expect(ownsSave()).toBe(true);
    claimSave();
    expect(ownsSave()).toBe(true);
    data.set(`${KEY}.dono`, 'outra');
    expect(ownsSave()).toBe(false);
    claimSave();
    expect(ownsSave()).toBe(true);
  });

  it('guarda poucas cópias e nunca perde a que foi mais longe', () => {
    let list: ReturnType<typeof readCopies> = [];
    for (let i = 0; i < 12; i++) list = addCopy(list, { at: i, why: 'x', raw: JSON.stringify(at(i === 2 ? 70 : i + 1)) });
    expect(list).toHaveLength(MAX_COPIES);
    expect(list.map((c) => c.at)).toEqual([11, 10, 9, 8, 2]);
  });

  it('a cópia automática espera doze horas; as outras não', () => {
    const h = 3600_000;
    keepCopy(at(3), DAILY, h);
    keepCopy(at(4), DAILY, 5 * h);
    expect(readCopies()).toHaveLength(1);
    keepCopy(at(5), 'antes de recomeçar', 6 * h);
    keepCopy(at(6), DAILY, 14 * h);
    expect(readCopies().map((c) => parseSave(c.raw)!.stage)).toEqual([6, 5, 3]);
    data.set(`${KEY}.anterior`, JSON.stringify(at(44)));
    expect(readCopies().at(-1)).toMatchObject({ why: 'antes de trocar o progresso' });
    data.set(`${KEY}.copias`, 'lixo');
    expect(readCopies()).toEqual([]);
  });
});

describe('miniatura de desktop', () => {
  it('o código de progresso vai e volta igual, e recusa lixo', () => {
    const game = createGame({ ...newSave(), levels: { knight: 30, priestess: 12 }, party: ['knight', 'priestess'], maxStage: 30, shards: 200 }, seeded());
    forge(game, 'knight', 0, 'relic');
    const code = encodeSave(game.save);
    expect(decodeSave(code)).toEqual(parseSave(JSON.stringify(game.save)));
    expect(decodeSave(`  ${code.slice(0, 40)}\n${code.slice(40)} `)).toEqual(decodeSave(code));
    for (const bad of ['', 'abc', '%%%', code.slice(0, -30), btoa('{"version":2}')]) expect(decodeSave(bad)).toBeNull();
  });

  it('subir níveis nivela o grupo e para quando as cinzas acabam', () => {
    const game = createGame({ ...newSave(), levels: { knight: 9, priestess: 1, huntress: 5 }, party: ['knight', 'priestess'], gold: 5000 }, seeded());
    const sum = () => game.save.party.reduce((n, id) => n + game.save.levels[id]!, 0), before = sum();
    const bought = levelParty(game), { levels, gold, party } = game.save, high = party.map((id) => levels[id]!);
    expect(bought).toBeGreaterThan(20);
    expect(sum() - before).toBe(bought);
    expect(Math.max(...high) - Math.min(...high)).toBeLessThanOrEqual(1);
    expect(levels.huntress).toBe(5);
    expect(gold).toBeGreaterThanOrEqual(0);
    expect(gold).toBeLessThan(levelCost(Math.min(...high), 1));
  });
});

describe('histórias e elos', () => {
  it('todo personagem tem história', () => {
    for (const id of HERO_IDS) expect(HERO_STORIES[id].chapters).toHaveLength(CHAPTER_LEVELS.length);
    for (const id of Object.keys(ENEMIES) as EnemyId[]) { expect(ENEMY_STORIES[id].length).toBeGreaterThan(40); expect(firstSeen(id)).toBeGreaterThan(0); }
    for (const z of ZONES) expect(BOSS_STORIES[z.boss.sprite]).toHaveLength(2);
  });

  it('o elo só vale com os dois no grupo', () => {
    expect(activeBonds(['knight', 'pyromancer'])).toEqual([]);
    expect(activeBonds(['knight', 'priestess'])).toHaveLength(1);
    const alone = deriveHero('knight', 1, {}, {}, ['knight']), together = deriveHero('knight', 1, {}, {}, ['knight', 'priestess']);
    expect(together.mods.guard - alone.mods.guard).toBeCloseTo(BONDS[0].mods.guard!);
  });
});

describe('offline e save', () => {
  it('rende ouro offline, com teto e sem tempo negativo', () => {
    const game = createGame({ ...newSave(), pushing: false }, seeded());
    expect(advance(game, -500)).toEqual({ seconds: 0, gold: 0, stages: 0, items: 0, shards: 0 });
    const result = advance(game, 1e9);
    expect(result.seconds).toBe(8 * 3600);
    expect(result.gold).toBeGreaterThan(0);
  });

  it('oito horas offline são simuladas em poucos segundos', () => {
    const levels = { knight: 60, priestess: 60, pyromancer: 60, huntress: 60 };
    const game = createGame({ ...newSave(), stage: 34, maxStage: 34, levels, party: ['knight', 'priestess', 'pyromancer', 'huntress'], pushing: false }, seeded());
    spendAll(game, 0);
    const start = performance.now();
    advance(game, 8 * 3600);
    if (process.env.PACE) process.stderr.write(`8h em ${Math.round(performance.now() - start)}ms\n`);
    expect(performance.now() - start).toBeLessThan(5000);
  });

  it('faz ida e volta e rejeita dados inválidos', () => {
    const save = { ...newSave(123), gold: 42, levels: { ...newSave().levels, knight: 10 }, talents: { knight: { t1: 3 } } };
    expect(parseSave(JSON.stringify({ ...save, talents: { knight: { t1: 5, t2: 1 } } }))!.talents).toEqual({});
    expect(parseSave(JSON.stringify(save))).toEqual(save);
    for (const bad of ['', '{', 'null', '{"version":2}', JSON.stringify({ ...save, gold: null }), JSON.stringify({ ...save, party: ['x'] })]) {
      expect(parseSave(bad)).toBeNull();
    }
  });
});
