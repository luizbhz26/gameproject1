// Relatório de derrota: quem caiu, por quê e o que dá para fazer agora.
import { hasBetter } from './arsenal';
import { HEROES, MAX_PARTY, STATUS, type HeroId } from './data';
import { canRebirth, createGame, freePoints, levelCost, maxAffordable, startTrial, tick, type Fall, type Game, type Save } from './engine';
import { compact } from './format';
import { SLOTS } from './gear';
import { TRIALS } from './trials';

const names = (ids: HeroId[]) => { const n = ids.map((id) => HEROES[id].name); return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0]; };
const seconds = (n: number) => `${n.toFixed(1).replace('.', ',')} s`;
const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Quantos níveis a mais em cada herói viram o resultado, ou null se passa de 32. Não estima: luta de novo, numa cópia do jogo. */
export function levelsShort(save: Save, fall: Fall): number | null {
  const wins = (plus: number) => {
    let won = 0;
    for (let i = 0; i < 5; i++) {
      const copy = structuredClone(save);
      for (const id of copy.party) copy.levels[id]! += plus;
      const game = createGame({ ...copy, stage: fall.stage, pushing: false });
      if (fall.trial) startTrial(game, fall.trial.id);
      const { battle } = game;
      while (battle.phase === 'march' || battle.phase === 'fight') tick(game);
      if (battle.phase === 'victory') won++;
    }
    return won >= 4;
  };
  if (!wins(32)) return null;
  let low = 0, high = 32;
  while (high - low > 1) { const mid = (low + high) >> 1; if (wins(mid)) high = mid; else low = mid; }
  return high;
}

/** A causa principal, em uma frase. */
export function causeOf(fall: Fall): string {
  if (fall.timeout) return `O tempo acabou: em ${Math.round(fall.seconds)} segundos o grupo não deu conta da vida inimiga. Falta dano.`;
  const taken = fall.heroes.reduce((n, h) => n + h.taken, 0), life = fall.heroes.reduce((n, h) => n + h.maxHp, 0);
  const dots = fall.heroes.filter((h) => h.fell?.dot);
  if (fall.left < 0.15) return `Faltou pouco: restavam ${percent(Math.max(0.01, fall.left))} da vida inimiga.`;
  if (dots.length * 2 >= fall.heroes.length) return `${STATUS[dots[0].fell!.dot!].name} derrubou ${names(dots.map((h) => h.id))}. Purificar ou curar mais ajuda.`;
  if (fall.seconds < 6) return `O grupo caiu em ${seconds(fall.seconds)}, antes de reagir. Falta vida ou proteção.`;
  const first = fall.heroes.filter((h) => h.fell).sort((a, b) => a.fell!.at - b.fell!.at)[0];
  if (fall.heroes.length > 1 && first && first.fell!.at < fall.seconds * 0.5) return `${HEROES[first.id].name} caiu cedo, aos ${seconds(first.fell!.at)}, e o resto lutou em desvantagem.`;
  if (taken > life * 1.6) return 'O grupo aguentou bastante, mas a luta durou demais. Falta dano.';
  return `O inimigo bateu mais forte do que o grupo suporta. Restavam ${percent(fall.left)} da vida dele.`;
}

/** Só o que o jogador pode mesmo fazer agora, do mais imediato ao mais demorado. */
export function tipsFor(game: Game, fall: Fall): string[] {
  const { save } = game, tips: string[] = [], { party } = save;
  const points = party.filter((id) => freePoints(save, id) > 0), better = party.filter((id) => SLOTS.some((s) => hasBetter(game, id, s)));
  const waiting = (Object.keys(save.levels) as HeroId[]).filter((id) => !party.includes(id));
  if (party.length < MAX_PARTY && waiting.length) tips.push(`Há vaga no grupo: convoque ${names(waiting)}.`);
  if (points.length) tips.push(`Gaste os pontos de talento de ${names(points)}.`);
  if (better.length) tips.push(`Equipe os itens melhores que esperam na mochila, para ${names(better)}.`);
  const short = levelsShort(save, fall), cheapest = Math.min(...party.map((id) => save.levels[id]!));
  const now = maxAffordable(cheapest, save.gold);
  if (short) tips.push(`Cerca de ${short} ${short === 1 ? 'nível' : 'níveis'} a mais em cada herói ${short === 1 ? 'cobre' : 'cobrem'} o que faltou.${now ? ' Já há cinzas para começar.' : ` O próximo nível custa ${compact(levelCost(cheapest, 1))} cinzas.`}`);
  else tips.push('Falta muita força: junte cinzas numa fase anterior antes de voltar.');
  const mended = fall.heroes.reduce((n, h) => n + h.mended, 0), taken = fall.heroes.reduce((n, h) => n + h.taken, 0);
  if (!fall.timeout && mended < taken * 0.1 && waiting.includes('priestess')) tips.push(`Quase nenhuma cura na luta: experimente ${HEROES.priestess.name} no grupo.`);
  if (canRebirth(save) && !short) tips.push('O Renascimento já está aberto: as almas dão força permanente.');
  return tips;
}

export function fallReport(game: Game, fall: Fall): { title: string; html: string } {
  const total = Math.max(1, fall.heroes.reduce((n, h) => n + h.dealt, 0));
  return {
    title: fall.trial ? `${TRIALS[fall.trial.id].name}, grau ${fall.trial.rank}` : `A queda na fase ${fall.stage}`,
    html: `${causeOf(fall)}<span class="lore">Contra ${fall.foes}, em ${seconds(fall.seconds)}.</span>
      <table class="fall"><thead><tr><th>Herói</th><th>Dano</th><th>Sofreu</th><th>Curou e protegeu</th></tr></thead><tbody>${fall.heroes.map((h) => `<tr><th>${HEROES[h.id].name}<small>${
        h.fell ? `caiu aos ${seconds(h.fell.at)}${h.fell.dot ? `, por ${STATUS[h.fell.dot].name.toLowerCase()}` : h.fell.by ? `, por ${h.fell.by}` : ''}` : 'ficou de pé'}</small></th>
        <td>${compact(h.dealt)}<small>${percent(h.dealt / total)}</small></td><td>${compact(h.taken)}</td><td>${compact(h.mended)}</td></tr>`).join('')}</tbody></table>
      <b>O que fazer agora</b><ul>${tipsFor(game, fall).map((t) => `<li>${t}</li>`).join('')}</ul>`,
  };
}
