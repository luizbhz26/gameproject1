import './style.css';
import { hasBetter, itemFace, openArsenal, openStages, refreshArsenal } from './arsenal';
import { heroLook, lookKey } from './art/dress';
import { drawPortrait } from './art/portrait';
import { portraitScene } from './art/scenery';
import type { SfxName } from './audio/samples';
import { Sound } from './audio/sound';
import type { ThemeId } from './audio/score';
import { openMixer, readFeel, readQuality, speaker } from './mixer';
import { DANGERS, openCodex } from './codex';
import { HEROES, HERO_IDS, MAX_PARTY, STAGES_PER_ZONE, type HeroId } from './data';
import {
  RETRY_SECONDS, TICK, leaveTrial, placeOf, advance, changesSince, className, createGame, snapshot, heroStats, freePoints, levelCost, levelUp, maxAffordable, newSave, rebirth, setPushing, tick, toggleParty, zoneOf,
  type Battle, type Game, type GameEvent, type Save, type Snapshot,
} from './engine';
import { describeMods } from './describe';
import { compact, duration } from './format';
import { FEATS } from './deeds';
import { fallReport } from './fall';
import { openJournal } from './journal';
import { TRIALS, TRIAL_STAGE, trialSouls } from './trials';
import { LEGENDARY, RARITIES, SLOTS, SLOT_NAMES, itemName } from './gear';
import { REBIRTH_STAGE, soulsFor } from './legacy';
import { activeBonds } from './lore';
import { retryMinutes, setAllOrders, startOrders } from './orders';
import { DAILY, claimSave, decodeSave, encodeSave, keepCopy, loadSave, ownsSave, parseSave, reach, readCopies, storeSave, type Copy } from './save';
import { MINI, desktop, startMini } from './mini';
import { openShrine, shrineCall, souls } from './shrine';
import { openTree } from './tree';
import { Stage } from './view/stage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

claimSave();
const stored = loadSave();
const game: Game = createGame(stored.save ?? newSave(Date.now()));
/** Parado, sem simular nem gravar: o jogo está em outra aba, ou falta decidir o que fazer com um progresso ilegível. */
let halted = stored.broken;
const sound = new Sound();
let stage: Stage | null = null;
let buyAmount = 1;

// ---------- Avisos ----------

const banners: { html: string; death: boolean }[] = [];
let bannerBusy = false;
let bannerTimer = 0;

function drawSlots(card: Card, id: HeroId) {
  SLOTS.forEach((slot, i) => {
    const b = card.slots[i], item = game.save.gear[id]?.[slot], better = hasBetter(game, id, slot);
    const key = `${item ? `${item.id}+${item.plus}` : ''}|${better}`;
    if (b.dataset.v === key) return;
    b.dataset.v = key;
    b.classList.toggle('empty', !item);
    b.style.setProperty('--c', item ? RARITIES[item.rarity].color : '');
    b.innerHTML = (item ? itemFace(item) : '') + (better ? '<i class="up">▲</i>' : '');
    b.title = `${SLOT_NAMES[slot]}: ${item ? itemName(item, id) : 'vazio'}${better ? ' (há algo melhor na mochila)' : ''}`;
    b.setAttribute('aria-label', b.title);
  });
}

/** `title` e `sub` vêm sempre dos dados do jogo, nunca de fora. */
function banner(title: string, sub = '', death = false) {
  if (banners.length < 3) banners.push({ html: `<div>${title}${sub ? `<small>${sub}</small>` : ''}</div>`, death });
  if (!bannerBusy) nextBanner();
}

function nextBanner() {
  const next = banners.shift();
  bannerBusy = !!next;
  if (!next) return;
  const el = $('banner');
  el.innerHTML = next.html;
  el.className = '';
  void el.offsetWidth; // reinicia a animação
  el.className = next.death ? 'show death' : 'show';
  bannerTimer = window.setTimeout(nextBanner, 2600);
}

