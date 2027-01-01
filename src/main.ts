import './style.css';
import { hasBetter, itemFace, openArsenal, openStages, refreshArsenal } from './arsenal';
import { heroLook, lookKey } from './art/dress';
import { drawPortrait } from './art/portrait';
import { portraitScene } from './art/scenery';
import type { SfxName } from './audio/samples';
import { Sound } from './audio/sound';
import type { ThemeId } from './audio/score';
import { openMixer, readQuality, speaker } from './mixer';
import { DANGERS, openCodex } from './codex';
import { HEROES, HERO_IDS, MAX_PARTY, STAGES_PER_ZONE, type HeroId } from './data';
import {
  TICK, advance, className, createGame, heroStats, freePoints, levelCost, levelUp, maxAffordable, newSave, rebirth, setPushing, tick, toggleParty, zoneOf,
  type Battle, type Game, type GameEvent,
} from './engine';
import { describeMods } from './describe';
import { compact, duration } from './format';
import { LEGENDARY, RARITIES, SLOTS, SLOT_NAMES, itemName } from './gear';
import { REBIRTH_STAGE, soulsFor } from './legacy';
import { activeBonds } from './lore';
import { backupSave, decodeSave, encodeSave, loadSave, storeSave } from './save';
import { MINI, desktop, startMini } from './mini';
import { openShrine, shrineCall, souls } from './shrine';
import { openTree } from './tree';
import { Stage } from './view/stage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const game: Game = createGame(loadSave(Date.now()));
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

function note(title: string, text: string, actions: [string, (() => void) | null][]) {
  const box = $<HTMLDialogElement>('note');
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

interface Card { root: HTMLElement; portrait: string; set: (name: string, text: string) => void; level: HTMLButtonElement; talents: HTMLButtonElement; slots: HTMLButtonElement[]; party: HTMLButtonElement }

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

function setText(el: HTMLElement, text: string) { if (el.textContent !== text) el.textContent = text; }

let drawMini: (() => void) | undefined;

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
    if (locked) { card.set('stats', ''); continue; }
    drawSlots(card, id);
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
  const { zone, cycle, step } = zoneOf(save.stage);
  setText($('zone'), zone.name + (cycle > 1 ? ` · ciclo ${cycle}` : ''));
  setText($('step'), `Fase ${save.stage} · ${step === STAGES_PER_ZONE ? 'chefe' : `${step} de ${STAGES_PER_ZONE}`}`);
  const push = $('push');
  setText(push, save.pushing ? 'Parar e juntar cinzas' : `Avançar à fase ${save.maxStage}`);
  push.classList.toggle('go', !save.pushing);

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
let shownDanger: (typeof DANGERS)[number] | null = null;

/** A música segue a zona, o chefe da vez e a fogueira do Legado. */
function setMood() {
  const { battle, save } = game, { zone, cycle } = zoneOf(save.stage);
  const boss = (battle.phase === 'march' || battle.phase === 'fight') && battle.enemies.find((e) => e.boss);
  if ($<HTMLDialogElement>('shrine').open) { sound.setScene('fire', 'fire'); return; }
  // A cada ciclo, o mesmo tema desce um semitom.
  sound.setScene(boss ? boss.sprite as ThemeId : zone.scenery, zone.scenery, -((cycle - 1) % 4), !!boss && boss.triggers.some((t) => t.spent && t.trigger.on === 'half'));
}

/** O som de cada botão; os que não estão aqui dão só um toque seco. */
const CLICKS: Record<string, SfxName> = { learn: 'learn', respec: 'salvage', 'g-on': 'wear', 'g-off': 'wear', 'g-best': 'wear', 'g-plus': 'forge', 'g-break': 'salvage' };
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
  if (battle !== shownBattle) {
    shownBattle = battle;
    const { zone } = zoneOf(game.save.stage);
    if (zone.name !== shownZone) banner((shownZone = zone.name));
    // Avisa uma única vez, ao pisar na fase pela primeira vez.
    const danger = game.save.pushing && game.save.stage === game.save.bestStage && battle.phase === 'march' && DANGERS.find((d) => d.stage === game.save.stage);
    if (danger && danger !== shownDanger) { shownDanger = danger; banner(danger.title, danger.text); }
    if (game.save.stage === REBIRTH_STAGE && !bellRung) { bellRung = true; banner('O sino toca', 'O grupo já pode renascer e guardar o que aprendeu.'); }
  }
  if (battle.phase !== shownPhase) {
    shownPhase = battle.phase;
    if (battle.phase === 'defeat') sound.play({ name: 'defeat' });
    if (battle.phase === 'defeat') banner('As cinzas te chamam', 'O grupo recua. Fique mais forte e volte a avançar.', true);
    const boss = battle.phase === 'victory' && battle.enemies[0].boss;
    if (boss) setTimeout(() => sound.play({ name: 'triumph', gain: 0.8 }), 1500);
    if (legend) banner(legend, boss ? `${battle.enemies[0].name} tombou e deixou um item lendário.` : 'Um item lendário caiu.');
    else if (boss) banner('Horror silenciado', `${battle.enemies[0].name} tombou.`);
  }
}

