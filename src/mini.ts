// Miniatura de desktop: uma faixa de combate com o mínimo de botões. O jogo completo abre em outra janela.
import { hasBetter } from './arsenal';
import type { Sound } from './audio/sound';
import { MAX_PARTY, STAGES_PER_ZONE } from './data';
import { anyOrder, retryMinutes, setAllOrders } from './orders';
import { freePoints, levelCost, leaveTrial, levelParty, setPushing, zoneOf, type Game } from './engine';
import { compact } from './format';
import { SLOTS } from './gear';
import { speaker } from './mixer';

/** O que o app de desktop oferece à página (desktop/preload.cjs). */
interface Desktop {
  mode(mode: 'mini' | 'full'): void;
  nextSize(): void;
  hide(): void;
  onRest(run: (on: boolean) => void): void;
}
export const desktop = (globalThis as { desktop?: Desktop }).desktop;
export const MINI = new URLSearchParams(location.search).has('mini');

/** Monta a faixa e devolve a função que a mantém em dia. */
export function startMini(game: Game, sound: Sound, changed: () => void): () => void {
  const $ = (id: string) => document.getElementById(id)!;
  document.body.classList.add('mini');
  $('strip').hidden = false;
  try {
    // Quem está trabalhando não espera música: o som começa desligado, uma vez só.
    if (!localStorage.getItem('gameproject1.mini')) { localStorage.setItem('gameproject1.mini', '1'); sound.setMix({ on: false }); }
  } catch { /* sem armazenamento */ }

  $('s-auto').onclick = () => { setAllOrders(game, !anyOrder(game)); changed(); };
  $('s-level').onclick = () => { levelParty(game); changed(); };
  $('s-push').onclick = () => { if (game.battle.trial) leaveTrial(game); else setPushing(game, !game.save.pushing); changed(); };
  $('s-sound').onclick = () => { sound.setMix({ on: !sound.mix.on }); changed(); };
  $('s-size').onclick = () => desktop?.nextSize();
  $('s-open').onclick = () => { changed(); desktop?.mode('full'); };
  $('s-hide').onclick = () => desktop?.hide();
  for (const id of ['s-size', 's-open', 's-hide']) $(id).hidden = !desktop;

  const put = (id: string, html: string, title?: string) => {
    const el = $(id), key = `${html}|${title}`;
    if (el.dataset.v === key) return;
    el.dataset.v = key;
    el.innerHTML = html;
    if (title) { el.title = title; el.setAttribute('aria-label', title); }
  };
  return () => {
    const { save } = game, { zone, step } = zoneOf(save.stage);
    put('s-place', game.battle.trial ? 'Provação' : `Fase ${save.stage}${step === STAGES_PER_ZONE ? ' · chefe' : ''}`, zone.name);
    put('s-gold', compact(save.gold), 'Cinzas');
    const auto = anyOrder(game), wait = retryMinutes(game);
    put('s-auto', `Auto${game.save.orders ? '' : '<i></i>'}`, auto ? 'O grupo sobe níveis e tenta de novo sozinho. Clique para desligar' : 'Deixar o grupo subir níveis e tentar de novo sozinho');
    $('s-auto').setAttribute('aria-pressed', String(auto));
    $('s-level').hidden = !!save.orders?.level;
    const cheapest = Math.min(...save.party.map((id) => save.levels[id]!));
    ($('s-level') as HTMLButtonElement).disabled = save.gold < levelCost(cheapest, 1);
    put('s-level', 'Subir níveis', 'Gasta as cinzas subindo o grupo por igual');
    put('s-push', game.battle.trial ? 'Desistir' : save.pushing ? 'Parar' : wait ? `Avançar (${wait} min)` : 'Avançar', save.pushing ? 'Parar nesta fase e juntar cinzas' : `Avançar à fase ${save.maxStage}${wait ? ' agora, sem esperar' : ''}`);
    $('s-push').classList.toggle('go', !save.pushing);
    put('s-sound', speaker(sound.mix.on), sound.mix.on ? 'Silenciar' : 'Ligar o som');
    // Só chama quando há decisão a tomar: talento, equipamento ou vaga no grupo.
    const owned = Object.keys(save.levels).length;
    const news = save.party.some((id) => freePoints(save, id) > 0 || SLOTS.some((s) => hasBetter(game, id, s))) || (save.party.length < MAX_PARTY && owned > save.party.length);
    put('s-open', `Abrir${news ? '<i></i>' : ''}`, news ? 'Abrir o jogo: há talentos, itens ou heróis esperando' : 'Abrir o jogo completo');
  };
}
