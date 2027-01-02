// Simulador de equilíbrio: até que fase cada caminho leva o grupo, com os mesmos companheiros para todos.
// npm run balance -- [nível ...]   Uma fase a mais vale uns 16% de força.
import { HEROES, HERO_IDS, ULTIMATE, type HeroId, type PathId } from '../src/data';
import { TICK, createGame, isBossStage, newSave, startTrial, tick, type Save, type Talents } from '../src/engine';
import { TRIALS, TRIAL_STAGE, noSeals } from '../src/trials';

export interface Build { id: HeroId; path: PathId; dogma: 0 | 1 }
const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Gasta os pontos como um jogador faria: abre tudo, depois completa os passivos do caminho, do tronco e o Eco. */
export function spend({ id, path, dogma }: Build, points: number, level: number): Talents {
  const { trunk, paths } = HEROES[id], p = paths.find((x) => x.id === path)!, talents: Talents = {};
  const forks = p.nodes.filter((n) => n.fork), echo = p.nodes.at(-1)!;
  const open = [...trunk, ...p.nodes.filter((n) => !n.fork && n !== echo), forks[dogma], ...(level >= 45 ? p.rise.nodes : [])];
  for (const n of open) if (points > 0) { talents[n.id] = 1; points--; }
  const fill = [...p.nodes, ...(level >= 45 ? p.rise.nodes : []), ...trunk].filter((n) => n.ranks === 5);
  for (let r = 2; r <= 5; r++) for (const n of fill) if (points > 0 && talents[n.id]) { talents[n.id]++; points--; }
  if (points > 0) talents[echo.id] = points;
  return talents;
}

/** Almas gastas que põem o nível na fase em que ele costuma jogar. */
const LEGACY: Record<number, number> = { 20: 0, 40: 0, 60: 4, 90: 15 };

function fight(builds: Build[], level: number, stage: number, seed: number): { won: boolean; seconds: number } {
  const rank = LEGACY[level] ?? 0, save: Save = { ...newSave(), stage, maxStage: stage, pushing: false, party: builds.map((b) => b.id), legacy: { blade: rank, flesh: rank } };
  save.levels = Object.fromEntries(HERO_IDS.map((id) => [id, level]));
  save.talents = Object.fromEntries(builds.map((b) => [b.id, spend(b, Math.floor(level / 2), level)]));
  const game = createGame(save, seeded(seed));
  // No meio da jornada as recargas chegam em qualquer ponto.
  for (const u of game.battle.heroes) for (const s of u.skills) if (!(isBossStage(stage) && s.skill.cooldown >= ULTIMATE)) s.ready = game.rng() * s.skill.cooldown * (1 - Math.min(0.5, u.mods.cdr));
  let seconds = 0;
  while (game.battle.phase === 'march' || game.battle.phase === 'fight') { tick(game); game.events.length = 0; seconds += TICK; }
  return { won: game.battle.phase === 'victory', seconds };
}

/** Fase alcançada: soma das chances de vitória, sem depender de um corte. */
export function reach(builds: Build[], level: number, seed: number, guess: number, fights = 4): number {
  const odds = (s: number) => { let n = 0; for (let i = 0; i < fights; i++) if (fight(builds, level, s, seed * 7919 + s * 131 + i).won) n++; return n / fights; };
  let low = Math.max(1, Math.round(guess)), sum = 0;
  for (let sure = 0; low > 1 && sure < 4; low--) { const o = odds(low); sum += o; sure = o === 1 ? sure + 1 : 0; }
  let total = low + sum;
  for (let s = Math.max(1, Math.round(guess)) + 1, lost = 0; lost < 4; s++) { const o = odds(s); total += o; lost = o ? 0 : lost + 1; }
  return total;
}

export const BUILDS: Build[] = HERO_IDS.flatMap((id) => (['a', 'b', 'c'] as const).flatMap((path) => ([0, 1] as const).map((dogma) => ({ id, path, dogma }))));

/** Companheiros sorteados, sempre os mesmos para todos os caminhos de um herói. */
function company(id: HeroId, n: number): Build[] {
  const rng = seeded(n * 997 + 13), pool = HERO_IDS.filter((h) => h !== id);
  while (pool.length > 3) pool.splice(Math.floor(rng() * pool.length), 1);
  return pool.map((h) => ({ id: h, path: (['a', 'b', 'c'] as const)[Math.floor(rng() * 3)], dogma: rng() < 0.5 ? 0 : 1 }));
}