function step() {
  const now = Date.now();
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

function catchUp(seconds: number) {
  const result = advance(game, seconds);
  refresh();
  if (seconds < 60) return;
  // Na faixa não cabe uma janela: o resumo passa como aviso.
  if (MINI) { banner('O grupo não parou', `${compact(result.gold)} cinzas em ${duration(result.seconds)}`); return; }
  const capped = seconds > result.seconds + 60 ? ` (o limite é ${duration(result.seconds)})` : '';
  note('Enquanto você descansava', `O grupo lutou por ${duration(result.seconds)}${capped} e juntou <b>${compact(result.gold)} cinzas</b>${result.stages ? `, avançando ${result.stages} ${result.stages === 1 ? 'fase' : 'fases'}` : ''}.${result.items ? ` Encontrou ${result.items} ${result.items === 1 ? 'item' : 'itens'}${result.shards ? ` e guardou ${compact(result.shards)} fragmentos dos que não couberam` : ''}.` : ''}`, [['Seguir viagem', () => {}]]);
}

function save() {
  if (!storeSave(game.save, Date.now())) setText($('saved'), 'Este navegador bloqueou o armazenamento: o progresso some ao fechar a página.');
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
const drawSpeaker = () => { $('open-sound').innerHTML = speaker(sound.mix.on); };
drawSpeaker();
$('open-sound').onclick = () => openMixer(sound, drawSpeaker, (q) => stage?.setQuality(q));
$('open-codex').onclick = () => openCodex(game);
$('step').onclick = () => openStages(game, () => { save(); refresh(); });
$('push').onclick = () => { setPushing(game, !game.save.pushing); refresh(); };
$('reset').onclick = () => note('Recomeçar do zero?', 'Todos os níveis, talentos, equipamentos, cinzas e o Legado serão apagados. Não há como desfazer.', [
  ['Manter progresso', null],
  ['Apagar tudo', () => {
    const fresh = createGame(newSave(Date.now()));
    Object.assign(game, { save: fresh.save, battle: fresh.battle, events: [] });
    shownZone = '';
    bellRung = false;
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
    backupSave();
    const fresh = createGame(next);
    Object.assign(game, { save: fresh.save, battle: fresh.battle, events: [] });
    shownZone = '';
    bellRung = next.maxStage >= REBIRTH_STAGE;
    $<HTMLDialogElement>('note').close();
    save();
    refresh();
  });
};

if (desktop) {
  setText($('saved'), 'O progresso fica salvo neste computador.');
  $('to-mini').hidden = false;
  $('to-mini').onclick = () => { save(); desktop!.mode('mini'); };
  desktop.onRest((on) => { resting = on; stage?.rest(on); sound.rest(on); if (on) save(); });
}
if (MINI) drawMini = startMini(game, sound, () => { save(); refresh(); });

const away = game.save.lastSeen ? (Date.now() - game.save.lastSeen) / 1000 : 0;
if (away > 5) catchUp(away);
refresh();
last = Date.now();
setInterval(step, 100);
setInterval(save, 10_000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

const fonts = import.meta.env.MODE === 'desktop' ? import('./fonts') : Promise.resolve();
fonts.then(() => Stage.create($('stage'), game)).then((s) => { stage = s; if (MINI) s.setMini(); s.rest(resting); s.onCue = sound.play; s.setQuality(readQuality()); }, (error) => {
  console.error(error);
  banner('Sem imagem', 'Este navegador não oferece WebGL. O grupo segue lutando mesmo assim.');
});
