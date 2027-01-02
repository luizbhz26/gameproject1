import { describe, expect, it } from 'vitest';
import { BUILD_IDS, PLACES, RES, WEAPONS, beds, buildCost, fenceMax } from '../src/data';
import type { Ev } from '../src/battle';
import { RUN } from '../src/battle';
import { markFoe, GOALS, answer, away, build, catchUp, depart, dismiss, equip, limit, newGame, recall, setTask, tick, trade, type State } from '../src/engine';
import { makeCamp, makeRoutes, makeStage, makeStranger, seeded } from '../src/gen';
import { pack, parse, encode, decode } from '../src/save';

const run = (s: State, sec: number, dt = 0.1) => { const out: Ev[] = []; for (let t = 0; t < sec; t += dt) tick(s, dt, out); return out; };
const sane = (s: State) => {
  for (const r of RES) { expect(Number.isFinite(s.res[r]) && s.res[r] >= 0).toBe(true); }
  for (const p of s.people) expect(p.hp >= 0 && p.hp <= 1.0001 && Number.isFinite(p.xp)).toBe(true);
  expect(s.fence >= 0 && s.fence <= fenceMax(s.builds.cerca) + 0.001).toBe(true);
};

describe('ritmo e luta', () => {
  it('a primeira luta começa em menos de um segundo e o chão anda junto com o grupo', () => {
    const s = newGame(5); expect(depart(s)).toBeFalsy();
    run(s, 0.8, 0.05); expect(s.trip!.phase).toBe('fight');
    const b = s.trip!.battle!, d = s.trip!.dist, u = b.units.find((x) => x.foe)!, x = u.x; expect(b.run).toBe(true);
    tick(s, 0.05, []);
    expect(s.trip!.dist - d).toBeCloseTo(RUN * 0.05); expect(u.x).toBeLessThan(x - RUN * 0.05 + 0.01);
  });
  it('o alvo marcado recebe os golpes de quem o alcança, e a marca sai quando ele cai', () => {
    const s = newGame(5); depart(s); run(s, 0.8, 0.05);
    const b = s.trip!.battle!; for (let i = 0; i < 400 && b.units.filter((u) => u.foe && u.hp > 0).length < 2; i++) tick(s, 0.05, []);
    const far = b.units.filter((u) => u.foe && u.hp > 0).sort((p, q) => q.x - p.x)[0], near = b.units.filter((u) => u.foe && u.hp > 0)[0];
    for (const u of [far, near]) { u.x = 240; u.hp = u.max = 500; } far.x = 244;
    const gun = b.units.find((u) => u.side === 0)!; gun.range = 300; gun.wait = 0;
    markFoe(s, false, far.id); const out: Ev[] = []; tick(s, 0.05, out);
    expect(out.some((e) => e.t === 'hit' && e.from === gun.id && e.to === far.id)).toBe(true);
    far.hp = 0; tick(s, 0.05, []); expect(b.mark).toBeUndefined();
  });
});

describe('estrada', () => {
  it('a mesma semente dá a mesma estrada, e sementes diferentes dão outras', () => {
    expect(makeStage(5, 7, 1)).toEqual(makeStage(5, 7, 1));
    expect(JSON.stringify(makeStage(5, 7, 1))).not.toBe(JSON.stringify(makeStage(6, 7, 1)));
  });
  it('todo trecho é jogável: horda no começo, achado no fim, lugares do quilômetro certo', () => {
    for (let seed = 0; seed < 150; seed++) for (let km = 1; km < 62; km += 3) for (const x of makeRoutes(seed, km)) {
      expect(x.nodes[0].kind).toBe('horda'); expect(x.nodes.at(-1)!.kind).toBe('achado');
      expect(x.nodes.length).toBeLessThanOrEqual(7);
      for (const n of x.nodes) if (n.kind === 'horda') expect(n.foes.length).toBeGreaterThan(0);
      if (!x.boss) expect(PLACES[x.place].from).toBeLessThanOrEqual(km);
    }
  });
  it('bloqueio a cada cinco quilômetros, sem desvio; nos outros, rotas de lugares diferentes', () => {
    for (let seed = 0; seed < 60; seed++) { expect(makeRoutes(seed, 10)).toHaveLength(1); expect(makeRoutes(seed, 10)[0].boss).toBe(true); const r = makeRoutes(seed, 7); expect(r.length).toBeGreaterThan(1); expect(new Set(r.map((x) => x.place)).size).toBe(r.length); }
  });
  it('o grupo sai, volta com o que achou e devolve o que não usou', () => {
    const s = newGame(3); s.raid.in = 9999;
    const before = s.res.municao;
    depart(s); expect(s.res.municao).toBeLessThan(before);
    run(s, 60); recall(s); const bag = { ...s.trip!.bag }, left = s.trip!.pack.municao, had = s.res.municao;
    run(s, 15);
    expect(s.trip).toBeNull(); expect(s.res.municao).toBeCloseTo(Math.min(limit(s), had + left + bag.municao), 0);
  });
  it('quem está na estrada não troca de tarefa, de arma, nem é mandado embora', () => {
    const s = newGame(3); depart(s); const p = s.people[0];
    expect(away(s, p)).toBe(true); expect(setTask(s, p.id, 'horta')).toBeTruthy(); expect(dismiss(s, p.id)).toBeTruthy();
    const w = p.weapon; equip(s, p.id, null); expect(p.weapon).toBe(w);
  });
  it('toda arma alcança um atirador que não avança', () => {
    for (const type of Object.keys(WEAPONS) as (keyof typeof WEAPONS)[]) {
      const s = newGame(1); s.raid.in = 9999; s.pack.municao = 50; for (const p of s.people) { p.weapon = { id: 900 + p.id, type, tier: 9 }; p.level = 12; }
      depart(s); s.trip!.stage.nodes[0] = { kind: 'horda', foes: ['atirador'] };
      run(s, 40); expect(s.kills, type).toBeGreaterThan(0);
    }
  });
});

