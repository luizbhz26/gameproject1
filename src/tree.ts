// Janela de talentos de um herói.
import { ASCENSION_LEVEL, HEROES, HERO_IDS, MOD_LABELS, OATH_LEVEL, type HeroId, type Mods, type Path, type PathId, type TalentNode } from './data';
import { describeMods, describeSkill, describeTrigger } from './describe';
import { allNodes, ascended, chosenPath, className, followPath, heroStats, freePoints, learnTalent, resetTalents, spentPoints, talentBlock, type Game } from './engine';
import { compact } from './format';
import { PATH_ROLES, PATH_STORIES } from './lore';

const ranks = (node: TalentNode, rank: number) => (node.ranks > 99 ? `${rank}` : `${rank}/${node.ranks}`);

const kind = (node: TalentNode) => (node.fork ? 'Dogma: escolha só um' : node.skill ? 'Habilidade' : node.trigger ? 'Técnica automática' : 'Passivo');

function detail(game: Game, id: HeroId, node: TalentNode): string {
  const rank = game.save.talents[id]?.[node.id] ?? 0;
  const block = talentBlock(game.save, id, node.id);
  // Quantos pontos cabem de uma vez neste talento.
  const fill = Math.min(node.ranks - rank, freePoints(game.save, id));
  const parts: string[] = [];
  if (node.skill) parts.push(`${describeSkill(node.skill)} Recarga: ${node.skill.cooldown.toLocaleString('pt-BR')}s.`);
  if (node.trigger) parts.push(describeTrigger(node.trigger));
  if (node.mods && Object.keys(node.mods).length) parts.push(rank && node.ranks > 1 ? `Agora: ${describeMods(node.mods, rank)}.${rank < node.ranks ? ` Próximo: ${describeMods(node.mods, rank + 1)}.` : ''}` : `Passivo: ${describeMods(node.mods)}.`);
  return `<div><h3>${node.name}</h3><p class="kind">${kind(node)}</p><p>${parts.join('<br>')}</p>${block ? `<p class="why">${block}</p>` : ''}</div>
    <div class="acts"><button type="button" class="go" id="learn" ${block ? 'disabled' : ''}>Aprender</button>${!block && fill > 1 ? `<button type="button" id="learn-all">Pôr ${fill} pontos</button>` : ''}</div>`;
}

