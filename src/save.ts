import { HERO_IDS, MAX_PARTY, type HeroId } from './data';
import { ORDER_IDS, allNodes, spentPoints, totalPoints, type Orders, type Save, type Talents } from './engine';
import { FEATS, FEAT_IDS, PIECES, TALLIES, emptyTally, type Feats } from './deeds';
import { LEGACY, LEGACY_IDS, type Legacy } from './legacy';
import { noSeals } from './trials';
import { BAG_SIZE, LEGENDARY, SLOTS, canWear, parseItem, type Item } from './gear';

const KEY = 'gameproject1.save';

/** O save como texto sem aspas nem espaços, fácil de copiar inteiro. */
export const encodeSave = (save: Save) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(save))));
export function decodeSave(code: string): Save | null {
  try { return parseSave(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/\s+/g, '')), (c) => c.charCodeAt(0)))); } catch { return null; }
}

const isCount = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min;

/** Lê um save em JSON. Retorna null se estiver corrompido ou for de versão desconhecida. */
export function parseSave(raw: string): Save | null {
  try {
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !isCount(data.gold, 0) || !isCount(data.stage, 1) || !isCount(data.maxStage, 1)) return null;

    const levels: Save['levels'] = {};
    for (const id of HERO_IDS) if (isCount(data.levels?.[id], 1)) levels[id] = Math.floor(data.levels[id]);
    const legacy: Legacy = {};
    for (const id of LEGACY_IDS) if (isCount(data.legacy?.[id], 1)) legacy[id] = Math.min(Math.floor(data.legacy[id]), LEGACY[id].max);
    const readTalents = (raw: unknown, id: HeroId): Talents => {
      const clean: Talents = {};
      for (const node of allNodes(id)) {
        const rank = (raw as Talents | undefined)?.[node.id];
        if (isCount(rank, 1)) clean[node.id] = Math.min(Math.floor(rank), node.ranks);
      }
      return clean;
    };
    const talents: Save['talents'] = {}, plan: Save['plan'] = {}, memories: Save['memories'] = {};
    for (const id of HERO_IDS) {
      if (levels[id] === undefined) continue;
      if (isCount(data.memories?.[id], 1)) memories[id] = Math.floor(data.memories[id]);
      const wish = readTalents(data.plan?.[id], id), clean = readTalents(data.talents?.[id], id);
      if (spentPoints(wish)) plan[id] = wish;
      // Se a árvore mudou e a conta não fecha mais, os pontos voltam para o jogador.
      const spent = spentPoints(clean);
      if (spent > 0 && spent <= totalPoints(levels[id]!, legacy)) talents[id] = clean;
    }
    const seen = new Set<number>();
    const readItem = (raw: unknown): Item | null => {
      const item = parseItem(raw);
      if (!item || seen.has(item.id)) return null;
      seen.add(item.id);
      return item;
    };
    const gear: Save['gear'] = {};
    for (const id of HERO_IDS) for (const slot of SLOTS) {
      const item = levels[id] === undefined ? null : readItem(data.gear?.[id]?.[slot]);
      if (item?.slot === slot && canWear(item, id)) (gear[id] ??= {})[slot] = item;
    }
    const bag = (Array.isArray(data.bag) ? data.bag : []).map(readItem).filter((i: Item | null): i is Item => i !== null).slice(0, BAG_SIZE);
    const autoSalvage = Number.isInteger(data.autoSalvage) && data.autoSalvage >= -1 && data.autoSalvage < LEGENDARY ? data.autoSalvage : -1;
    const wanted: unknown[] = Array.isArray(data.party) ? data.party : [];
    const party = HERO_IDS.filter((id: HeroId) => levels[id] !== undefined && wanted.includes(id)).slice(0, MAX_PARTY);
    if (party.length === 0) return null;

    const maxStage = Math.floor(data.maxStage), bestStage = Math.max(maxStage, isCount(data.bestStage, 1) ? Math.floor(data.bestStage) : 1);
    // Campos novos: num save antigo, começam do que dá para deduzir.
    const tally = emptyTally(), feats: Feats = {};
    for (const key of TALLIES) if (isCount(data.tally?.[key], 0)) tally[key] = Math.floor(data.tally[key]);
    if (!data.tally) Object.assign(tally, { bosses: Math.floor((bestStage - 1) / 10), kills: (bestStage - 1) * 3 });
    for (const id of FEAT_IDS) if (isCount(data.feats?.[id], 1)) feats[id] = Math.min(Math.floor(data.feats[id]), FEATS[id].marks.length);
    const found = [...new Set<string>(Array.isArray(data.found) ? data.found : [])].filter((key) => PIECES.has(key));
    const seals = noSeals().map((_, i) => (isCount(data.seals?.[i], 1) ? Math.floor(data.seals[i]) : 0));
    return {
      version: 1, gold: data.gold, maxStage, stage: Math.min(Math.floor(data.stage), maxStage),
      pushing: data.pushing !== false, fallen: data.fallen === true && data.pushing === false,
      orders: data.orders && typeof data.orders === 'object' ? Object.fromEntries(ORDER_IDS.map((id) => [id, data.orders[id] === true])) as unknown as Orders : null,
      levels, talents, gear, bag,
      shards: isCount(data.shards, 0) ? Math.floor(data.shards) : 0, autoSalvage,
      nextItem: Math.max(isCount(data.nextItem, 1) ? Math.floor(data.nextItem) : 1, ...[...seen].map((id) => id + 1)), party,
      bestStage, seals, tally, feats, found, memories, plan,
      souls: isCount(data.souls, 0) ? Math.floor(data.souls) : 0, legacy, rebirths: isCount(data.rebirths, 0) ? Math.floor(data.rebirths) : 0,
      lastSeen: isCount(data.lastSeen, 0) ? data.lastSeen : 0,
    };
  } catch {
    return null;
  }
}

