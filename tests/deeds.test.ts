import { describe, expect, it } from 'vitest';
import { HERO_IDS, ULTIMATE } from '../src/data';
import { FEATS, FEAT_IDS, PAGES, PIECES } from '../src/deeds';
import { createGame, goldOf, heroStats, leaveTrial, newSave, rebirth, startTrial, tick, type Game, type Save } from '../src/engine';
import { causeOf, fallReport, levelsShort, tipsFor } from '../src/fall';
import { parseSave } from '../src/save';
import { TRIALS, noSeals } from '../src/trials';

const seeded = (n: number) => { const next = lcg(n * 7919); for (let i = 0; i < 5; i++) next(); return next; };
const lcg = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const at = (level: number, over: Partial<Save> = {}, seed = 7) => createGame({ ...newSave(), levels: Object.fromEntries(HERO_IDS.map((id) => [id, level])), party: ['knight', 'priestess', 'pyromancer', 'huntress'], ...over }, seeded(seed));
const finish = (game: Game) => { const b = game.battle; for (let i = 0; i < 3000 && (b.phase === 'march' || b.phase === 'fight'); i++) tick(game); return b.phase; };
const veteran = { stage: 30, maxStage: 90, bestStage: 90, pushing: false };

describe('provações', () => {
  it('só abrem depois da fase 80', () => {
    expect(startTrial(at(50, { maxStage: 80, bestStage: 80 }), 0)).toBe(false);
    expect(startTrial(at(50, veteran), 0)).toBe(true);
  });
  it('vencer dá selo e almas, e a jornada segue de onde estava', () => {
    for (let id = 0; id < TRIALS.length; id++) {
      const game = at(400, veteran), atk = heroStats(game.save, 'knight').atk;
      startTrial(game, id);
      expect(finish(game)).toBe('victory');
      expect(game.save.seals[id]).toBe(1);
      expect(game.save.souls).toBeGreaterThan(0);
      expect(heroStats(game.save, 'knight').atk).toBeGreaterThan(atk);
      for (let i = 0; i < 100 && game.battle.trial; i++) tick(game);
      expect(game.battle.trial).toBeUndefined();
      expect(game.save).toMatchObject({ stage: 30, maxStage: 90, pushing: false });
    }
  });
  it('perder ou desistir não custa nada', () => {
    const game = at(5, { ...veteran, pushing: true, stage: 90 });
    startTrial(game, 2);
    expect(finish(game)).toBe('defeat');
    expect(game.save).toMatchObject({ stage: 90, maxStage: 90, pushing: true, fallen: false, souls: 0, seals: noSeals() });
    startTrial(game, 2);
    leaveTrial(game);
    expect(game.battle.trial).toBeUndefined();
  });
  it('a regra continua valendo se o jogador subir de nível no meio', () => {
    const game = at(50, veteran);
    startTrial(game, 4);
    expect(game.battle.heroes[0].mods.haste).toBeLessThan(heroStats(game.save, game.battle.heroes[0].hero!).mods.haste);
  });
});

