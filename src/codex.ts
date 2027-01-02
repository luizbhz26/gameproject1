// Códice: as histórias de heróis, inimigos e chefes, reveladas conforme o progresso.
import { heroLook } from './art/dress';
import { lookFor, type Look } from './art/figures';
import { drawPortrait } from './art/portrait';
import { portraitScene, zoneBackdrop } from './art/scenery';
import { BALANCE, ELITES, ENEMIES, HEROES, HERO_IDS, STAGES_PER_ZONE, ZONES, type EnemyId, type HeroId, type Skill } from './data';
import { describeMods, describeSkill, describeTrigger } from './describe';
import { className, type Game } from './engine';
import { BONDS, BOSS_STORIES, CHAPTER_LEVELS, ENEMY_STORIES, HERO_STORIES, WORLD, firstSeen } from './lore';

type Tab = 'heroes' | 'enemies' | 'bosses' | 'dangers';
const TABS: [Tab, string][] = [['heroes', 'Heróis'], ['enemies', 'Inimigos'], ['bosses', 'Chefes'], ['dangers', 'Perigos']];

interface Entry { id: string; name: string; known: boolean; hint: string; look: () => Look; body: () => string }

const skillLine = (s: Skill) => `<li><b>${s.name}</b>: ${describeSkill(s, true)}</li>`;

function entries(game: Game, tab: Tab): Entry[] {
  const { save } = game;
  if (tab === 'heroes') return HERO_IDS.map((id) => {
    const def = HEROES[id], story = HERO_STORIES[id], level = save.levels[id] && Math.max(save.levels[id], save.memories[id] ?? 0);
    return {
      id, name: def.name, known: level !== undefined, hint: `Alcance a fase ${def.unlockStage} para encontrar.`, look: () => heroLook(save, id),
      body: () => `<p class="kind">${className(id, save.talents[id])} · ${story.origin}</p><h4>${story.title}</h4><p class="lore">${def.lore}</p>
        ${story.chapters.map(([title, text], i) => (level! >= CHAPTER_LEVELS[i]
          ? `<section><h4>${title}</h4><p>${text}</p></section>`
          : `<section class="sealed"><h4>Memória selada</h4><p>${def.name} ainda não fala disso. Nível ${CHAPTER_LEVELS[i]}.</p></section>`)).join('')}
        <h4>Elos</h4><ul class="skills">${BONDS.filter((b) => b.heroes.includes(id)).map((b) => {
          const other = b.heroes.find((h) => h !== id)!;
          return save.levels[other] === undefined ? '<li>Um elo com alguém que ainda não chegou.</li>'
            : `<li><b>${b.name}</b>, com ${HEROES[other].name}. ${b.text} <span class="gain">Grupo: ${describeMods(b.mods)}.</span></li>`;
        }).join('')}</ul>`,
    };
  });
  if (tab === 'enemies') return (Object.keys(ENEMIES) as EnemyId[]).sort((a, b) => firstSeen(a) - firstSeen(b)).map((id) => {
    const def = ENEMIES[id], stage = firstSeen(id), zone = ZONES[Math.floor((stage - 1) / STAGES_PER_ZONE)];
    const cycle2 = ZONES.length * STAGES_PER_ZONE + 1;
    return {
      id, name: def.name, known: save.bestStage >= stage, hint: `Vive em ${zone.name}, a partir da fase ${stage}.`, look: () => lookFor(id),
      body: () => `<p class="kind">${zone.name}${zone.heavy === id ? ' · inimigo pesado' : ''}</p><p>${ENEMY_STORIES[id]}</p>
        <ul class="skills">${def.skill ? skillLine(def.skill) : ''}${def.veteran ? (save.bestStage >= cycle2 ? skillLine(def.veteran) : '<li>Aprenderá algo novo no segundo ciclo.</li>') : ''}</ul>`,
    };
  });
  return ZONES.map(({ boss, name }, i) => {
    const stage = (i + 1) * STAGES_PER_ZONE, [before, after] = BOSS_STORIES[boss.sprite];
    return {
      id: boss.sprite, name: boss.name, known: save.bestStage >= stage, hint: `Espera no fim de ${name}, na fase ${stage}.`, look: () => lookFor(boss.sprite),
      body: () => `<p class="kind">${name} · fase ${stage}</p><p>${before}</p>
        ${save.bestStage > stage ? `<section><h4>Depois da queda</h4><p>${after}</p></section>` : '<section class="sealed"><h4>Memória selada</h4><p>Derrote este chefe para saber o resto.</p></section>'}
        <ul class="skills">${boss.skills.map(skillLine).join('')}<li><b>${boss.wrath.name}</b> (segunda fase, a partir da fase ${BALANCE.wrathStage}). ${describeTrigger(boss.wrath, true)}</li></ul>`,
    };
  });
}

