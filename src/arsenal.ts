// Janela do arsenal: o que cada herói veste, a mochila e os fragmentos. E a escolha de fase.
import { itemIcon } from './art/icons';
import { HEROES, HERO_IDS, STAGES_PER_ZONE, type HeroId } from './data';
import { describeMods, describeSkill } from './describe';
import { equip, equipBest, findItem, goToStage, salvage, unequip, upgradeItem, upgradePrice, zoneOf, type Game } from './engine';
import { compact } from './format';
import {
  BAG_SIZE, LEGENDARY, LEGENDS, MAX_PLUS, RARITIES, SLOTS, SLOT_NAMES, itemName, itemScore, legendOf, mainValue, salvageValue,
  type Item, type Slot,
} from './gear';

const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const shardsText = (n: number) => `${compact(n)} ${n === 1 ? 'fragmento' : 'fragmentos'}`;
const MAIN: Record<Slot, (v: number) => string> = {
  weapon: (v) => `+${pct(v)} de ataque`, armor: (v) => `+${pct(v)} de vida`, relic: (v) => `+${pct(v / 2)} de ataque e de vida`,
};
const byWorth = (a: Item, b: Item) => b.rarity - a.rarity || itemScore(b) - itemScore(a);

/** Há algo na mochila melhor do que o herói usa nesse espaço? */
export function hasBetter(game: Game, id: HeroId, slot: Slot): boolean {
  const worn = game.save.gear[id]?.[slot], score = worn ? itemScore(worn) : 0;
  return game.save.bag.some((i) => i.slot === slot && itemScore(i) > score);
}

/** Miolo de um botão de item: ícone, aprimoramento e marcas. */
export const itemFace = (item: Item) =>
  `<img src="${itemIcon(item)}" alt="" width="32" height="32">${item.plus ? `<i class="plus">+${item.plus}</i>` : ''}`;
const label = (item: Item, hero?: HeroId) =>
  `${itemName(item, hero)}${item.plus ? ` +${item.plus}` : ''}, ${RARITIES[item.rarity].name}`;

function sheet(item: Item, hero: HeroId, title: string): string {
  const { name, color } = RARITIES[item.rarity], legend = legendOf(item);
  return `<div class="sheet"><p class="lore">${title}</p><h3 style="color:${color}">${itemName(item, hero)}${item.plus ? ` +${item.plus}` : ''}</h3>
    <p class="kind">${SLOT_NAMES[item.slot]} · ${name} · fase ${item.level}</p>
    <p><b>${MAIN[item.slot](mainValue(item))}</b></p>
    ${Object.entries(item.mods).map(([k, v]) => `<p>${describeMods({ [k]: v })}</p>`).join('')}
    ${legend ? `<p class="legend"><b>${legend.skill.name}</b>: ${describeSkill(legend.skill)} Recarga: ${legend.skill.cooldown}s.</p>` : ''}</div>`;
}

const box = () => document.getElementById('gear') as HTMLDialogElement;
let redraw: (() => void) | null = null;
let seen = '';
const signature = (game: Game) => `${game.save.nextItem}:${game.save.shards}:${game.save.bag.length}`;

/** Chamado pelo laço do jogo: mostra itens que caíram com a janela aberta. */
export function refreshArsenal(game: Game) {
  if (box().open && signature(game) !== seen) redraw?.();
}