describe('feitos e coleção', () => {
  it('marcos sobem, rendem cinzas e atravessam o renascimento', () => {
    const game = at(80, { stage: 1, maxStage: 45, bestStage: 45 }), before = goldOf(game.save);
    game.save.tally.kills = 99;
    finish(game);
    expect(game.save.feats.kills).toBe(1);
    expect(game.events.some((e) => e.type === 'feat' && e.feat === 'kills')).toBe(true);
    expect(goldOf(game.save)).toBeGreaterThan(before);
    rebirth(game);
    expect(game.save.feats.kills).toBe(1);
  });
  it('marcos crescem sempre e o último da coleção é ter tudo', () => {
    for (const id of FEAT_IDS) expect(FEATS[id].marks).toEqual([...FEATS[id].marks].sort((a, b) => a - b));
    expect(FEATS.collection.marks.at(-1)).toBe(PIECES.size);
    expect(PIECES.size).toBe(PAGES.length * 3);
  });
  it('uma página completa fortalece o grupo', () => {
    const game = at(20), hp = heroStats(game.save, 'knight').hp;
    game.save.found = ['z0.weapon', 'z0.armor'];
    expect(heroStats(game.save, 'knight').hp).toBe(hp);
    game.save.found.push('z0.relic');
    expect(heroStats(game.save, 'knight').hp).toBeGreaterThan(hp);
  });
  it('supremas lançadas são contadas', () => {
    const game = at(60, { stage: 20, maxStage: 20, talents: { knight: { t1: 1, t2: 1, t3: 1, b1: 1, b2: 1, b3: 1, b6: 1, b4: 1 } } });
    expect(game.battle.heroes.some((u) => u.skills.some((s) => s.skill.cooldown >= ULTIMATE))).toBe(true);
    for (let i = 0; i < 1200; i++) tick(game);
    expect(game.save.tally.ultimates).toBeGreaterThan(0);
  });
  it('salva, recusa lixo e deduz de um save antigo', () => {
    const save = { ...newSave(), seals: [2, 0, 1, 0, 0, 0, 0, 0], found: ['z0.weapon'], feats: { kills: 1 } };
    expect(parseSave(JSON.stringify(save))).toMatchObject({ seals: save.seals, found: save.found, feats: save.feats });
    expect(parseSave(JSON.stringify({ ...save, seals: 'x', found: ['lixo', 3, 'z0.weapon', 'z0.weapon'], feats: { kills: 99, nada: 1 } }))).toMatchObject({ seals: noSeals(), found: ['z0.weapon'], feats: { kills: FEATS.kills.marks.length } });
    const { seals, tally, feats, found, ...old } = { ...newSave(), stage: 41, maxStage: 41, bestStage: 41 };
    const back = createGame(parseSave(JSON.stringify(old))!);
    expect(back.save).toMatchObject({ seals: noSeals(), found: [], feats: { depth: 3, bosses: 1 } });
    expect(back.events.filter((e) => e.type === 'feat')).toHaveLength(0);
  });
});

describe('relatório de derrota', () => {
  const beaten = (level: number, stage: number) => { const game = at(level, { stage, maxStage: stage, bestStage: stage }); expect(finish(game)).toBe('defeat'); return game; };
  it('conta quem caiu, por quem, e o dano de cada um', () => {
    const game = beaten(8, 20), fall = game.fall!;
    expect(fall.stage).toBe(20);
    expect(fall.left).toBeGreaterThan(0);
    for (const h of fall.heroes) { expect(h.fell).toBeDefined(); expect(h.taken).toBeGreaterThan(0); expect(h.fell!.by).not.toBe(''); }
    expect(fall.heroes.some((h) => h.dealt > 0)).toBe(true);
    expect(causeOf(fall)).toBeTruthy();
    expect(fallReport(game, fall).html).not.toMatch(/undefined|NaN/);
  });
  it('a estimativa de níveis de fato resolve na maioria das vezes', () => {
    let won = 0, tried = 0;
    for (const stage of [12, 15, 20, 25, 30]) for (let level = 6; level < 50; level += 6) {
      const game = at(level, { stage, maxStage: stage, bestStage: stage });
      if (finish(game) !== 'defeat') break;
      const plus = levelsShort(game.save, game.fall!);
      if (!plus) continue;
      for (let seed = 1; seed <= 4; seed++) {
        tried++;
        if (finish(at(level + plus, { stage, maxStage: stage, bestStage: stage }, seed)) === 'victory') won++;
      }
    }
    if (process.env.PACE) console.log('estimativa', won, tried);
    expect(tried).toBeGreaterThan(5);
    expect(won / tried).toBeGreaterThan(0.65);
  });
  it('sugere só o que dá para fazer', () => {
    const game = beaten(8, 20);
    expect(tipsFor(game, game.fall!).join()).toContain('pontos de talento');
    game.save.party = ['knight'];
    expect(tipsFor(game, game.fall!)[0]).toContain('vaga');
  });
});
