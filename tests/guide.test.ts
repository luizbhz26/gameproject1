import { describe, expect, it } from 'vitest';
import { HEROES, HERO_IDS } from '../src/data';
import { chosenPath, createGame, followPath, freePoints, learnTalent, levelUp, newSave, pathPlan, rebirth, spentPoints, talentBlock, type Save } from '../src/engine';
import { PARTS, isShown, tipFor } from '../src/guide';
import { parseSave } from '../src/save';

const game = (over: Partial<Save> = {}) => createGame({ ...newSave(), ...over }, () => 0.5);

describe('seguir um caminho', () => {
  it('todos os caminhos gastam cada ponto, juram o certo e chegam à ascensão', () => {
    for (const id of HERO_IDS) for (const { id: path, rise } of HEROES[id].paths) {
      const g = game({ gold: 1e300, levels: { [id]: 1 }, party: [id] });
      expect(followPath(g, id, path)).toBe(true);
      for (let l = 1; l < 140; l++) { levelUp(g, id, 1); expect(freePoints(g.save, id)).toBeLessThanOrEqual(l + 1 < 26 ? 1 : 0); }
      expect(chosenPath(id, g.save.talents[id])?.id).toBe(path);
      for (const n of rise.nodes) expect(g.save.talents[id]![n.id]).toBeGreaterThan(0);
      expect(parseSave(JSON.stringify(g.save))?.plan[id]).toEqual(pathPlan(id, path));
    }
  });

  it('não troca um juramento feito, para quando pedem e cede a quem jura outro', () => {
    const g = game({ gold: 1e12, levels: { knight: 30 }, party: ['knight'] });
    followPath(g, 'knight', 'a');
    expect(followPath(g, 'knight', 'b')).toBe(false);
    followPath(g, 'knight', null);
    const spent = spentPoints(g.save.talents.knight);
    levelUp(g, 'knight', 4);
    expect(spentPoints(g.save.talents.knight)).toBe(spent);

    const h = game({ levels: { knight: 9 }, party: ['knight'] });
    followPath(h, 'knight', 'a');
    h.save.levels.knight = 30;
    expect(talentBlock(h.save, 'knight', 'b1')).toBeNull();
    learnTalent(h, 'knight', 'b1');
    expect(h.save.plan.knight).toBeUndefined();
  });

  it('atravessa o renascimento', () => {
    const g = game({ levels: { knight: 30 }, party: ['knight'], maxStage: 45, bestStage: 45, stage: 45 });
    followPath(g, 'knight', 'c');
    expect(rebirth(g)).toBeGreaterThan(0);
    expect(g.save.plan.knight).toEqual(pathPlan('knight', 'c'));
  });
});

describe('primeiros passos', () => {
  it('um jogo novo começa enxuto e um jogo avançado mostra tudo', () => {
    expect(PARTS.filter((p) => isShown(newSave(), p))).toEqual([]);
    expect(PARTS.every((p) => isShown({ ...newSave(), bestStage: 21 }, p))).toBe(true);
    expect(PARTS.every((p) => isShown({ ...newSave(), rebirths: 1 }, p))).toBe(true);
  });

  it('as dicas seguem o momento e somem quando atendidas', () => {
    const s = newSave(), id = s.party[0];
    expect(tipFor(s, false, false)?.id).toBe('wait');
    expect(tipFor(s, false, true)?.id).toBe('level');
    s.levels[id] = 2;
    expect(tipFor(s, false, true)).toMatchObject({ id: 'talents', hero: id });
    s.talents[id] = { [HEROES[id].trunk[0].id]: 1 };
    expect(tipFor(s, true, true)?.id).toBe('gear');
    expect(tipFor(s, false, true)).toBeNull();
    s.fallen = true;
    expect(tipFor(s, false, true)?.id).toBe('fallen');
    expect(tipFor({ ...s, bestStage: 40 }, true, true)).toBeNull();
  });
});