export function openArsenal(game: Game, hero: HeroId, slot: Slot, changed: () => void) {
  const { save } = game;
  let filter: Slot | null = slot;
  let picked: number | undefined = save.gear[hero]?.[slot]?.id;
  let asking = false;

  const button = (item: Item, worn = false) => {
    const current = save.gear[hero]?.[item.slot];
    const better = !worn && itemScore(item) > (current ? itemScore(current) : 0);
    return `<button type="button" class="item" id="i-${item.id}" data-i="${item.id}" style="--c:${RARITIES[item.rarity].color}" aria-pressed="${item.id === picked}"
      aria-label="${label(item, hero)}${better ? ', melhor que o atual' : ''}${item.locked ? ', guardado' : ''}">${itemFace(item)}${better ? '<i class="up">▲</i>' : ''}${item.locked ? '<i class="lock">◆</i>' : ''}</button>`;
  };

  function detail(): string {
    const found = picked === undefined ? null : findItem(save, picked);
    if (!found) {
      return `<div class="sheet"><p>${save.bag.length ? 'Toque em um item para ver o que ele faz.' : 'A mochila está vazia. Inimigos às vezes deixam itens cair, e a primeira vitória sobre cada chefe garante um item raro ou melhor.'}</p></div>`;
    }
    const { item, hero: owner } = found, worn = save.gear[hero]?.[item.slot];
    const cost = upgradePrice(save, item), maxed = item.plus >= MAX_PLUS;
    return `<div class="sheets">${sheet(item, hero, owner ? 'Em uso' : 'Na mochila')}${!owner && worn ? sheet(worn, hero, 'Usando agora') : ''}</div>
      <div class="acts">
        ${owner ? `<button type="button" id="g-off" ${save.bag.length >= BAG_SIZE ? 'disabled' : ''}>${save.bag.length >= BAG_SIZE ? 'Mochila cheia' : 'Tirar'}</button>` : `<button type="button" class="go" id="g-on">Equipar em ${HEROES[hero].name}</button>`}
        <button type="button" id="g-plus" ${maxed || save.shards < cost ? 'disabled' : ''}>${maxed ? 'Aprimoramento máximo' : `Aprimorar <small>${shardsText(cost)}</small>`}</button>
        ${owner ? '' : `<button type="button" id="g-lock" aria-pressed="${item.locked}">${item.locked ? 'Liberar' : 'Guardar'}</button>
        <button type="button" id="g-break" ${item.locked ? 'disabled' : ''}>Desmanchar <small>+${shardsText(salvageValue(item))}</small></button>`}
      </div>`;
  }

  function render(focus = document.activeElement?.id) {
    seen = signature(game);
    const el = box(), scroll = el.scrollTop;
    const bag = save.bag.filter((i) => !filter || i.slot === filter).sort(byWorth);
    const junk = save.bag.filter((i) => !i.locked && i.rarity <= 1);
    el.innerHTML = `<div class="tree-head"><div><h2 id="gear-name">Arsenal</h2><p>${shardsText(save.shards)}</p></div><button type="button" id="gear-close">Fechar</button></div>
      <div class="tabs" role="group" aria-label="Herói">${HERO_IDS.filter((id) => save.levels[id] !== undefined).map((id) => `<button type="button" id="h-${id}" data-h="${id}" aria-pressed="${id === hero}">${HEROES[id].name}</button>`).join('')}</div>
      <div class="worn">${SLOTS.map((s) => {
        const item = save.gear[hero]?.[s];
        return `<div><span>${SLOT_NAMES[s]}</span>${item ? button(item, true) : `<button type="button" class="item empty" id="e-${s}" data-s="${s}" aria-label="${SLOT_NAMES[s]}: vazio"></button>`}</div>`;
      }).join('')}<button type="button" id="g-best" ${SLOTS.some((s) => hasBetter(game, hero, s)) ? '' : 'disabled'}>Equipar os melhores</button></div>
      <div class="detail gear-detail" aria-live="polite">${detail()}</div>
      <div class="bar-title"><h3>Mochila ${save.bag.length}/${BAG_SIZE}</h3><div class="tabs" role="group" aria-label="Filtrar mochila">${([null, ...SLOTS] as const).map((s) => `<button type="button" id="f-${s ?? 'all'}" data-f="${s ?? ''}" aria-pressed="${s === filter}">${s ? SLOT_NAMES[s] : 'Tudo'}</button>`).join('')}</div></div>
      <div class="bag">${bag.map((i) => button(i)).join('') || '<p class="lore">Nada aqui.</p>'}</div>
      <div class="row"><label>Desmanchar ao cair: <select id="g-auto">${['Nada', 'Comuns', 'Até incomuns', 'Até raros', 'Até épicos'].map((t, i) => `<option value="${i - 1}" ${save.autoSalvage === i - 1 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <button type="button" id="g-junk" ${junk.length ? '' : 'disabled'}>${asking ? `Confirmar: desmanchar ${junk.length}` : 'Desmanchar comuns e incomuns'}</button></div>`;
    el.scrollTop = scroll;

    const on = (id: string, run: () => void) => { const b = document.getElementById(id); if (b) b.onclick = () => { if (id !== 'g-junk') asking = false; run(); changed(); render(id); }; };
    const each = (selector: string, run: (b: HTMLElement) => void) => {
      for (const b of el.querySelectorAll<HTMLElement>(selector)) b.onclick = () => { asking = false; run(b); render(b.id); };
    };
    for (const b of el.querySelectorAll<HTMLElement>('[data-i]')) b.onclick = () => {
      asking = false;
      picked = Number(b.dataset.i);
      render(b.id);
      // No celular a mochila fica abaixo da descrição.
      el.querySelector('.gear-detail')!.scrollIntoView({ block: 'nearest' });
    };
    each('[data-s]', (b) => { filter = b.dataset.s as Slot; picked = undefined; });
    each('[data-f]', (b) => { filter = (b.dataset.f || null) as Slot | null; });
    each('[data-h]', (b) => { hero = b.dataset.h as HeroId; picked = filter ? save.gear[hero]?.[filter]?.id : undefined; });
    document.getElementById('gear-close')!.onclick = () => el.close();
    on('g-on', () => { equip(game, hero, picked!); });
    on('g-off', () => { const f = findItem(save, picked!); if (f?.hero) unequip(game, f.hero, f.item.slot); });
    on('g-plus', () => { upgradeItem(game, picked!); });
    on('g-lock', () => { const f = findItem(save, picked!); if (f) f.item.locked = !f.item.locked; });
    on('g-break', () => { salvage(game, (i) => i.id === picked); picked = undefined; });
    on('g-best', () => { equipBest(game, hero); });
    on('g-junk', () => { if (asking) salvage(game, (i) => i.rarity <= 1); asking = !asking; });
    const auto = document.getElementById('g-auto') as HTMLSelectElement;
    auto.onchange = () => { save.autoSalvage = Number(auto.value); changed(); };

    if (focus) {
      const target = document.getElementById(focus) as HTMLButtonElement | null;
      if (target && el.contains(target) && !target.disabled) target.focus({ preventScroll: true });
      else if (el.open) document.getElementById('gear-close')!.focus({ preventScroll: true });
    }
  }
  redraw = render;
  render('');
  box().showModal();
}

// ---------- Escolha de fase ----------

export function openStages(game: Game, changed: () => void) {
  const { save } = game, el = document.getElementById('stages') as HTMLDialogElement;
  const bosses: number[] = [];
  for (let s = Math.floor(save.maxStage / STAGES_PER_ZONE) * STAGES_PER_ZONE; s > 0 && bosses.length < 8; s -= STAGES_PER_ZONE) bosses.push(s);
  el.innerHTML = `<div class="tree-head"><div><h2>Voltar a uma fase</h2><p>O grupo repete a fase escolhida até você mandar avançar. Chefes deixam cair itens melhores, e só eles têm boa chance de lendário.</p></div><button type="button" id="stages-close">Fechar</button></div>
    <form id="stage-form"><label for="stage-n">Fase (1 a ${save.maxStage})</label><input id="stage-n" type="number" inputmode="numeric" min="1" max="${save.maxStage}" value="${save.stage}" required><button class="go">Ir</button></form>
    ${bosses.length ? `<ul class="bosses">${bosses.map((s) => {
      const { zone } = zoneOf(s), i = (s / STAGES_PER_ZONE - 1) % LEGENDS.length;
      return `<li><div><h3>${zone.boss.name}</h3><p class="lore">${zone.name}, fase ${s}${s === save.maxStage ? '. Ainda invicto.' : ''}</p><p style="color:${RARITIES[LEGENDARY].color}">${SLOTS.map((x) => LEGENDS[i].items[x].name).join(' · ')}</p></div><button type="button" data-go="${s}" ${s === save.stage ? 'disabled' : ''}>${s === save.stage ? 'Aqui' : 'Enfrentar'}</button></li>`;
    }).join('')}</ul>` : '<p class="lore">O primeiro chefe espera na fase 10.</p>'}`;
  const go = (s: number) => { goToStage(game, s); el.close(); changed(); };
  document.getElementById('stages-close')!.onclick = () => el.close();
  document.getElementById('stage-form')!.onsubmit = (e) => { e.preventDefault(); go(Math.floor(Number((document.getElementById('stage-n') as HTMLInputElement).value))); };
  for (const b of el.querySelectorAll<HTMLElement>('[data-go]')) b.onclick = () => go(Number(b.dataset.go));
  el.showModal();
}
