// Combate: o mesmo para a estrada e para a cerca. Não conhece tela nem relógio.
import { FOES, WEAPONS, towerDps, type FoeDef, type FoeId, type WeaponDef, type WeaponId } from './data';
import { foeScale, type Rng } from './gen';

export const FENCE_X = 330;
export const LANES = 4;
/** Até onde o grupo enxerga na estrada, e a velocidade da corrida. */
export const VIEW = 345, RUN = 125;

export interface Unit {
  id: number; side: 0 | 1; who: number; foe: FoeId | null; weapon: WeaponId | null; seed: number;
  x: number; home: number; lane: number; hp: number; max: number; dmg: number; cd: number; wait: number; range: number; speed: number; armor: number;
  act: 'idle' | 'walk' | 'hit' | 'dead'; since: number; cry: number;
}
export interface Battle { km: number; units: Unit[]; queue: { foe: FoeId; at: number }[]; t: number; camp: boolean; next: number; mark?: number; run?: boolean }
export type Ev =
  | { t: 'hit'; from: number; to: number; dmg: number; crit: boolean; shot: WeaponId | 'inimigo' | null; camp: boolean }
  | { t: 'die'; unit: Unit; camp: boolean } | { t: 'boom'; x: number; fire: boolean; camp: boolean } | { t: 'cry'; id: number; camp: boolean } | { t: 'med'; id: number; camp: boolean }
  | { t: 'fence'; dmg: number } | { t: 'tower'; to: number } | { t: 'got'; res: string; n: number } | { t: 'level'; who: number }
  | { t: 'log'; text: string; tone: Tone } | { t: 'scene'; what: 'raid' | 'won' | 'lost' | 'boss' | 'km' | 'home' | 'wipe' | 'radio' | 'gate' };
export type Tone = 'bom' | 'ruim' | 'neutro' | 'radio';

export interface Ctx {
  rng: Rng; out: Ev[]; aim: number;
  ammo: () => boolean; med: (u: Unit) => number;
  fence: { hp: number; tower: number } | null;
}

export function addFoe(b: Battle, foe: FoeId, x: number, rng: Rng): Unit {
  const d: FoeDef = FOES[foe], k = foeScale(b.km);
  const u: Unit = {
    id: b.next++, side: 1, who: -1, foe, weapon: null, seed: Math.floor(rng() * 6), x, home: x, lane: Math.floor(rng() * LANES),
    hp: d.hp * k.hp, max: d.hp * k.hp, dmg: d.dmg * k.dmg, cd: d.cd, wait: rng() * 0.5, range: b.camp ? Math.min(d.range, 80) : d.range, speed: d.speed * (0.85 + rng() * 0.3), armor: d.armor ?? 0,
    act: 'walk', since: b.t, cry: 4,
  };
  b.units.push(u);
  return u;
}

const set = (b: Battle, u: Unit, act: Unit['act']) => { if (u.act !== act) { u.act = act; u.since = b.t; } };
const alive = (u: Unit) => u.hp > 0;

function hurt(b: Battle, c: Ctx, from: Unit | null, to: Unit, dmg: number, shot: WeaponId | 'inimigo' | null, crit = false) {
  if (!alive(to)) return;
  if (shot && shot !== 'inimigo') dmg *= 1 - to.armor;
  to.hp -= dmg;
  c.out.push({ t: 'hit', from: from?.id ?? -1, to: to.id, dmg, crit, shot, camp: b.camp });
  if (to.hp > 0) return;
  to.hp = 0;
  set(b, to, 'dead');
  c.out.push({ t: 'die', unit: to, camp: b.camp });
  if (to.foe === 'inchado') {
    c.out.push({ t: 'boom', x: to.x, fire: false, camp: b.camp });
    for (const u of b.units) if (alive(u) && Math.abs(u.x - to.x) < 38) hurt(b, c, null, u, to.dmg * (u.side ? 2.5 : 1), null);
  }
}

/** Coquetel molotov no grupo mais cheio de inimigos. */
export function burn(b: Battle, c: Ctx): boolean {
  const foes = b.units.filter((u) => u.side === 1 && alive(u) && u.x < 420);
  if (!foes.length) return false;
  const near = (x: number) => foes.filter((u) => Math.abs(u.x - x) < 48);
  const at = foes.reduce((best, u) => (near(u.x).length > near(best.x).length ? u : best)).x;
  c.out.push({ t: 'boom', x: at, fire: true, camp: b.camp });
  for (const u of near(at)) hurt(b, c, null, u, 55 * foeScale(b.km).hp, null);
  return true;
}

