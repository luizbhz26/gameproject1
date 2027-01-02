import { BUILD_IDS, JOBS, RES, TASKS, TRAITS, WEAPONS } from './data';
import { newGame, type State } from './engine';

const KEY = 'cerca-viva.save';
type Box = { at: number; state: State };
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Lê um save. Retorna null se estiver corrompido; campos que faltam recebem o valor de um jogo novo. */
export function parse(raw: string): Box | null {
  try {
    const box = JSON.parse(raw) as Box, d = box?.state;
    if (!num(box?.at) || d?.version !== 1 || !num(d.seed) || !num(d.rng) || !Array.isArray(d.people) || !d.people.length) return null;
    const base = newGame(d.seed), s: State = { ...base, ...d, res: { ...base.res, ...d.res }, builds: { ...base.builds, ...d.builds }, pack: { ...base.pack, ...d.pack }, orders: { ...base.orders, ...d.orders }, raid: { ...base.raid, ...d.raid } };
    for (const r of RES) if (!num(s.res[r]) || s.res[r] < 0) return null;
    for (const b of BUILD_IDS) if (!Number.isInteger(s.builds[b]) || s.builds[b] < 0) return null;
    if (![s.time, s.next, s.fence, s.maxKm, s.start, s.raid.in, s.raid.won].every(num)) return null;
    for (const list of [s.gate, s.camps, s.stash, s.log]) if (!Array.isArray(list)) return null;
    for (const p of [...s.people, ...s.gate.map((g) => g.person)]) if (!(p.job in JOBS) || !(p.trait in TRAITS) || !(p.task in TASKS) || !num(p.level) || !num(p.hp) || (p.weapon && !(p.weapon.type in WEAPONS))) return null;
    if (s.trip && !s.trip.members.every((id) => s.people.some((p) => p.id === id))) s.trip = null;
    return { at: box.at, state: s };
  } catch { return null; }
}
export const pack = (state: State, at: number) => JSON.stringify({ at, state } satisfies Box);
export function load(): Box | null { try { const raw = localStorage.getItem(KEY); return raw ? parse(raw) : null; } catch { return null; } }
export function store(s: State) { try { localStorage.setItem(KEY, pack(s, Date.now())); } catch { /* sem armazenamento, o código de progresso ainda funciona */ } }
export const encode = (s: State) => btoa(String.fromCharCode(...new TextEncoder().encode(pack(s, Date.now()))).replace(/[^\x00-\xff]/g, ''));
export function decode(code: string): Box | null { try { return parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/\s+/g, '')), (c) => c.charCodeAt(0)))); } catch { return null; } }
