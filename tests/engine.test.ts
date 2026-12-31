import { describe, expect, it } from 'vitest';
import { BALANCE, HEROES, HERO_IDS, type HeroId } from '../src/data';
import {
  advance, allNodes, chosenPath, createGame, deriveHero, learnTalent, resetTalents, talentBlock, equip, equipBest, goToStage, salvage, unequip, upgradeItem, isBossStage, levelCost, levelUp, maxAffordable, newSave, setPushing, tick, toggleParty, zoneOf,
} from '../src/engine';
import { BAG_SIZE, LEGENDARY, itemScore, makeItem, rollItem, salvageValue, upgradeCost, type Item } from '../src/gear';
import { parseSave } from '../src/save';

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

function spendAll(game: ReturnType<typeof createGame>, path: 0 | 1) {
  for (const id of Object.keys(game.save.levels) as HeroId[]) {
    const { trunk, paths } = HEROES[id];
    for (const node of [...trunk, ...paths[path].nodes]) while (learnTalent(game, id, node.id));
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
      if (!game.save.pushing) setPushing(game, true);
      reached[minute] = game.save.maxStage;
    }
    if (process.env.PACE) process.stderr.write([1, 5, 10, 20, 30, 60, 120].map((m) => `${m}min: fase ${reached[m]}`).join(' | ') + JSON.stringify(game.save.levels) + '\n');
    expect(reached[5]).toBeGreaterThanOrEqual(5);
    expect(reached[60]).toBeGreaterThan(20);
    expect(reached[120]).toBeLessThan(120);
  });

  it('zonas têm 10 fases, com chefe na última', () => {
    expect(zoneOf(10)).toMatchObject({ step: 10, cycle: 1 });
    expect(zoneOf(11)).toMatchObject({ step: 1, cycle: 1 });
    expect(zoneOf(41).cycle).toBe(2);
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
    for (const id of HERO_IDS) for (const path of [0, 1] as const) {
      const game = createGame({ ...newSave(), stage: 40, maxStage: 40, levels: { [id]: 60 }, party: [id] }, seeded());
      spendAll(game, path);
      const { skills } = deriveHero(id, 60, game.save.talents[id]);
      expect(skills).toHaveLength(4);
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
    const { gear, bag, shards, autoSalvage, nextItem, ...old } = newSave(5);
    void [gear, bag, shards, autoSalvage, nextItem];
    expect(parseSave(JSON.stringify(old))).toEqual(newSave(5));
  });
});

describe('offline e save', () => {
  it('rende ouro offline, com teto e sem tempo negativo', () => {
    const game = createGame({ ...newSave(), pushing: false }, seeded());
    expect(advance(game, -500)).toEqual({ seconds: 0, gold: 0, stages: 0, items: 0, shards: 0 });
    const result = advance(game, 1e9);
    expect(result.seconds).toBe(BALANCE.offlineCapSeconds);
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