export function openTree(game: Game, id: HeroId, changed: () => void) {
  const box = document.getElementById('tree') as HTMLDialogElement;
  let def = HEROES[id];
  const suggest = () => allNodes(id).find((n) => !talentBlock(game.save, id, n.id)) ?? def.trunk[0];
  let selected = suggest();

  const branch = (title: string, lore: string, nodes: TalentNode[], state = '', more = '', head = '') => `<section class="branch ${state}"><h3>${title}</h3>${head}<p class="lore">${lore}</p><div class="chain">${buttons(nodes)}</div>${more}</section>`;
  const buttons = (nodes: TalentNode[]) => nodes.map((n) => {
    const rank = game.save.talents[id]?.[n.id] ?? 0;
    const cls = ['node', n.skill && 'active', n.trigger && !n.fork && 'auto', n.fork && 'fork', rank && 'has', !talentBlock(game.save, id, n.id) && 'ready'].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" id="n-${n.id}" data-n="${n.id}" aria-pressed="${n === selected}">${n.name}<span>${ranks(n, rank)}</span></button>`;
  }).join('');
  const crown = (p: Path, talents: Parameters<typeof ascended>[1]) => `<div class="rise ${ascended(p, talents) ? 'risen' : ''}"><h4>Ascensão: ${p.rise.className}</h4><p class="lore">${p.rise.lore} <small>Pede um dogma e nível ${ASCENSION_LEVEL}.</small></p><div class="chain">${buttons(p.rise.nodes)}</div></div>`;

  const guide = (p: Path, sworn?: Path) => {
    const plan = game.save.plan[id], on = !!plan && chosenPath(id, plan) === p;
    return `<p class="role">${PATH_ROLES[id][p.id]}</p>${sworn && sworn !== p ? '' : `<button type="button" class="follow" id="p-${p.id}" data-p="${p.id}" aria-pressed="${on}">${on ? 'Seguindo · parar' : 'Seguir este caminho'}</button>`}`;
  };

  function render(focus?: string) {
    const { save } = game;
    const talents = save.talents[id], sworn = chosenPath(id, talents), points = freePoints(save, id);
    const stats = heroStats(save, id);
    const extra = (Object.keys(MOD_LABELS) as (keyof Mods)[]).filter((k) => stats.mods[k] > 0 && k !== 'hp' && k !== 'atk').map((k) => describeMods({ [k]: stats.mods[k] }));
    const scroll = box.scrollTop;
    box.innerHTML = `<div class="tree-head"><h2 id="tree-name">${def.name}<small>${className(id, talents)}</small></h2>
        <p class="purse"><b>${points}</b> ${points === 1 ? 'ponto' : 'pontos'}</p><button type="button" id="tree-close">Fechar</button></div>
      <div class="tabs" role="group" aria-label="Herói">${HERO_IDS.filter((h) => save.levels[h] !== undefined).map((h) => `<button type="button" id="w-${h}" data-h="${h}" aria-pressed="${h === id}">${HEROES[h].name}${freePoints(save, h) > 0 ? `<span class="points" title="Pontos livres">${freePoints(save, h)}</span>` : ''}</button>`).join('')}</div>
      <p class="lore attrs">${(ascended(sworn, talents) ? sworn!.rise : sworn ?? def).lore}</p>
      <p class="attrs">Vida ${compact(stats.hp)} · Ataque ${compact(stats.atk)} · ${extra.join(' · ')}</p>
      <p class="attrs">Ao <b>seguir um caminho</b>, os pontos de agora e os próximos são gastos sozinhos, na ordem que mais rende. Dá para parar quando quiser.</p>
      <div class="branches">${branch(def.className, `${def.trait.name}. ${describeTrigger(def.trait)}`, def.trunk, 'trunk')}${def.paths.map((p) =>
        branch(p.className, sworn === p ? PATH_STORIES[id][p.id] : sworn ? `Caminho fechado: jurou ser ${sworn.className}.` : `${PATH_STORIES[id][p.id]} Juramento no nível ${OATH_LEVEL}.`, p.nodes, sworn ? (sworn === p ? 'sworn' : 'shut') : '', crown(p, talents), guide(p, sworn))).join('')}</div>
      <div class="detail" aria-live="polite">${detail(game, id, selected)}</div>
      <h3 style="margin-top:16px">Habilidades em uso</h3>
      <ul class="skills">${stats.skills.map((s) => `<li><b>${s.name}</b>: ${describeSkill(s)}</li>`).join('')}${stats.triggers.map((t) => `<li><b>${t.name}</b> (automática). ${describeTrigger(t)}</li>`).join('')}</ul>
      <div class="row"><button type="button" id="respec" ${spentPoints(talents) ? '' : 'disabled'}>Devolver todos os pontos (grátis)</button></div>`;
    box.scrollTop = scroll;
    for (const b of box.querySelectorAll<HTMLButtonElement>('.node')) {
      b.onclick = () => { selected = allNodes(id).find((n) => n.id === b.dataset.n)!; render(b.id); };
    }
    for (const b of box.querySelectorAll<HTMLButtonElement>('[data-p]')) b.onclick = () => { followPath(game, id, b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.p as PathId); changed(); selected = suggest(); render(b.id); };
    document.getElementById('tree-close')!.onclick = () => box.close();
    document.getElementById('learn')!.onclick = () => { if (learnTalent(game, id, selected.id)) { changed(); render('learn'); } };
    const all = document.getElementById('learn-all');
    if (all) all.onclick = () => { while (learnTalent(game, id, selected.id)); changed(); render('learn'); };
    for (const b of box.querySelectorAll<HTMLButtonElement>('[data-h]')) b.onclick = () => { id = b.dataset.h as HeroId; def = HEROES[id]; selected = suggest(); render(b.id); box.scrollTop = 0; };
    box.querySelector('.tabs [aria-pressed=true]')!.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.getElementById('respec')!.onclick = () => { resetTalents(game, id); changed(); render(); };
    if (focus) {
      const el = document.getElementById(focus) as HTMLButtonElement;
      (el.disabled ? document.getElementById(`n-${selected.id}`)! : el).focus({ preventScroll: true });
    }
  }
  render();
  box.showModal();
}