describe('acampamento', () => {
  it('obra cobra o preço e para no máximo', () => {
    const s = newGame(1); s.res = { ...s.res, sucata: 1e9, pecas: 1e9 };
    for (const b of BUILD_IDS) { const c = buildCost(b, 0).sucata!, had = s.res.sucata; expect(build(s, b)).toBe(true); expect(had - s.res.sucata).toBe(c); while (build(s, b)); }
    expect(Math.max(...BUILD_IDS.map((b) => s.builds[b]))).toBeLessThanOrEqual(20);
  });
  it('estranho só entra com cama livre e com a exigência cumprida', () => {
    const s = newGame(1), g = makeStranger(seeded(4), 500, 3, []);
    g.demand = { res: 'comida', n: 10 }; s.gate = [g]; s.res.comida = 5;
    expect(answer(s, 500, true)).toBeTruthy(); s.res.comida = 12; expect(answer(s, 500, true)).toBeNull(); expect(s.res.comida).toBe(2);
    expect(s.people).toHaveLength(beds(0)); s.gate = [makeStranger(seeded(9), 600, 3, [])]; s.gate[0].demand = null;
    expect(answer(s, 600, true)).toContain('cama');
  });
  it('mordida vira problema sem enfermaria e é tratada com ela', () => {
    for (const ok of [false, true]) {
      const s = newGame(1); s.raid.in = 9999; const g = makeStranger(seeded(4), 500, 3, []); g.demand = null; g.secret = 'mordida'; s.gate = [g];
      if (ok) { s.builds.enfermaria = 1; s.res.remedio = 10; }
      answer(s, 500, true); run(s, 90); expect(s.people.some((p) => p.id === 500)).toBe(ok);
    }
  });
  it('invasão sempre termina e é anunciada com antecedência', () => {
    for (let seed = 0; seed < 12; seed++) { const s = newGame(seed); s.maxKm = seed * 4; s.raid.in = 1; const out = run(s, 400); expect(out.some((e) => e.t === 'scene' && (e.what === 'won' || e.what === 'lost'))).toBe(true); sane(s); }
  });
  it('troca cobra, entrega e não se repete', () => {
    const s = newGame(1), c = makeCamp(seeded(2), 700, 4, []); c.offer = { give: 'comida', giveN: 10, get: 'sucata', getN: 8 }; s.camps = [c];
    const had = s.res.sucata; expect(trade(s, 700)).toBe(true); expect(s.res.sucata).toBe(had + 8); expect(trade(s, 700)).toBe(false);
  });
  it('oito horas fora: nada quebra, e o grupo automático progride', () => {
    for (const seed of [1, 2, 3]) { const s = newGame(seed); s.orders.again = true; const r = catchUp(s, 8 * 3600); sane(s); expect(s.time).toBeCloseTo(8 * 3600, 0); expect(r.kills).toBeGreaterThan(50); }
  });
  it('as primeiras metas não dependem de sorte', () => { expect(GOALS[0].done(newGame(1))).toBe(false); const s = newGame(1); depart(s); expect(GOALS[0].done(s)).toBe(true); });
});

describe('save', () => {
  it('ida e volta no meio da viagem, e a simulação continua igual', () => {
    const s = newGame(8); depart(s); run(s, 25);
    const b = parse(pack(s, 1))!.state; expect(b).toEqual(s); run(s, 30); run(b, 30); expect(b).toEqual(s);
    expect(decode(encode(s))!.state.people).toEqual(s.people);
  });
  it('recusa texto estragado', () => { for (const bad of ['', '{}', 'null', '{"at":1,"state":{"version":1}}', pack({ ...newGame(1), res: { comida: -4 } } as never, 1)]) expect(parse(bad)).toBeNull(); });
});
