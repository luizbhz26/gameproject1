import { describe, expect, it } from 'vitest';
import { createGame, levelParty, newSave, partyQuote, swapParty } from '../src/engine';
import { wait } from '../src/format';
import { makeIncome } from '../src/income';

const rich = (gold: number) => createGame({ ...newSave(), gold, levels: { knight: 9, priestess: 4, pyromancer: 6, huntress: 4, necromancer: 3 }, party: ['knight', 'priestess', 'pyromancer', 'huntress'] }, () => 0.5);

describe('atalhos do grupo', () => {
  it('o preço mostrado é o que a compra cobra, com e sem limite', () => {
    for (const [gold, max] of [[5000, undefined], [5000, 4], [3, undefined], [800, 40]] as const) {
      const game = rich(gold), { count, cost } = partyQuote(game.save, max);
      expect(game.save.gold).toBe(gold);
      expect(levelParty(game, max)).toBe(count);
      expect(gold - game.save.gold).toBe(cost);
    }
  });

  it('trocar põe o da reserva no lugar certo e recusa trocas sem sentido', () => {
    const game = rich(0);
    expect(swapParty(game, 'priestess', 'necromancer')).toBe(true);
    expect(game.save.party).toEqual(['knight', 'necromancer', 'pyromancer', 'huntress']);
    expect(game.battle.heroes).toHaveLength(4);
    expect(swapParty(game, 'priestess', 'necromancer')).toBe(false);
    expect(swapParty(game, 'knight', 'huntress')).toBe(false);
    expect(swapParty(game, 'knight', 'executioner')).toBe(false);
  });
});

describe('renda', () => {
  it('mede o ganho, ignora compras e só fala depois de medir um pouco', () => {
    const income = makeIncome();
    let gold = 100;
    for (let t = 0; t <= 5; t++) income.push((gold += 10), t);
    expect(income.perSecond()).toBe(0);
    for (let t = 6; t <= 30; t++) { if (t === 20) gold -= 200; else gold += 10; income.push(gold, t); }
    expect(income.perSecond()).toBeCloseTo(29 / 30 * 10, 5);
  });

  it('esquece tudo depois de uma ausência', () => {
    const income = makeIncome();
    for (let t = 0; t <= 20; t++) income.push(t * 10, t);
    income.push(1e6, 4000);
    expect(income.perSecond()).toBe(0);
  });

  it('a espera fica curta e some além de um dia', () => {
    expect([wait(0.2), wait(40), wait(61), wait(7200), wait(90_000)]).toEqual(['1 s', '40 s', '2 min', '2 h', '']);
  });
});