/** `locked`: só sai pelos botões. `onClose` roda ao fechar, por qualquer caminho. */
function note(title: string, text: string, actions: [string, (() => void) | null][], { locked = false, kind = '', onClose }: { locked?: boolean; kind?: string; onClose?: () => void } = {}) {
  const box = $<HTMLDialogElement>('note');
  box.dataset.kind = kind;
  box.oncancel = (e) => { if (locked) e.preventDefault(); };
  // O navegador deixa um segundo Esc fechar à força: enquanto falta a escolha, a janela volta.
  box.onclose = () => { if (locked && halted) { if (!box.open) box.showModal(); return; } onClose?.(); if (trip && kind !== 'trip') tellTrip(); };
  box.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="row"></div>`;
  for (const [label, run] of actions) {
    const b = document.createElement('button');
    b.textContent = label;
    if (run) b.className = 'go';
    b.onclick = () => { box.close(); run?.(); };
    box.querySelector('.row')!.append(b);
  }
  if (!box.open) box.showModal();
}

// ---------- Fichas dos heróis ----------

interface Card { root: HTMLElement; portrait: string; shown?: number; set: (name: string, text: string) => void; level: HTMLButtonElement; talents: HTMLButtonElement; slots: HTMLButtonElement[]; party: HTMLButtonElement }

function makeCard(id: HeroId): Card {
  const root = document.createElement('article');
  root.innerHTML = `<button type="button" class="face" aria-label="Ler a história"><canvas width="69" height="78"></canvas></button>
    <div><h3><b data-f="name"></b><span data-f="level"></span></h3><p class="class" data-f="class"></p><p class="stats" data-f="stats"></p>
    <div class="slots">${SLOTS.map((s) => `<button type="button" class="item" data-slot="${s}"></button>`).join('')}</div></div>
    <div class="acts"><button type="button" class="level go"><span data-f="up"></span><span data-f="cost"></span></button>
    <button type="button" class="talents"></button><button type="button" class="party"></button></div>`;
  const cache = new Map<string, string>();
  const card: Card = {
    root, portrait: '',
    set(name, text) {
      if (cache.get(name) === text) return;
      cache.set(name, text);
      root.querySelector(`[data-f=${name}]`)!.textContent = text;
    },
    level: root.querySelector('.level')!, talents: root.querySelector('.talents')!, slots: [...root.querySelectorAll<HTMLButtonElement>('[data-slot]')], party: root.querySelector('.party')!,
  };
  card.level.onclick = () => { levelUp(game, id, purchase(id).count); refresh(); };
  card.talents.onclick = () => openTree(game, id, () => { save(); refresh(); });
  root.querySelector<HTMLElement>('.face')!.onclick = () => openCodex(game, id);
  card.slots.forEach((b, i) => { b.onclick = () => openArsenal(game, id, SLOTS[i], () => { save(); refresh(); }); });
  card.party.onclick = () => { toggleParty(game, id); save(); refresh(); };
  $('heroes').append(root);
  return card;
}

const cards = Object.fromEntries(HERO_IDS.map((id) => [id, makeCard(id)])) as Record<HeroId, Card>;

function purchase(id: HeroId) {
  const level = game.save.levels[id] ?? 1;
  const count = buyAmount || Math.max(1, maxAffordable(level, game.save.gold));
  return { count, cost: levelCost(level, count) };
}

function refreshPortrait(card: Card, id: HeroId) {
  const key = lookKey(game.save, id);
  if (card.portrait === key) return;
  card.portrait = key;
  drawPortrait(card.root.querySelector('canvas')!, heroLook(game.save, id), portraitScene(id));
}

/** A ficha acende e o número salta: a compra aparece onde o dedo está. */
function celebrate(card: Card, id: HeroId, level: number) {
  const before = card.shown;
  card.shown = level;
  if (before === undefined || level <= before || document.hidden) return;
  stage?.levelUp(id, level);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.root.animate([{ borderColor: '#ffe2a0', backgroundColor: '#3a2c20' }, {}], { duration: 500, easing: 'ease-out' });
  card.root.querySelector('[data-f=level]')!.animate([{ color: '#fff6dc', transform: still ? 'none' : 'scale(1.4)' }, {}], { duration: 380, easing: 'cubic-bezier(.3, 1.6, .5, 1)' });
}

function setText(el: HTMLElement, text: string) { if (el.textContent !== text) el.textContent = text; }

let drawMini: (() => void) | undefined;
const drawOrders = startOrders(game, () => { save(); refresh(); });

function refresh() {
  const { save } = game;
  setText($('gold'), compact(save.gold));
  stage?.restyle();
  refreshArsenal(game);
  const call = shrineCall(game), shrine = $('open-shrine');
  if (shrine.dataset.v !== call) {
    shrine.dataset.v = call;
    shrine.hidden = !call;
    shrine.innerHTML = call;
    shrine.classList.toggle('go', save.maxStage >= REBIRTH_STAGE);
  }
  const bonds = activeBonds(save.party), bondKey = bonds.map((b) => b.name).join();
  if ($('bonds').dataset.v !== bondKey) {
    $('bonds').dataset.v = bondKey;
    $('bonds').hidden = !bonds.length;
    $('bonds').innerHTML = `Elos do grupo: ${bonds.map((b) => `<span title="${b.text}"><b>${b.name}</b> ${describeMods(b.mods)}</span>`).join('')}`;
  }
  for (const id of HERO_IDS) {
    const card = cards[id], def = HEROES[id], level = save.levels[id];
    refreshPortrait(card, id);
    const locked = level === undefined, inParty = save.party.includes(id);
    card.root.className = `hero${locked ? ' locked' : inParty ? '' : ' out'}`;
    for (const b of [card.level, card.talents, card.party, ...card.slots]) b.hidden = locked;
    card.set('name', locked ? 'Alguém espera' : def.name);
    card.set('level', locked ? '' : `Nível ${level}`);
    card.set('class', locked ? `Alcance a fase ${def.unlockStage} para encontrar.` : className(id, save.talents[id]));
    card.root.querySelector<HTMLButtonElement>('.face')!.disabled = locked;
    if (locked) { card.set('stats', ''); card.shown = undefined; continue; }
    drawSlots(card, id);
    celebrate(card, id, level);
    const { hp, atk } = heroStats(save, id);
    card.set('stats', `Vida ${compact(hp)} · Ataque ${compact(atk)}`);
    const { count, cost } = purchase(id);
    card.set('up', count > 1 ? `Subir ${count} níveis` : 'Subir nível');
    card.set('cost', `${compact(cost)} cinzas`);
    card.level.disabled = save.gold < cost;
    const points = freePoints(save, id);
    const label = `Talentos|${points}`;
    if (card.talents.dataset.v !== label) {
      card.talents.dataset.v = label;
      card.talents.innerHTML = `Talentos${points > 0 ? `<span class="points" title="Pontos livres">${points}</span>` : ''}`;
    }
    setText(card.party, inParty ? 'Dispensar' : save.party.length >= MAX_PARTY ? 'Grupo cheio' : 'Convocar');
    card.party.disabled = inParty ? save.party.length === 1 : save.party.length >= MAX_PARTY;
  }

  drawMini?.();
  drawOrders();
  const { trial } = game.battle, { zone, cycle, step } = placeOf(game);
  setText($('zone'), trial ? TRIALS[trial.id].name : zone.name + (cycle > 1 ? ` · ciclo ${cycle}` : ''));
  $<HTMLButtonElement>('step').disabled = !!trial;
  setText($('step'), trial ? `Provação, grau ${trial.rank}` : `Fase ${save.stage} · ${step === STAGES_PER_ZONE ? 'chefe' : `${step} de ${STAGES_PER_ZONE}`}`);
  const push = $('push');
  const wait = retryMinutes(game);
  setText(push, trial ? 'Desistir da provação' : save.pushing ? 'Parar e juntar cinzas' : wait ? `Avançar já (ou em ${wait} min)` : `Avançar à fase ${save.maxStage}`);
  push.classList.toggle('go', !trial && !save.pushing);
  // Fica à mão enquanto o grupo não volta a avançar.
  const { fall } = game, told = fall && (save.fallen || fall.trial) ? (fall.trial ? `Por que o grupo caiu em <b>${TRIALS[fall.trial.id].name}</b>` : `Por que o grupo caiu na <b>fase ${fall.stage}</b>`) : '';
  if ($('open-fall').dataset.v !== told) { $('open-fall').dataset.v = told; $('open-fall').innerHTML = told; $('open-fall').hidden = !told; }

  const boss = game.battle.enemies.find((e) => e.boss);
  $('boss').hidden = !boss || game.battle.phase === 'victory' || game.battle.phase === 'march';
  if (boss) {
    setText($('boss-name'), boss.name);
    for (const id of ['boss-hp', 'boss-lag']) $(id).style.transform = `scaleX(${boss.hp / boss.maxHp})`;
  }
}

// ---------- Laço principal ----------

let last = Date.now();
let pendingTime = 0;
/** Janela escondida na bandeja: a luta segue, imagem e som param. */
let resting = false;
let shownBattle: Battle | null = null;
let shownPhase: Battle['phase'] | null = null;
let shownZone = '';
let bellRung = game.save.maxStage >= REBIRTH_STAGE;
let trialsCalled = game.save.bestStage >= TRIAL_STAGE;
let shownDanger: (typeof DANGERS)[number] | null = null;

/** A música segue a zona, o chefe da vez e a fogueira do Legado. */
function setMood() {
  const { battle } = game, { zone, cycle } = placeOf(game);
  const boss = (battle.phase === 'march' || battle.phase === 'fight') && battle.enemies.find((e) => e.boss);
  if ($<HTMLDialogElement>('shrine').open) { sound.setScene('fire', 'fire'); return; }
  // A cada ciclo, o mesmo tema desce um semitom.
  sound.setScene(boss ? boss.sprite as ThemeId : zone.scenery, zone.scenery, -((cycle - 1) % 4), !!boss && boss.triggers.some((t) => t.spent && t.trigger.on === 'half'));
}

/** O som de cada botão; os que não estão aqui dão só um toque seco. */
const CLICKS: Record<string, SfxName> = { learn: 'learn', respec: 'salvage', 'g-on': 'wear', 'g-off': 'wear', 'g-best': 'wear', 'g-plus': 'forge', 'g-break': 'salvage' };
/** Segurar Enter repete o clique. Só vale para subir de nível; no resto pularia confirmações. */
document.addEventListener('keydown', (e) => {
  const b = (e.target as Element).closest?.('button');
  if (e.repeat && e.key === 'Enter' && b && !b.classList.contains('level')) e.preventDefault();
}, true);
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest?.('button');
  if (!b) return;
  const name = CLICKS[b.id] ?? (b.classList.contains('level') ? 'level' : b.dataset.l ? 'learn' : 'tick');
  sound.play({ name, gain: name === 'tick' ? 0.6 : 0.8 });
}, true);

function announce(events: GameEvent[]) {
  const { battle } = game;
  let legend = '';
  if (events.some((e) => e.type === 'unlock')) sound.play({ name: 'unlock' });
  for (const e of events) if (e.type === 'unlock') banner(HEROES[e.hero].name, `${HEROES[e.hero].className} oferece a própria lâmina.`);
    else if (e.type === 'loot' && e.item.rarity === LEGENDARY && !e.salvaged) legend = itemName(e.item);
    else if (e.type === 'feat') banner(FEATS[e.feat].name, `Marco ${e.mark} de ${FEATS[e.feat].marks.length}: cinzas +2% para sempre.`);
  if (battle !== shownBattle) {
    shownBattle = battle;
    const { zone } = placeOf(game);
    if (battle.trial) banner(TRIALS[battle.trial.id].name, TRIALS[battle.trial.id].rule);
    else if (zone.name !== shownZone) banner((shownZone = zone.name));
    // Avisa uma única vez, ao pisar na fase pela primeira vez.
    const danger = !battle.trial && game.save.pushing && game.save.stage === game.save.bestStage && battle.phase === 'march' && DANGERS.find((d) => d.stage === game.save.stage);
    if (danger && danger !== shownDanger) { shownDanger = danger; banner(danger.title, danger.text); }
    if (!trialsCalled && game.save.bestStage >= TRIAL_STAGE) { trialsCalled = true; banner('As provações se abrem', 'Os oito chefes esperam no Diário, cada um com uma regra nova.'); }
    if (game.save.stage === REBIRTH_STAGE && !bellRung) { bellRung = true; banner('O sino toca', 'O grupo já pode renascer e guardar o que aprendeu.'); }
  }
  if (battle.phase !== shownPhase) {
    shownPhase = battle.phase;
    if (battle.phase === 'defeat') sound.play({ name: 'defeat' });
    if (battle.phase === 'defeat') {
      const wait = retryMinutes(game);
      banner('As cinzas te chamam', battle.trial ? 'A provação espera. Perder aqui não custa nada.' : wait ? `O grupo recua e tenta de novo em ${RETRY_SECONDS / 60} minutos.` : 'O grupo recua. Fique mais forte e volte a avançar.', true);
      if (!game.save.orders && !MINI) setTimeout(offerOrders, 2800);
    }
    const boss = battle.phase === 'victory' && battle.enemies[0].boss;
    if (boss) setTimeout(() => sound.play({ name: 'triumph', gain: 0.8 }), 1500);
    if (boss && battle.trial) banner('Selo conquistado', `${TRIALS[battle.trial.id].name}, grau ${battle.trial.rank}: ${trialSouls(battle.trial.rank)} almas.`);
    if (legend) banner(legend, boss ? `${battle.enemies[0].name} tombou e deixou um item lendário.` : 'Um item lendário caiu.');
    else if (boss && !battle.trial) banner('Horror silenciado', `${battle.enemies[0].name} tombou.`);
  }
}

function step() {
  const now = Date.now();
  if (halted) { last = now; return; }
  const elapsed = Math.max(0, (now - last) / 1000);
  last = now;
  // Aba suspensa ou computador dormindo: recupera tudo de uma vez.
  if (elapsed > 5) { catchUp(elapsed); return; }
  pendingTime += elapsed;
  const events: GameEvent[] = [];
  while (pendingTime >= TICK) {
    pendingTime -= TICK;
    tick(game);
    events.push(...game.events);
    game.events.length = 0;
  }
  if (!document.hidden && !resting) {
    stage?.handle(events);
    announce(events);
    setMood();
    refresh();
  }
}

// ---------- Ausência ----------

/** Do momento em que o jogador saiu até ele ler o resumo. Ausências seguidas somam numa só. */
let trip: { from: Snapshot; at: number; skipped: number } | null = null;
const startTrip = (at = Date.now()) => { trip ??= { from: snapshot(game), at, skipped: 0 }; };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0]);

function catchUp(seconds: number) {
  startTrip(Date.now() - seconds * 1000);
  trip!.skipped += seconds - advance(game, seconds).seconds;
  refresh();
  if (!document.hidden && !resting) tellTrip();
}

/** Conta o que houve: quanto rendeu, quem chegou, onde o grupo parou e o que espera decisão. */
function tellTrip() {
  const box = $<HTMLDialogElement>('note');
  if (!trip || (box.open && box.dataset.kind !== 'trip')) return;
  const total = (Date.now() - trip.at) / 1000;
  if (total < 60) { trip = null; return; }
  const state = game.save, { gold, stages, items, shards, joined, levels } = changesSince(game, trip.from), fought = total - trip.skipped;
  // Na faixa não cabe uma janela: o resumo passa como aviso.
  if (MINI) { trip = null; banner('O grupo não parou', `${compact(gold)} cinzas em ${duration(fought)}${stages ? `, ${plural(stages, 'fase', 'fases')} adiante` : ''}`); return; }
  const lines = [`O grupo lutou por ${duration(fought)}${trip.skipped > 60 ? ' (o máximo por vez)' : ''} e juntou <b>${compact(gold)} cinzas</b>${stages ? `, avançando ${plural(stages, 'fase', 'fases')}` : ''}${levels ? `${stages ? ' e' : ','} subindo ${plural(levels, 'nível', 'níveis')}` : ''}.`];
  if (items) lines.push(`Encontrou ${plural(items, 'item', 'itens')}${shards > 0 ? ` e guardou ${compact(shards)} fragmentos dos que não ficaram` : ''}.`);
  if (joined.length) lines.push(`<b>${listed(joined.map((id) => HEROES[id].name))}</b> ${joined.length > 1 ? 'chegaram' : 'chegou'} e ${joined.length > 1 ? 'esperam' : 'espera'} ser ${joined.length > 1 ? 'convocados' : 'convocado'}.`);
  const wait = retryMinutes(game);
  if (state.fallen) lines.push(`Caiu na fase ${state.maxStage} e agora junta cinzas na fase ${state.stage}${wait ? '. Vai tentar de novo sozinho' : ', até você mandar avançar'}.`);
  const points = state.party.filter((id) => freePoints(state, id) > 0), better = state.party.filter((id) => SLOTS.some((s) => hasBetter(game, id, s)));
  if (points.length) lines.push(`Talentos por escolher: ${listed(points.map((id) => HEROES[id].name))}.`);
  if (better.length) lines.push(`Há itens melhores para ${listed(better.map((id) => HEROES[id].name))}.`);
  note('Enquanto você descansava', lines.join('<br>'), [
    ...(state.fallen && !wait ? [['Avançar de novo', () => { setPushing(game, true); refresh(); }] as [string, () => void]] : []),
    ...(state.fallen && !state.orders ? [['Ligar as ordens do grupo', () => { setAllOrders(game, true); save(); refresh(); }] as [string, () => void]] : []),
    ...(state.fallen && game.fall ? [['Ver por que caiu', () => showFall()] as [string, () => void]] : []),
    ['Seguir viagem', () => {}],
  ], { kind: 'trip', onClose: () => { trip = null; } });
}

function showFall() {
  if (!game.fall) return;
  const { title, html } = fallReport(game, game.fall);
  note(title, html, [['Entendi', null]], { kind: 'fall' });
}

/** Na primeira derrota, uma vez só: oferece as ordens. */
function offerOrders() {
  if (game.save.orders || halted || document.querySelector('dialog[open]')) return;
  const decide = (on: boolean) => () => { setAllOrders(game, on); save(); refresh(); };
  note('O grupo pode se virar sozinho', `Com as ordens ligadas, ele sobe níveis com as cinzas que junta, repete o último chefe vencido e tenta avançar de novo ${RETRY_SECONDS / 60} minutos depois de cair. Dá para mudar cada uma abaixo da cena.`, [
    ['Eu comando', decide(false)], ['Ligar as ordens', decide(true)],
  ], { onClose: () => { if (!game.save.orders && !halted) decide(false)(); } }); // Esc também é resposta
}

// ---------- Progresso ----------

function save() {
  if (halted) return;
  if (!ownsSave()) { retire(); return; }
  if (!storeSave(game.save, Date.now())) setText($('saved'), 'Este navegador bloqueou o armazenamento: o progresso some ao fechar a página.');
}

/** Troca a partida inteira, sem recarregar a página. */
function replaceGame(next: Save) {
  const fresh = createGame(next);
  Object.assign(game, { save: fresh.save, battle: fresh.battle, fall: undefined, events: [], rest: 0, spent: 0 });
  shownZone = '';
  shownBattle = shownPhase = null;
  bellRung = next.maxStage >= REBIRTH_STAGE;
  trialsCalled = next.bestStage >= TRIAL_STAGE;
  trip = null;
  for (const id of HERO_IDS) cards[id].shown = undefined;
  pendingTime = 0;
  last = Date.now();
}

/** Recomeça de onde um progresso guardado parou. */
function resume(next: Save) {
  const away = next.lastSeen ? (Date.now() - next.lastSeen) / 1000 : 0;
  replaceGame(next);
  if (away > 5) catchUp(away);
  refresh();
}

const pauseScene = (on: boolean) => { stage?.rest(on); sound.rest(on); };

/** Outra aba assumiu: esta para, para uma não gravar por cima da outra. */
function retire() {
  if (halted) return;
  halted = true;
  pauseScene(true);
  note('O jogo está aberto em outra aba', 'Esta aqui parou, para uma não apagar o progresso da outra.', [['Jogar aqui', () => {
    claimSave();
    const { save: now } = loadSave();
    halted = false;
    pauseScene(false);
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close();
    if (now) resume(now);
  }]], { locked: true });
}
addEventListener('storage', (e) => { if (e.key?.endsWith('.dono') && !ownsSave()) retire(); });

const copyName = (c: Copy) => {
  const s = parseSave(c.raw)!, when = c.at ? new Date(c.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'data desconhecida';
  return { title: `Fase ${s.maxStage}${s.rebirths ? `, vida ${s.rebirths + 1}` : ''}`, detail: `${when} · ${c.why === DAILY ? 'cópia automática' : c.why}` };
};
/** Uma cópia antiga volta sem contar o tempo que ficou guardada. */
const restore = (c: Copy) => { replaceGame({ ...parseSave(c.raw)!, lastSeen: 0 }); save(); refresh(); };

/** O progresso guardado não pôde ser lido: nada é gravado até o jogador escolher. */
function askBroken() {
  if (MINI && desktop) { desktop.mode('full'); return; }
  const copies = readCopies().sort((a, b) => reach(b) - reach(a)).slice(0, 3), go = (run: () => void) => () => { halted = false; run(); save(); refresh(); };
  note('Não consegui ler o seu progresso', `O arquivo guardado está danificado ou é de uma versão mais nova do jogo. Ele continua guardado, intacto. ${copies.length ? 'Escolha de onde seguir:' : 'Não há cópia de segurança neste lugar. Se você tem um código de "Levar progresso", comece e cole o código lá.'}`, [
    ...copies.map((c): [string, () => void] => { const n = copyName(c); return [`${n.title} (${n.detail.split(' · ')[0]})`, go(() => restore(c))]; }),
    ['Começar do zero', go(() => {})],
  ], { locked: true });
}

for (const b of document.querySelectorAll<HTMLButtonElement>('#amount button')) {
  b.onclick = () => {
    buyAmount = Number(b.dataset.n);
    for (const o of document.querySelectorAll('#amount button')) o.setAttribute('aria-pressed', String(o === b));
    refresh();
  };
}
document.querySelector<HTMLButtonElement>('#amount button')!.click();

function askRebirth() {
  note('Renascer?', `Fase, níveis, cinzas e talentos voltam ao começo. Você ganha <b>${souls(soulsFor(game.save.maxStage))}</b> para melhorias permanentes.`, [
    ['Ainda não', null],
    ['Renascer', () => {
      if (!rebirth(game)) return;
      bellRung = false;
      shownBattle = game.battle;
      shownPhase = game.battle.phase;
      shownZone = zoneOf(1).zone.name;
      // O renascimento passa à frente de qualquer aviso da vida anterior.
      banners.length = 0;
      clearTimeout(bannerTimer);
      bannerBusy = false;
      sound.play({ name: 'rebirth' });
      const dawn = $('dawn');
      dawn.style.filter = `opacity(${readFeel().flash})`;
      dawn.className = '';
      void dawn.offsetWidth;
      dawn.className = 'show';
      banner('Vhar recomeça', `Vida ${game.save.rebirths + 1}. O fogo lembra.`);
      save();
      refresh();
      // Deixa ver o amanhecer antes de oferecer o Legado.
      $<HTMLDialogElement>('shrine').close();
      setTimeout(() => { if (!document.querySelector('dialog[open]')) visitShrine(); }, 3200);
    }],
  ]);
}
const visitShrine = () => openShrine(game, () => { save(); refresh(); }, askRebirth);

$('open-shrine').onclick = visitShrine;
$('open-fall').onclick = showFall;
$('open-journal').onclick = () => openJournal(game, () => { save(); refresh(); });
const drawSpeaker = () => { $('open-sound').innerHTML = speaker(sound.mix.on); };
drawSpeaker();
$('open-sound').onclick = () => openMixer(sound, drawSpeaker, (q) => stage?.setQuality(q), (f) => stage?.setFeel(f));
$('open-codex').onclick = () => openCodex(game);
$('step').onclick = () => openStages(game, () => { save(); refresh(); });
$('push').onclick = () => { if (game.battle.trial) leaveTrial(game); else setPushing(game, !game.save.pushing); refresh(); };
$('reset').onclick = () => note('Recomeçar do zero?', 'Todos os níveis, talentos, equipamentos, cinzas e o Legado serão apagados. Uma cópia fica em "Cópias de segurança".', [
  ['Manter progresso', null],
  ['Apagar tudo', () => {
    keepCopy(game.save, 'antes de recomeçar', Date.now());
    replaceGame(newSave(Date.now()));
    save();
    refresh();
  }],
]);

$('carry').onclick = () => {
  save();
  note('Levar progresso', 'Copie este código e cole no outro lugar onde você joga, no navegador ou no computador. Para trazer de lá, cole o código de lá aqui.<textarea id="code" rows="4" spellcheck="false" aria-label="Código do progresso"></textarea><span id="code-why" role="status"></span>', [['Fechar', null]]);
  const box = $<HTMLTextAreaElement>('code'), row = $('note').querySelector('.row')!, own = encodeSave(game.save);
  box.value = own;
  const add = (label: string, run: () => void) => { const b = document.createElement('button'); b.textContent = label; b.onclick = run; row.append(b); return b; };
  add('Copiar', () => {
    box.value = own;
    box.select();
    const done = () => setText($('code-why'), 'Copiado.'), fail = () => document.execCommand('copy') ? done() : setText($('code-why'), 'Não consegui copiar sozinho. O código está selecionado: use Ctrl+C.');
    if (navigator.clipboard) navigator.clipboard.writeText(own).then(done, fail); else fail();
  });
  const use = add('Usar o código colado', () => {
    const next = decodeSave(box.value);
    if (!next || box.value.trim() === own) { setText($('code-why'), next ? 'Este já é o seu progresso atual.' : 'Este código não é válido. Copie ele inteiro.'); return; }
    if (use.dataset.sure !== box.value) {
      use.dataset.sure = box.value;
      use.textContent = 'Confirmar troca';
      setText($('code-why'), `O código está na fase ${next.maxStage}. O progresso daqui, na fase ${game.save.maxStage}, será substituído.`);
      return;
    }
    keepCopy(game.save, 'antes de trocar o progresso', Date.now());
    $<HTMLDialogElement>('note').close();
    replaceGame({ ...next, lastSeen: 0 });
    save();
    refresh();
  });
};

$('copies').onclick = () => {
  const copies = readCopies();
  note('Cópias de segurança', `O jogo guarda até cinco cópias neste lugar: uma automática a cada 12 horas e outra sempre que o progresso é trocado ou apagado.${copies.length ? '' : '<br>Ainda não há nenhuma.'}<ul class="copies">${copies.map((c, i) => { const n = copyName(c); return `<li><span>${n.title}<small>${n.detail}</small></span><button type="button" data-copy="${i}">Restaurar</button></li>`; }).join('')}</ul>`, [['Fechar', null]]);
  for (const b of $('note').querySelectorAll<HTMLButtonElement>('[data-copy]')) b.onclick = () => {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Confirmar'; return; }
    keepCopy(game.save, 'antes de restaurar', Date.now());
    $<HTMLDialogElement>('note').close();
    restore(copies[Number(b.dataset.copy)]);
  };
};

if (desktop) {
  setText($('saved'), 'O progresso fica salvo neste computador.');
  $('to-mini').hidden = false;
  $('to-mini').onclick = () => { save(); desktop!.mode('mini'); };
  desktop.onRest((on) => { resting = on; pauseScene(on || halted); if (on) { save(); startTrip(); } else { step(); tellTrip(); } });
}
if (MINI) drawMini = startMini(game, sound, () => { save(); refresh(); });

if (stored.broken) askBroken();
else if (stored.save) {
  keepCopy(stored.save, DAILY, Date.now());
  const away = game.save.lastSeen ? (Date.now() - game.save.lastSeen) / 1000 : 0;
  if (away > 5) catchUp(away);
}
refresh();
last = Date.now();
setInterval(() => { if (!halted) keepCopy(game.save, DAILY, Date.now()); }, 3600_000);
setInterval(step, 100);
setInterval(save, 10_000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); startTrip(); } else { step(); tellTrip(); } });

const fonts = import.meta.env.MODE === 'desktop' ? import('./fonts') : Promise.resolve();
fonts.then(() => Stage.create($('stage'), game)).then((s) => { stage = s; if (MINI) s.setMini(); s.rest(resting || halted); s.onCue = sound.play; s.setQuality(readQuality()); s.setFeel(readFeel()); }, (error) => {
  console.error(error);
  banner('Sem imagem', 'Este navegador não oferece WebGL. O grupo segue lutando mesmo assim.');
});
