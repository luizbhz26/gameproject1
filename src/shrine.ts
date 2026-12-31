// Janela do renascimento e do Legado.
import { lightBonfire } from './art/rebirth';
import { buyLegacy, canRebirth, type Game } from './engine';
import { compact } from './format';
import { LEGACY, LEGACY_IDS, REBIRTH_STAGE, legacyCost, nextSoulStage, soulsFor, type LegacyId } from './legacy';

/** Quanto falta para o convite aparecer: o Abismo já deixa ouvir o sino. */
const HEARD = REBIRTH_STAGE - 10;
export const souls = (n: number) => `${compact(n)} ${n === 1 ? 'alma' : 'almas'}`;

/** Texto do convite acima da Companhia, ou vazio enquanto não há o que mostrar. */
export function shrineCall({ save }: Game): string {
  if (canRebirth(save)) return `Renascer agora rende <b>${souls(soulsFor(save.maxStage))}</b>`;
  if (save.souls && LEGACY_IDS.some((id) => affordable(save, id))) return `Você tem <b>${souls(save.souls)}</b> para gastar no Legado`;
  if (save.rebirths) return `Vida ${save.rebirths + 1} · derrote Azgaroth para renascer de novo`;
  return save.bestStage >= HEARD ? 'Um sino toca sob o Abismo. Derrote Azgaroth, na fase 40, para atendê-lo' : '';
}

const affordable = (save: Game['save'], id: LegacyId) => (save.legacy[id] ?? 0) < LEGACY[id].max && save.souls >= legacyCost(id, save.legacy[id] ?? 0);

export function openShrine(game: Game, onChange: () => void, onRebirth: () => void) {
  const box = document.getElementById('shrine') as HTMLDialogElement;
  box.innerHTML = `<canvas class="pyre" aria-hidden="true"></canvas>
    <div class="tree-head"><div><h2 id="shrine-name">Legado</h2><p class="lore">Azgaroth cai, o sino toca, e Vhar acorda no primeiro dia. Só o fogo lembra que não é a primeira vez.</p></div><button type="button" id="shrine-close">Fechar</button></div>
    <div id="shrine-body"></div>`;
  document.getElementById('shrine-close')!.onclick = () => box.close();

  function render(focus = '') {
    const { save } = game, ready = canRebirth(save), gain = soulsFor(save.maxStage), next = nextSoulStage(save.maxStage);
    const body = document.getElementById('shrine-body')!;
    body.innerHTML = `<section class="rite"><div><h3>${ready ? `Renascer com mais ${souls(gain)}` : 'O sino ainda espera'}</h3>
        <p>${ready ? `Alcançar a fase ${next} renderia ${souls(soulsFor(next))}.` : `Derrote Azgaroth, na fase ${REBIRTH_STAGE - 1}, para renascer. Você está na fase ${save.maxStage} desta vida.`}</p>
        <p><b>Volta ao começo:</b> fase, níveis, cinzas e talentos.</p>
        <p><b>Continua com você:</b> heróis, itens, fragmentos, memórias e o Legado. Os talentos antigos são reaprendidos sozinhos conforme os níveis voltam.</p></div>
        <button type="button" class="go" id="rebirth" ${ready ? '' : 'disabled'}>Renascer</button></section>
      <div class="bar-title"><h3>Melhorias permanentes</h3><p>Você tem <b>${souls(save.souls)}</b></p></div>
      <ul class="legacy">${LEGACY_IDS.map((id) => {
        const def = LEGACY[id], owned = save.legacy[id] ?? 0, full = owned >= def.max;
        return `<li class="${owned ? 'owned' : ''}"><h4>${def.name} <span>${owned}/${def.max}</span></h4><p class="lore">${def.lore}</p>
          <p>${owned ? `${def.effect(owned)}.` : 'Ainda não aprendido.'}${full ? '' : ` <span class="gain">Próximo: ${def.effect(owned + 1)}.</span>`}</p>
          <button type="button" id="l-${id}" data-l="${id}" aria-label="Melhorar ${def.name}" ${affordable(save, id) ? '' : 'disabled'}>${full ? 'Completo' : souls(legacyCost(id, owned))}</button></li>`;
      }).join('')}</ul>`;
    for (const b of body.querySelectorAll<HTMLElement>('[data-l]')) b.onclick = () => { if (buyLegacy(game, b.dataset.l as LegacyId)) { onChange(); render(b.id); } };
    document.getElementById('rebirth')!.onclick = onRebirth;
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }
  render();
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  lightBonfire(box.querySelector('canvas')!);
}
