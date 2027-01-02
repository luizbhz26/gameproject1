// Primeiros passos: o que aparece na tela em cada momento e a dica da vez. Tudo sai do save, sem guardar nada novo.
import { HEROES, HERO_IDS, MAX_PARTY, type HeroId } from './data';
import { markCount } from './deeds';
import { spentPoints, freePoints, type Save } from './engine';
import { SLOTS } from './gear';

export type Part = 'talents' | 'gear' | 'amount' | 'orders' | 'bonds' | 'journal' | 'codex' | 'push' | 'dismiss';

const levels = (save: Save) => HERO_IDS.flatMap((id) => save.levels[id] ?? []);
const worn = (save: Save) => HERO_IDS.some((id) => SLOTS.some((s) => save.gear[id]?.[s]));
/** Quem já renasceu ou passou da segunda zona conhece a casa. */
const veteran = (save: Save) => save.rebirths > 0 || save.bestStage > 20;

/** Cada parte surge quando passa a servir para alguma coisa, e nunca some depois. */
const WHEN: Record<Part, (save: Save) => boolean> = {
  talents: (s) => levels(s).some((l) => l >= 2),
  gear: (s) => s.nextItem > 1 || s.bag.length > 0 || worn(s),
  amount: (s) => levels(s).some((l) => l >= 5),
  orders: (s) => !!s.orders || s.bestStage >= 8,
  bonds: (s) => s.bestStage >= 4,
  journal: (s) => markCount(s.feats) > 0 || s.bestStage >= 10,
  codex: (s) => s.bestStage >= 3,
  push: (s) => !s.pushing || s.bestStage >= 4,
  dismiss: (s) => levels(s).length > MAX_PARTY,
};
export const PARTS = Object.keys(WHEN) as Part[];
export const isShown = (save: Save, part: Part) => veteran(save) || WHEN[part](save);

export interface Tip { id: string; text: string; /** Botão a destacar. */ on: 'level' | 'talents' | 'gear' | 'push' | 'party'; hero?: HeroId }

/** A dica do momento, ou nada. `better`: há item melhor na mochila. Cada uma some quando o jogador faz o que ela pede. */
export function tipFor(save: Save, better: boolean, affordable: boolean): Tip | null {
  if (veteran(save)) return null;
  const all = levels(save);
  if (all.every((l) => l === 1)) return affordable
    ? { id: 'level', on: 'level', text: 'O grupo luta sozinho e junta cinzas. Gaste-as em "Subir o grupo" para deixar todos mais fortes.' }
    : { id: 'wait', on: 'level', text: 'O grupo luta sozinho. Cada inimigo vencido rende cinzas, que você usa para subir níveis.' };
  if (save.fallen) return { id: 'fallen', on: 'push', text: 'O grupo caiu e voltou uma fase para juntar cinzas. Suba alguns níveis e mande avançar de novo.' };
  const fresh = save.party.find((id) => freePoints(save, id) > 0);
  if (fresh && !HERO_IDS.some((id) => spentPoints(save.talents[id]))) return { id: 'talents', on: 'talents', hero: fresh, text: `${HEROES[fresh].name} tem ponto de talento. Escolha um por um, ou siga um caminho e deixe que os próximos venham sozinhos.` };
  if (better && !worn(save)) return { id: 'gear', on: 'gear', text: 'Caiu um item na mochila. Equipe para somar a força dele à do herói.' };
  const waiting = HERO_IDS.find((id) => save.levels[id] !== undefined && !save.party.includes(id));
  if (waiting && save.party.length < MAX_PARTY) return { id: 'party', on: 'party', hero: waiting, text: `${HEROES[waiting].name} chegou e espera na Reserva. Toque em Convocar para lutar junto.` };
  return null;
}
