// Um jogador ativo ao longo de algumas horas: mostra o ritmo do jogo.
import { BUILD_IDS, RES, buildCost, beds } from '../src/data';
import { GOALS, answer, armAll, build, can, claim, depart, newGame, partyOf, rates, repair, setTask, tick, trade, upgrade, type State } from '../src/engine';
import { fenceMax } from '../src/data';

export function play(s: State) {
  while (GOALS[s.goal] && claim(s));
  for (const g of [...s.gate]) if (answer(s, g.person.id, g.secret === 'nada') && s.people.length >= beds(s.builds.dormitorio)) answer(s, g.person.id, false);
  const home = s.people.filter((p) => !s.trip?.members.includes(p.id));
  for (const p of home) if (p.task !== 'busca' && partyOf(s).length < Math.min(4, s.people.length - (s.people.length > 5 ? 2 : 1))) { setTask(s, p.id, 'busca'); break; }
  const rest = home.filter((p) => p.task !== 'busca');
  rest.forEach((p, i) => setTask(s, p.id, (rates(s).comida < 1 && i < rest.length / 2) || i === 0 ? 'horta' : i % 3 === 1 ? 'guarda' : i % 3 === 2 ? 'sucata' : s.builds.oficina ? 'oficina' : 'sucata'));
  if (s.fence < fenceMax(s.builds.cerca) * 0.6) repair(s);
  armAll(s);
  for (const p of partyOf(s)) upgrade(s, p.id);
  const cheap = BUILD_IDS.filter((b) => can(s, buildCost(b, s.builds[b]))).sort((a, b) => s.builds[a] - s.builds[b] || (a === 'cerca' ? -1 : 1));
  if (cheap[0]) build(s, cheap[0]);
  for (const c of s.camps) trade(s, c.id);
  s.pack = { comida: 20, municao: 90, remedio: 5, molotov: 2 };
  s.orders.fire = true;
  if (s.start <= s.maxKm && s.time % 600 < 20) s.start = s.maxKm + 1;
  if (!s.trip && partyOf(s).every((p) => p.hp > 0.85 && !p.hurt) && s.raid.in > 50) depart(s);
}
const HOURS = Number(globalThis.process?.env.HOURS ?? 0);
if (HOURS) for (const seed of [1, 2, 3]) {
  const s = newGame(seed);
  let lost = 0;
  const t0 = Date.now();
  for (let i = 1; i <= HOURS * 14400; i++) {
    const out: Parameters<typeof tick>[2] = [];
    tick(s, 0.25, out);
    lost += out.filter((e) => e.t === 'scene' && e.what === 'lost').length;
    if (i % 60 === 0) play(s);
    if ([1200, 2400, 7200, 14400, 28800, 57600, 115200].includes(i)) console.log(`semente ${seed} ${(i / 240).toFixed(0).padStart(4)}min km ${s.maxKm} gente ${s.people.length} nv ${Math.max(...s.people.map((p) => p.level))} quedas ${s.fallen} invasões ${s.raid.won}+ ${lost}- obras ${BUILD_IDS.map((b) => s.builds[b]).join('/')} ${RES.map((r) => Math.floor(s.res[r])).join(' ')} meta ${s.goal}`);
  }
  console.log(`  ${Date.now() - t0} ms`);
}
if (globalThis.process?.env.LOOK) {
  const s = newGame(+globalThis.process.env.LOOK!);
  for (let i = 1; i <= 57600; i++) {
    const out: Parameters<typeof tick>[2] = []; const was = s.trip && JSON.stringify({ km: s.trip.stage.km, pl: s.trip.stage.place, sky: s.trip.stage.sky, no: s.trip.node + '/' + s.trip.stage.nodes.length, pack: s.trip.pack, foes: s.trip.stage.nodes[s.trip.node], team: s.trip.members.map((id) => { const p = s.people.find((q) => q.id === id)!; return `${p.level}${p.weapon?.type}${p.weapon?.tier}`; }) });
    tick(s, 0.25, out);
    if (i > 50000 && out.some((e) => e.t === 'scene' && (e.what === 'wipe'))) console.log(was);
    if (i % 60 === 0) play(s);
  }
}