// ---------- Armazenamento ----------
// Pode estar bloqueado (modo privado, iframe); o jogo continua sem salvar.

/** `broken`: havia um progresso guardado, mas não deu para ler. */
export function loadSave(): { save: Save | null; broken: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { save: null, broken: false };
    const save = parseSave(raw);
    if (!save) localStorage.setItem(`${KEY}.corrompido`, raw);
    return { save, broken: !save };
  } catch {
    return { save: null, broken: false };
  }
}

/** Só uma aba é dona do progresso: a última que o pediu. As outras param, sem gravar por cima. */
const ME = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const OWNER = `${KEY}.dono`;
export function claimSave() { try { localStorage.setItem(OWNER, ME); } catch { /* sem armazenamento */ } }
export function ownsSave(): boolean {
  try { return (localStorage.getItem(OWNER) ?? ME) === ME; } catch { return true; }
}

export function storeSave(save: Save, now: number): boolean {
  save.lastSeen = now;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

// ---------- Cópias de segurança ----------

export interface Copy { at: number; why: string; raw: string }
const COPIES = `${KEY}.copias`;
export const MAX_COPIES = 5;
/** Intervalo mínimo entre as cópias automáticas. */
const COPY_EVERY = 12 * 3600_000;
export const DAILY = 'automática';

export const reach = (c: Copy) => { const s = parseSave(c.raw); return s ? s.rebirths * 1e6 + s.bestStage : -1; };

/** Junta uma cópia à lista, da mais nova para a mais velha. A que foi mais longe nunca é descartada. */
export function addCopy(list: Copy[], copy: Copy): Copy[] {
  const all = [copy, ...list.filter((c) => c.raw !== copy.raw)];
  while (all.length > MAX_COPIES) {
    const best = all.reduce((a, b) => (reach(b) > reach(a) ? b : a));
    all.splice(all.findLastIndex((c) => c !== best), 1);
  }
  return all;
}

/** As cópias que ainda podem ser lidas. */
export function readCopies(): Copy[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(COPIES) ?? '[]');
    const good = (Array.isArray(list) ? list : []).filter((c): c is Copy => isCount(c?.at, 0) && typeof c.why === 'string' && typeof c.raw === 'string');
    // A versão anterior guardava uma única cópia, ao trocar de progresso.
    const old = localStorage.getItem(`${KEY}.anterior`);
    if (old && !good.some((c) => c.raw === old)) good.push({ at: parseSave(old)?.lastSeen ?? 0, why: 'antes de trocar o progresso', raw: old });
    return good.filter((c) => parseSave(c.raw));
  } catch {
    return [];
  }
}

/** Guarda uma cópia do progresso. A automática só entra se a última já tem algumas horas. */
export function keepCopy(save: Save, why: string, now: number) {
  const list = readCopies();
  if (why === DAILY && list.some((c) => c.why === DAILY && now - c.at < COPY_EVERY)) return;
  try { localStorage.setItem(COPIES, JSON.stringify(addCopy(list, { at: now, why, raw: JSON.stringify(save) }))); } catch { /* sem espaço: o progresso atual vale mais */ }
}