export function measure(level: number, rounds: number, only?: (b: Build) => boolean) {
  const guess = level * 0.62 + (LEGACY[level] ?? 0) * 0.6;
  return BUILDS.filter((b) => !only || only(b)).map((b) => {
    let sum = 0, pace = 0;
    for (let n = 0; n < rounds; n++) {
      const party = [b, ...company(b.id, n)], safe = Math.round(guess) - 6;
      sum += reach(party, level, n + 1, guess);
      // Ritmo de coleta: segundos por vitória numa volta de fases tranquilas.
      for (let s = 0; s < 6; s++) pace += fight(party, level, safe - s, n * 31 + s).seconds / 6;
    }
    return { ...b, reach: sum / rounds, pace: pace / rounds };
  });
}

/** Quantas fases cada talento do caminho acrescenta: mede o grupo com e sem ele. */
export function worth(b: Build, level: number, rounds: number) {
  const run = () => measure(level, rounds, (x) => x.id === b.id && x.path === b.path && x.dogma === b.dogma)[0].reach;
  const p = HEROES[b.id].paths.find((x) => x.id === b.path)!, full = run();
  return [...p.nodes, ...p.rise.nodes].filter((n) => !n.fork || n === p.nodes.filter((x) => x.fork)[b.dogma]).filter((n) => n.ranks < 9).map((n) => {
    const kept = { mods: n.mods, skill: n.skill, trigger: n.trigger };
    Object.assign(n, { mods: undefined, skill: undefined, trigger: undefined });
    const without = run();
    Object.assign(n, kept);
    return `${n.name} ${(full - without).toFixed(2)}`;
  });
}

/** Grau que um grupo típico alcança em cada provação: devem ficar próximos. */
export function trialRanks(level: number, rank: number, rounds: number): number[] {
  return TRIALS.map((_, id) => {
    let won = 0;
    for (let n = 0; n < rounds; n++) for (let grade = 0; grade < 14; grade++) {
      const builds = [...company(HERO_IDS[n % 6], n), { id: HERO_IDS[n % 6], path: (['a', 'b', 'c'] as const)[n % 3], dogma: (n % 2) as 0 | 1 }];
      const save: Save = { ...newSave(), stage: TRIAL_STAGE, maxStage: TRIAL_STAGE, bestStage: TRIAL_STAGE, party: builds.map((b) => b.id), legacy: { blade: rank, flesh: rank }, seals: noSeals().map(() => grade) };
      save.levels = Object.fromEntries(HERO_IDS.map((h) => [h, level]));
      save.talents = Object.fromEntries(builds.map((b) => [b.id, spend(b, Math.floor(level / 2), level)]));
      const game = createGame(save, seeded(n * 131 + grade));
      startTrial(game, id);
      // O mesmo poder em todos os graus: os selos do cenário não contam.
      save.seals = noSeals();
      while (game.battle.phase === 'march' || game.battle.phase === 'fight') tick(game);
      if (game.battle.phase === 'victory') won++;
    }
    return won / rounds;
  });
}

if (process.argv[2] === 'provacoes') {
  const [level, rank, rounds] = process.argv.slice(3).map(Number);
  trialRanks(level || 150, rank || 20, rounds || 30).forEach((r, i) => console.log(TRIALS[i].name.padEnd(20), r.toFixed(2)));
} else if (process.argv[2] === 'talento') {
  const [id, path, dogma] = process.argv[3].split('.');
  console.log(process.argv[3], worth({ id: id as HeroId, path: path as PathId, dogma: Number(dogma) as 0 | 1 }, 60, 30).join(' · '));
} else if (process.argv[1]?.includes('balance')) {
  const level = Number(process.argv[2] ?? 60), rounds = Number(process.argv[3] ?? 16);
  const rows = measure(level, rounds), mean = rows.reduce((a, r) => a + r.reach, 0) / rows.length, pace = rows.reduce((a, r) => a + r.pace, 0) / rows.length;
  console.log(`nível ${level}: fase média ${mean.toFixed(1)}`);
  const sign = (x: number, d = 1) => (x >= 0 ? '+' : '') + x.toFixed(d);
  for (const id of HERO_IDS) {
    const own = rows.filter((r) => r.id === id);
    console.log(id.padEnd(12), sign(own.reduce((a, r) => a + r.reach, 0) / 6 - mean), ' ', ['a', 'b', 'c'].map((p) => `${p} ${own.filter((r) => r.path === p).map((r) => `${sign(r.reach - mean)} (${sign((pace / r.pace - 1) * 100, 0)}%)`).join(' / ')}`.padEnd(30)).join(''));
  }
}
