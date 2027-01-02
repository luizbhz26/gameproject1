// Diário: provações, feitos e coleção, o que o jogador persegue a longo prazo.
import { itemFace } from './arsenal';
import { HEROES, ZONES, STAGES_PER_ZONE } from './data';
import { FEATS, FEAT_IDS, MARK_GOLD, PAGES, PAGE_POWER, fullPages, markCount, pageFull, type Page } from './deeds';
import { startTrial, trialsOpen, type Game } from './engine';
import { compact } from './format';
import { LEGENDARY, LEGENDS, SLOTS, SLOT_NAMES, type Item } from './gear';
import { CLASS_SETS } from './sets';
import { SEAL_POWER, TRIALS, TRIAL_STAGE, sealCount, trialSouls, trialStage } from './trials';

export type JournalTab = 'trials' | 'feats' | 'collection';
const TABS: [JournalTab, string][] = [['trials', 'Provações'], ['feats', 'Feitos'], ['collection', 'Coleção']];
const percent = (n: number) => `${Math.round(n * 100)}%`;

function trials({ save }: Game): string {
  if (!trialsOpen(save)) return `<p>Os oito chefes esperam de novo além da fase ${TRIAL_STAGE - 1}, cada um com uma regra que muda a luta. Derrote Vhar, na fase ${TRIAL_STAGE - 1}, para abrir as provações. Sua melhor fase é a ${save.bestStage}.</p>`;
  const seals = sealCount(save.seals);
  return `<p>Cada vitória dá um selo, almas e um item bom, e abre um grau mais forte. Perder não custa nada. ${seals ? `Seus <b>${seals}</b> selos dão <b>+${percent(seals * SEAL_POWER)}</b> de ataque e vida.` : `Cada selo dá +${percent(SEAL_POWER)} de ataque e vida, para sempre.`}</p>
    <ul class="legacy">${TRIALS.map((t, i) => {
      const rank = save.seals[i] + 1;
      return `<li class="${rank > 1 ? 'owned' : ''}"><h4>${t.name} <span>${rank > 1 ? `grau ${rank - 1} vencido` : ''}</span></h4><p class="lore">${ZONES[i].boss.name}. ${t.lore}</p>
        <p>${t.rule}</p><p class="kind">Grau ${rank}: força da fase ${trialStage(rank)}, ${trialSouls(rank)} almas</p>
        <button type="button" class="go" id="t-${i}" data-trial="${i}" aria-label="Desafiar ${t.name}, grau ${rank}">Desafiar</button></li>`;
    }).join('')}</ul>`;
}

function feats({ save }: Game): string {
  const marks = markCount(save.feats);
  return `<p>Cada marco rende +${percent(MARK_GOLD)} de cinzas, para sempre, e atravessa os renascimentos. ${marks ? `Você tem <b>${marks}</b>: <b>+${percent(marks * MARK_GOLD)}</b>.` : ''}</p>
    <ul class="legacy">${FEAT_IDS.map((id) => {
      const feat = FEATS[id], met = save.feats[id] ?? 0, next = feat.marks[met], value = feat.value(save);
      return `<li class="${met ? 'owned' : ''}"><h4>${feat.name} <span>${met}/${feat.marks.length}</span></h4><p class="lore">${feat.lore}</p>
        <p>${next ? `${compact(value)} de ${compact(next)}` : compact(value)} ${feat.unit}</p>
        <div class="gauge" role="progressbar" aria-label="${feat.name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${next ? Math.floor(Math.min(1, value / next) * 100) : 100}"><i style="width:${next ? Math.min(1, value / next) * 100 : 100}%"></i></div></li>`;
    }).join('')}</ul>`;
}

function pageHtml(page: Page, found: string[]): string {
  const { zone, hero, set } = page;
  const items = zone !== undefined ? LEGENDS[zone].items : CLASS_SETS[hero!][set!].items;
  const title = zone !== undefined ? ZONES[zone].name : `${CLASS_SETS[hero!][set!].name}, ${HEROES[hero!].name}`;
  return `<li class="${pageFull(found, page) ? 'owned' : ''}"><h4>${title}</h4><div class="slots">${SLOTS.map((slot) => {
    const known = found.includes(`${page.key}.${slot}`), name = known ? items[slot].name : `${SLOT_NAMES[slot]} por descobrir`;
    const item: Item = { id: 0, slot, rarity: LEGENDARY, level: 1, plus: 0, name: zone ?? set!, ...(hero && { hero }), mods: {}, locked: false };
    return `<span class="item${known ? '' : ' empty'}" role="img" title="${name}" aria-label="${name}">${known ? itemFace(item) : '?'}</span>`;
  }).join('')}</div><p class="kind">${SLOTS.map((s) => (found.includes(`${page.key}.${s}`) ? items[s].name : '???')).join(' · ')}</p></li>`;
}

function collection({ save: { found } }: Game): string {
  const full = fullPages(found), list = (pages: Page[]) => `<ul class="legacy">${pages.map((p) => pageHtml(p, found)).join('')}</ul>`;
  return `<p>Uma peça encontrada fica aqui para sempre, mesmo desmanchada. Cada página completa dá +${percent(PAGE_POWER)} de ataque e vida. <b>${found.length} de ${PAGES.length * 3}</b> peças${full ? `, <b>+${percent(full * PAGE_POWER)}</b>` : ''}.</p>
    <h3>Lendários dos chefes</h3><p class="kind">O lendário segue a zona em que cai. Os chefes, a cada ${STAGES_PER_ZONE} fases, são quem mais os deixa.</p>${list(PAGES.filter((p) => p.zone !== undefined))}
    <h3>Conjuntos de classe</h3><p class="kind">Caem em qualquer zona a partir da raridade rara, ou saem da forja no arsenal.</p>${list(PAGES.filter((p) => p.hero))}`;
}

const BODY: Record<JournalTab, (game: Game) => string> = { trials, feats, collection };

export function openJournal(game: Game, changed: () => void, first?: JournalTab) {
  const el = document.getElementById('journal') as HTMLDialogElement;
  let tab = first ?? (trialsOpen(game.save) ? 'trials' : 'feats');
  function render(focus = '') {
    el.innerHTML = `<div class="tree-head"><div><h2 id="journal-name">Diário</h2></div><button type="button" id="journal-close">Fechar</button></div>
      <div class="tabs" role="group" aria-label="Seção">${TABS.map(([id, name]) => `<button type="button" id="j-${id}" data-t="${id}" aria-pressed="${id === tab}">${name}</button>`).join('')}</div>${BODY[tab](game)}`;
    document.getElementById('journal-close')!.onclick = () => el.close();
    for (const b of el.querySelectorAll<HTMLElement>('[data-t]')) b.onclick = () => { tab = b.dataset.t as JournalTab; render(b.id); el.scrollTop = 0; };
    for (const b of el.querySelectorAll<HTMLElement>('[data-trial]')) b.onclick = () => { startTrial(game, Number(b.dataset.trial)); el.close(); changed(); };
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }
  render();
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