export function step(b: Battle, dt: number, c: Ctx) {
  b.t += dt;
  while (b.queue.length && b.queue[0].at <= b.t) addFoe(b, b.queue.shift()!.foe, (b.camp ? 575 : 590) + c.rng() * 40, c.rng);
  const fence = c.fence, mark = b.mark === undefined ? undefined : b.units.find((u) => u.id === b.mark && alive(u));
  if (!mark) b.mark = undefined;
  for (const u of b.units) {
    if (!alive(u)) continue;
    u.wait -= dt;
    let goal: Unit | null = null, gap = Infinity;
    for (const o of b.units) {
      if (o.side === u.side || !alive(o)) continue;
      const d = Math.abs(o.x - u.x);
      if (d < gap) { gap = d; goal = o; }
    }
    if (u.side === 0) {
      // Alvo marcado pelo jogador tem preferência quando está ao alcance.
      if (mark && Math.abs(mark.x - u.x) <= u.range + (b.camp && u.range < 40 ? 26 : 0)) { goal = mark; gap = Math.abs(mark.x - u.x); }
      const w: WeaponDef | null = u.weapon ? WEAPONS[u.weapon] : null;
      const heal = u.hp < u.max * 0.35 ? c.med(u) : 0;
      if (heal) { u.hp = Math.min(u.max, u.hp + heal * u.max); c.out.push({ t: 'med', id: u.id, camp: b.camp }); }
      const inView = goal && goal.x < (b.camp ? 470 : VIEW);
      if (goal && inView && gap <= u.range + (b.camp && u.range < 40 ? 26 : 0)) {
        if (u.wait <= 0) {
          u.wait = u.cd;
          const dry = !!w?.ammo && !c.ammo();
          const shot = w && w.range > 40 && !dry ? u.weapon : null, crit = c.rng() < 0.08;
          // Sem munição, a arma vira porrete.
          const dmg = u.dmg * (0.85 + c.rng() * 0.3) * (crit ? 2 : 1) * (dry ? (gap < 30 ? 0.45 : 0) : shot && w?.ammo ? c.aim : 1);
          set(b, u, 'idle'); set(b, u, 'hit');
          if (dmg > 0) hurt(b, c, u, goal, dmg, shot, crit);
          if (shot && w?.hits) b.units.filter((o) => o !== goal && o.side === 1 && alive(o) && Math.abs(o.x - goal!.x) < 30).slice(0, w.hits - 1).forEach((o) => hurt(b, c, u, o, dmg * 0.6, shot));
        } else if (u.act === 'walk') set(b, u, 'idle');
      } else {
        // Corpo a corpo avança um pouco; o resto guarda posição.
        const limit = b.camp ? (fence!.hp > 0 ? FENCE_X - 16 : FENCE_X + 20) : goal && goal.range > 40 ? 380 : u.home + 110;
        // Quem atira só se adianta contra quem também para longe; o resto vem até ele.
        const chase = goal && inView && (u.range < 40 || goal.range > 40);
        const to = chase ? Math.min(limit, goal!.x - u.range + 2) : u.home;
        const d = to - u.x;
        if (Math.abs(d) > 2) { u.x += Math.sign(d) * Math.min(Math.abs(d), 120 * dt); set(b, u, 'walk'); } else if (u.act === 'walk') set(b, u, 'idle');
      }
    } else {
      if (u.foe === 'gritador' || u.foe === 'noiva') {
        u.cry -= dt;
        if (u.cry <= 0 && u.x < 380 && b.units.length < 26) { u.cry = u.foe === 'noiva' ? 7 : 8; addFoe(b, 'andarilho', u.x + 50 + c.rng() * 40, c.rng); c.out.push({ t: 'cry', id: u.id, camp: b.camp }); }
      }
      const wall = fence && fence.hp > 0;
      const atWall = wall && u.x <= FENCE_X + 12 + (u.id % 4) * 5;
      if (goal && gap <= u.range && (!wall || u.range > 40)) {
        if (u.wait <= 0) { u.wait = u.cd; set(b, u, 'idle'); set(b, u, 'hit'); hurt(b, c, u, goal, u.dmg * (0.85 + c.rng() * 0.3), u.range > 40 ? 'inimigo' : null); } else if (u.act === 'walk') set(b, u, 'idle');
      } else if (atWall) {
        if (u.wait <= 0) { u.wait = u.cd; set(b, u, 'idle'); set(b, u, 'hit'); fence!.hp = Math.max(0, fence!.hp - u.dmg); c.out.push({ t: 'fence', dmg: u.dmg }); } else if (u.act === 'walk') set(b, u, 'idle');
      } else { u.x -= u.speed * dt * (goal && goal.x > u.x + 5 ? -1 : 1); set(b, u, 'walk'); }
    }
  }
  if (fence && fence.tower) {
    // A torre dispara uma vez por segundo no mais próximo.
    if (Math.floor(b.t) !== Math.floor(b.t - dt)) {
      const near = b.units.filter((u) => u.side === 1 && alive(u) && u.x < 470).sort((p, q) => p.x - q.x)[0];
      if (near) { c.out.push({ t: 'tower', to: near.id }); hurt(b, c, null, near, towerDps(fence.tower), null); }
    }
  }
  b.units = b.units.filter((u) => alive(u) || b.t - u.since < 6 || u.side === 0);
}
/** Na estrada o grupo corre até a horda em vez de esperar por ela. Devolve quanto avançou. */
export function advance(b: Battle, dt: number): number {
  let near = Infinity;
  for (const u of b.units) if (u.side === 1 && alive(u)) near = Math.min(near, u.x);
  b.run = near > VIEW - 15 && foesLeft(b) > 0;
  if (!b.run) return 0;
  for (const u of b.units) if (u.side === 1) { u.x -= RUN * dt; u.home -= RUN * dt; }
  return RUN * dt;
}
export const foesLeft = (b: Battle) => b.queue.length + b.units.filter((u) => u.side === 1 && alive(u)).length;
export const alliesLeft = (b: Battle) => b.units.filter((u) => u.side === 0 && alive(u)).length;
