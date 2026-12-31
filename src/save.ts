import { HERO_IDS, MAX_PARTY, type HeroId } from './data';
import { newSave, type Save } from './engine';

const KEY = 'gameproject1.save';

const isCount = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min;

/** Lê um save em JSON. Retorna null se estiver corrompido ou for de versão desconhecida. */
export function parseSave(raw: string): Save | null {
  try {
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !isCount(data.gold, 0) || !isCount(data.stage, 1) || !isCount(data.maxStage, 1)) return null;

    const levels: Save['levels'] = {};
    for (const id of HERO_IDS) if (isCount(data.levels?.[id], 1)) levels[id] = Math.floor(data.levels[id]);
    const wanted: unknown[] = Array.isArray(data.party) ? data.party : [];
    const party = HERO_IDS.filter((id: HeroId) => levels[id] !== undefined && wanted.includes(id)).slice(0, MAX_PARTY);
    if (party.length === 0) return null;

    const maxStage = Math.floor(data.maxStage);
    return {
      version: 1, gold: data.gold, maxStage, stage: Math.min(Math.floor(data.stage), maxStage),
      pushing: data.pushing !== false, levels, party, lastSeen: isCount(data.lastSeen, 0) ? data.lastSeen : 0,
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
