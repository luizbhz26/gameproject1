// Ordens do grupo: o que ele faz sozinho enquanto o jogador cuida de outra coisa.
import { ORDER_IDS, RETRY_SECONDS, retryIn, type Game, type Orders } from './engine';

const TEXT: Record<keyof Orders, [string, string]> = {
  level: ['Subir níveis', 'gasta as cinzas após cada vitória'],
  retry: ['Tentar de novo', `avança ${RETRY_SECONDS / 60} min depois de cair`],
  boss: ['Juntar no chefe', 'ao cair, repete o último vencido'],
};
const all = (on: boolean) => Object.fromEntries(ORDER_IDS.map((id) => [id, on])) as unknown as Orders;

export const anyOrder = (game: Game) => ORDER_IDS.some((id) => game.save.orders?.[id]);
export const setAllOrders = (game: Game, on: boolean) => { game.save.orders = all(on); };

/** Minutos até a próxima tentativa, ou null se o grupo espera o jogador. */
export function retryMinutes(game: Game): number | null {
  const left = retryIn(game);
  return left === null ? null : Math.max(1, Math.ceil(left / 60));
}

/** Monta os três botões e devolve a função que os mantém em dia. */
export function startOrders(game: Game, changed: () => void, explain: (html: string) => void): () => void {
  const el = document.getElementById('orders')!;
  el.innerHTML = `<b>Ordens do grupo</b><button type="button" id="orders-help" aria-label="O que cada ordem faz">?</button>${ORDER_IDS.map((id) => `<button type="button" id="o-${id}"><span>${TEXT[id][0]}</span><small>${TEXT[id][1]}</small></button>`).join('')}`;
  document.getElementById('orders-help')!.onclick = () => explain(ORDER_IDS.map((id) => `<b>${TEXT[id][0]}</b>: ${TEXT[id][1]}.`).join('<br>'));
  const buttons = ORDER_IDS.map((id) => document.getElementById(`o-${id}`)!);
  buttons.forEach((b, i) => {
    b.onclick = () => {
      const id = ORDER_IDS[i], orders = (game.save.orders ??= all(false));
      orders[id] = !orders[id];
      changed();
    };
  });
  return () => buttons.forEach((b, i) => {
    const on = String(!!game.save.orders?.[ORDER_IDS[i]]);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
  });
}