/** Avisos de que o jogo ficou mais perigoso, na ordem em que acontecem. */
export const DANGERS: { stage: number; title: string; text: string }[] = [
  { stage: 6, title: 'Inimigos pesados', text: 'Na segunda metade de cada zona surge um inimigo maior, com golpe próprio.' },
  { stage: BALANCE.eliteStage, title: 'Elites', text: 'Alguns inimigos aparecem com um dom, e a chance cresce a cada fase. São mais fortes e deixam itens melhores.' },
  { stage: BALANCE.wrathStage, title: 'Segunda fase', text: 'Chefes se enfurecem ao cair à metade da vida.' },
  { stage: ZONES.length * STAGES_PER_ZONE + 1, title: 'Segundo ciclo', text: 'Vhar recomeça mais fundo: inimigos comuns e chefes ganham uma habilidade nova. As provações se abrem no Diário.' },
  { stage: BALANCE.twinEliteStage, title: 'Elites em dupla', text: 'Quando um elite aparece, traz outro consigo.' },
].sort((a, b) => a.stage - b.stage);

const box = () => document.getElementById('codex') as HTMLDialogElement;

export function openCodex(game: Game, hero?: HeroId) {
  let tab: Tab = 'heroes';
  let picked: string = hero ?? game.save.party[0];

  function dangers(): string {
    const { bestStage: maxStage } = game.save;
    return `<p>Os inimigos ficam mais fortes a cada fase, e a subida é um pouco mais íngreme a cada zona. Além disso, novos perigos surgem pelo caminho.</p>
      <ul class="dangers">${DANGERS.map((d) => `<li class="${maxStage >= d.stage ? 'met' : ''}"><b>Fase ${d.stage}</b><div><h4>${d.title}</h4><p>${d.text}</p></div></li>`).join('')}</ul>
      ${maxStage >= BALANCE.eliteStage ? `<h3>Dons dos elites</h3><ul class="skills">${Object.values(ELITES).map((e) => `<li><b style="color:#${e.color.toString(16).padStart(6, '0')}">${e.name}</b>: ${e.text}</li>`).join('')}</ul>` : ''}`;
  }

  function render(focus = '') {
    const el = box(), list = tab === 'dangers' ? [] : entries(game, tab);
    const entry = list.find((e) => e.id === picked && e.known) ?? list.find((e) => e.known);
    el.innerHTML = `<div class="tree-head"><div><h2 id="codex-name">Códice de Vhar</h2></div><button type="button" id="codex-close">Fechar</button></div>
      <div class="tabs" role="group" aria-label="Seção">${TABS.map(([id, name]) => `<button type="button" id="c-${id}" data-t="${id}" aria-pressed="${id === tab}">${name}</button>`).join('')}</div>
      ${tab === 'dangers' ? dangers() : `<p class="lore world">${WORLD}</p><div class="codex">
        <div class="index">${list.map((e) => `<button type="button" id="x-${e.id}" data-x="${e.id}" ${e.known ? '' : 'disabled'} aria-pressed="${e === entry}"><canvas aria-hidden="true"></canvas><span>${e.known ? e.name : '???'}<small>${e.known ? '' : e.hint}</small></span></button>`).join('')}</div>
        <article>${entry ? `<canvas aria-hidden="true"></canvas><div class="page"><h3>${entry.name}</h3>${entry.body()}</div>` : `<p class="lore">Nada foi escrito ainda.</p>`}</article></div>`}`;
    for (const e of list) {
      const canvas = el.querySelector<HTMLCanvasElement>(`#x-${e.id} canvas`)!;
      drawPortrait(canvas, e.look(), e.known ? backdropFor(tab, e.id) : undefined);
    }
    if (entry) drawPortrait(el.querySelector<HTMLCanvasElement>('article > canvas')!, entry.look(), backdropFor(tab, entry.id));
    document.getElementById('codex-close')!.onclick = () => el.close();
    for (const b of el.querySelectorAll<HTMLElement>('[data-t]')) b.onclick = () => { tab = b.dataset.t as Tab; render(b.id); el.scrollTop = 0; };
    for (const b of el.querySelectorAll<HTMLElement>('[data-x]')) b.onclick = () => {
      picked = b.dataset.x!;
      render(b.id);
      el.querySelector('article')!.scrollIntoView({ block: innerWidth < 680 ? 'start' : 'nearest' });
    };
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }
  render();
  box().showModal();
  box().scrollTop = 0;
}

function backdropFor(tab: Tab, id: string): HTMLCanvasElement {
  if (tab === 'heroes') return portraitScene(id as HeroId);
  const zone = ZONES.find((z) => z.boss.sprite === id || z.heavy === id || z.enemies.includes(id as EnemyId))!;
  return zoneBackdrop(zone.scenery);
}
