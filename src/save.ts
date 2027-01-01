import { HERO_IDS, MAX_PARTY, type HeroId } from './data';
import { allNodes, newSave, spentPoints, totalPoints, type Save, type Talents } from './engine';
import { LEGACY, LEGACY_IDS, type Legacy } from './legacy';
import { BAG_SIZE, LEGENDARY, SLOTS, canWear, parseItem, type Item } from './gear';

const KEY = 'gameproject1.save';

/** O save como texto sem aspas nem espaços, fácil de copiar inteiro. */
export const encodeSave = (save: Save) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(save))));
export function decodeSave(code: string): Save | null {
  try { return parseSave(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/\s+/g, '')), (c) => c.charCodeAt(0)))); } catch { return null; }
}
/** Guarda o save atual antes de trocá-lo por outro. */
export function backupSave() {
  try { localStorage.setItem(`${KEY}.anterior`, localStorage.getItem(KEY) ?? ''); } catch { /* sem armazenamento */ }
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

    const maxStage = Math.floor(data.maxStage);
    return {
      version: 1, gold: data.gold, maxStage, stage: Math.min(Math.floor(data.stage), maxStage),
      pushing: data.pushing !== false, levels, talents, gear, bag,
      shards: isCount(data.shards, 0) ? Math.floor(data.shards) : 0, autoSalvage,
      nextItem: Math.max(isCount(data.nextItem, 1) ? Math.floor(data.nextItem) : 1, ...[...seen].map((id) => id + 1)), party,
      bestStage: Math.max(maxStage, isCount(data.bestStage, 1) ? Math.floor(data.bestStage) : 1), memories, plan,
      souls: isCount(data.souls, 0) ? Math.floor(data.souls) : 0, legacy, rebirths: isCount(data.rebirths, 0) ? Math.floor(data.rebirths) : 0,
      lastSeen: isCount(data.lastSeen, 0) ? data.lastSeen : 0,
    };
  } catch {
    return null;
  }
}

// O armazenamento pode estar bloqueado (modo privado, iframe); o jogo continua sem salvar.
export function loadSave(now: number): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const save = parseSave(raw);
      if (save) return save;
      localStorage.setItem(`${KEY}.corrompido`, raw);
    }
  } catch { /* sem armazenamento */ }
  return newSave(now);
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
