import './style.css';
import { FOES, BUILDS, BUILD_IDS, GOAL_KM, JOBS, MOLOTOV_COST, RES, RES_NAME, SKIES, TASKS, TASK_IDS, TRAITS, WEAPONS, beds, buildCost, fenceMax, upgradeCost, type Build, type Res, type Stock, type Task, type WeaponDef } from './data';
import type { Ev } from './battle';
import {
  markFoe, GOALS, PACKED, RAID_EVERY, WARN, answer, armAll, away, bagCap, bagUsed, brew, build, can, catchUp, claim, cured, damage, defenders, depart, dismiss, equip, fed, gift, giftCost, limit, maxHp, mealSize, newGame, partyOf,
  rates, recall, repair, repairCost, replan, scrap, scrapValue, setAlarm, setTask, stance, throwFire, tick, trade, upgrade, whyNot, xpNeed, type Orders, type Packed, type State,
} from './engine';
import type { Person, Stage as Stretch, Weapon } from './gen';
import { bust, personSprite } from './art/figures';
import { play, setVolume, wake } from './audio';
import { resIcon } from './icons';
import { morph } from './morph';
import { decode, encode, load, store } from './save';
import { Stage, type Mode } from './view';

const $ = (id: string) => document.getElementById(id)!;
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => { const x = Math.floor(v + 1e-6); return x >= 1e5 ? `${Math.floor(x / 1000)} mil` : x.toLocaleString('pt-BR'); };
const clock = (sec: number) => { const t = Math.max(0, Math.ceil(sec)); return t >= 3600 ? `${Math.floor(t / 3600)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}min` : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const store2 = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* segue sem lembrar */ } } };

const AWAY_MAX = 8 * 3600;
const saved = load();
let s: State = saved?.state ?? newGame((Math.random() * 2 ** 31) | 0);
let last = saved ? Math.min(saved.at, Date.now()) : Date.now();
let mode: Mode = 'estrada', tab: 'gente' | 'obras' | 'vizinhos' | 'diario' = 'gente', open: number | null = null, sure = '', paused = false;
let notes: { text: string; tone: string; until: number }[] = [];
const stage = new Stage($('stage') as HTMLCanvasElement, $('lens') as HTMLCanvasElement);
/** Ritmo do relógio com o jogo aberto. */
let pace = store2.get('cerca-viva.ritmo') === '2' ? 2 : 1;
let volume = Number(store2.get('cerca-viva.som') ?? 0.6); setVolume(volume);

// ---------- Peças de interface ----------

const bar = (v: number, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></div>`;
const amounts = (c: Partial<Stock>, check = true) => RES.filter((r) => c[r]).map((r) => `<span class="res ${check && s.res[r] < c[r]! ? 'low' : ''}">${resIcon(r)}<b>${n(c[r]!)}</b></span>`).join(' ');
const btn = (act: string, label: string, cls = '', off = false, title = '') => `<button data-do="${act}" class="${cls}" ${off ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${label}</button>`;
const faces = new Map<string, string>();
const face = (p: Person) => { const k = `${p.seed}${p.job}`; let u = faces.get(k); if (!u) { u = bust(personSprite(p.seed, p.job, null), '#0e6644').toDataURL(); faces.set(k, u); } return u; };
const gunName = (w: Weapon | null) => (w ? `${WEAPONS[w.type].name} nv ${w.tier}` : 'Mãos vazias');
const gunText = (w: Weapon) => { const d: WeaponDef = WEAPONS[w.type]; return `${(d.dmg * 1.16 ** (w.tier - 1)).toFixed(0)} de dano a cada ${d.cd.toLocaleString('pt-BR')} s${d.ammo ? ', usa munição' : ''}${d.hits ? `, acerta até ${d.hits}` : ''}`; };

function stock(): string {
  const rate = rates(s), cap = limit(s);
  return RES.map((r) => { const v = rate[r]; return `<span class="res ${r === 'comida' && s.res[r] < 10 ? 'low' : ''} ${s.res[r] >= cap ? 'full' : ''}" title="${RES_NAME[r]}: cabe ${n(cap)}">${resIcon(r)}<span>${RES_NAME[r]} <b>${n(s.res[r])}</b>${Math.abs(v) >= 0.05 ? ` <small>${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}/min</small>` : ''}</span></span>`; }).join('');
}
function place(): string {
  const t = s.trip;
  if (!t || stage.mode === 'acampamento') return `<div class="plate">Acampamento<small>${stage.mode === 'acampamento' && t ? `Grupo no km ${t.stage.km}` : `Faltam ${Math.max(0, GOAL_KM - s.maxKm)} km para o mar`}</small></div>`;
  if (t.phase === 'back') return `<div class="plate">Voltando<small>${esc(t.why)}</small></div>`;
  const dots = t.stage.nodes.map((_, i) => `<i class="${i < t.node ? 'ok' : i === t.node ? 'now' : ''} ${t.stage.boss && i === t.stage.nodes.length - 2 ? 'boss' : ''}"></i>`).join('');
  return `<div class="plate">${t.camp === null ? `km ${t.stage.km}: ` : ''}${esc(t.stage.name)}<small>${SKIES[t.stage.sky].name}${SKIES[t.stage.sky].text ? `, ${SKIES[t.stage.sky].text}` : ''}</small><div class="track">${dots}</div></div>`;
}
const raidAlert = () => (s.raid.battle ? '<div class="warn red">Invasão na cerca</div>' : s.raid.in < WARN ? `<div class="warn">Invasão em ${clock(s.raid.in)}</div>` : '');

const lootOf = (x: Stretch) => { const sum: Partial<Stock> = {}; for (const k of x.nodes) if (k.kind === 'achado') for (const r of RES) sum[r] = (sum[r] ?? 0) + (k.loot[r] ?? 0); return sum; };
function route(x: Stretch, i: number, on: boolean): string {
  const foes = x.nodes.reduce((a, k) => a + (k.kind === 'horda' ? k.foes.length : 0), 0), loot = lootOf(x), people = x.nodes.some((k) => k.kind === 'gente'), camp = x.nodes.some((k) => k.kind === 'vizinhos');
  const best = RES.filter((r) => loot[r]).sort((a, b) => loot[b]! - loot[a]!).slice(0, 3);
  return `<button class="route ${x.boss ? 'stop' : ''}" data-do="rota:${i}" aria-pressed="${on}"><b>${esc(x.name)}</b><span>${best.map((r) => `<span class="res">${resIcon(r)}${loot[r]}</span>`).join(' ')}</span><small>${x.boss ? 'Chefe no caminho. ' : ''}Cerca de ${foes} inimigos. ${SKIES[x.sky].name}.${people ? ' Alguém por perto.' : ''}${camp ? ' Fumaça de acampamento.' : ''}</small></button>`;
}
function orders(): string {
  const box = (k: keyof Orders, label: string) => `<label><input type="checkbox" data-order="${k}" id="o-${k}" ${s.orders[k] ? 'checked' : ''}>${label}</label>`;
  return `<div class="card"><h2>Ordens do grupo</h2><div class="orders">${box('full', 'Voltar com a mochila cheia')}${box('hurt', 'Voltar com feridos ou sem comida')}${box('again', 'Sair de novo quando todos estiverem bem')}${box('fire', 'Usar molotov contra quatro ou mais')}</div>
  <label class="row"><span class="grow">Caminho preferido</span><select id="o-route" data-order="route" data-v="${s.orders.route}" style="width:auto"><option value="falta">O que mais falta</option><option value="rica">Mais achados</option><option value="segura">Menos inimigos</option></select></label></div>`;
}
function road(): string {
  const t = s.trip;
  if (!t) {
    const team = partyOf(s), km = Math.min(s.start, s.maxKm + 1), blocked = s.raid.battle ? 'Espere a invasão acabar.' : !team.length ? 'Ponha alguém na tarefa Busca.' : team.every((p) => p.hurt) ? 'O grupo inteiro está ferido.' : '';
    const meal = mealSize(s), trips = meal ? Math.floor(s.pack.comida / meal) : 0;
    const word: Record<Packed, string> = { comida: `dá para ${trips} km`, municao: 'um por tiro', remedio: 'usado em quem está mal', molotov: 'queima um bando' };
    return `<div class="card"><div class="row"><div class="grow"><h2>Preparar a busca</h2><p class="dim">${team.length ? team.map((p) => `${esc(p.name)}${p.hurt ? ` (ferimento, ${clock(p.hurt)})` : p.hp < 0.9 ? ` (${Math.round(p.hp * 100)}% de vida)` : ''}`).join(', ') : 'Ninguém escalado'}</p></div>${btn('sair', 'Sair para a estrada', 'go', !!blocked)}</div>${blocked ? `<p class="ruim">${blocked}</p>` : Math.min(s.pack.municao, s.res.municao) < 10 && team.some((p) => p.weapon && WEAPONS[p.weapon.type].ammo) ? '<p class="ruim">Quase sem munição: armas de fogo viram porrete. Troque por armas de mão ou ponha alguém na oficina.</p>' : ''}
    <div class="packs"><div><span>Sair do km</span><div class="step">${btn('km:-1', '−', '', km <= 1, 'Mais perto')}<b>${km}</b>${btn('km:1', '+', '', km > s.maxKm, 'Mais longe')}</div><small>${km > s.maxKm ? 'trecho novo' : 'trecho conhecido'}</small></div>
    ${PACKED.map((r) => `<div><span>${resIcon(r)} ${RES_NAME[r]}</span><div class="step">${btn(`leva:${r}:-1`, '−', '', s.pack[r] <= 0, 'Levar menos')}<b class="${s.res[r] < s.pack[r] ? 'ruim' : ''}">${s.pack[r]}</b>${btn(`leva:${r}:1`, '+', '', false, 'Levar mais')}</div><small>${s.res[r] < s.pack[r] ? `só há ${n(s.res[r])} no depósito` : word[r]}</small></div>`).join('')}</div></div>${orders()}`;
  }
  const cap = bagCap(s, t.members), used = bagUsed(t), back = t.phase === 'back';
  const team = t.members.map((id) => s.people.find((p) => p.id === id)!);
  return `<div class="split"><div class="card"><div class="row tight"><h2 class="grow">Mochila ${used} de ${cap}</h2>${RES.filter((r) => t.bag[r]).map((r) => `<span class="res">${resIcon(r)}${t.bag[r]}</span>`).join('')}</div>${bar(used / cap, used >= cap ? 'sun' : '')}
    <div class="row tight"><span class="dim">Suprimentos</span>${PACKED.map((r) => `<span class="res ${t.pack[r] < (r === 'comida' ? t.members.length : 1) ? 'low' : ''}" title="${RES_NAME[r]}">${resIcon(r)}<b>${t.pack[r]}</b></span>`).join('')}${t.hungry ? '<span class="ruim">Com fome</span>' : ''}</div>
    <div class="row">${btn('voltar', 'Voltar ao acampamento', '', back)}${btn('fogo:estrada', `Atirar molotov (${t.pack.molotov})`, 'bad', !t.battle || t.pack.molotov < 1)}</div></div>
    <div class="card">${team.map((p) => `<div><div class="row tight"><b class="grow">${esc(p.name)}</b><small>${p.hp <= 0 ? 'Fora de combate' : gunName(p.weapon)}</small></div>${bar(p.hp, `thin ${p.hp < 0.35 ? 'red' : ''}`)}</div>`).join('')}</div></div>
    ${t.camp === null && !back ? `<div class="card"><h2>Próxima saída: km ${t.stage.km + 1}</h2><div class="routes">${t.routes.map((x, i) => route(x, i, i === t.pick)).join('')}</div></div>` : ''}${orders()}`;
}
function home(): string {
  const max = fenceMax(s.builds.cerca), fight = s.raid.battle, fix = repairCost(s), who = defenders(s);
  return `<div class="split"><div class="card"><div class="row"><h2 class="grow">${fight ? 'Invasão em andamento' : `Próxima invasão em ${clock(s.raid.in)}`}</h2></div>${bar(fight ? 1 : 1 - s.raid.in / RAID_EVERY, s.raid.in < WARN || fight ? 'red' : 'sun')}
    <p class="dim">${who.length ? `Na defesa: ${who.map((p) => esc(p.name)).join(', ')}.` : 'Ninguém na defesa. Quem está de guarda, ou na busca e em casa, luta.'}</p>
    <div class="row">${btn('sino', s.alarm ? 'Parar o sino' : 'Tocar o sino', s.alarm ? 'go' : '', false, 'Todos largam o trabalho e defendem a cerca')}${btn('fogo:acampamento', `Atirar molotov (${n(s.res.molotov)})`, 'bad', !fight || s.res.molotov < 1)}</div></div>
    <div class="card"><h2>Cerca: ${n(s.fence)} de ${n(max)}</h2>${bar(s.fence / max, s.fence < max * 0.35 ? 'red' : 'sun')}<p class="dim">A guarda conserta aos poucos. Com sucata é na hora.</p><div class="row">${btn('conserta', fix > 0 ? `Consertar ${amounts({ sucata: Math.max(1, Math.min(fix, Math.floor(s.res.sucata))) }, false)}` : 'Cerca inteira', '', fix < 1 || s.res.sucata < 1)}</div></div></div>
    <div class="card"><h2>No portão${s.gate.length ? '' : ': ninguém'}</h2>${s.gate.length ? '' : '<p class="dim">Quem o grupo encontra na estrada vem até aqui e espera a sua resposta.</p>'}<div class="list">${s.gate.map((g) => {
      const p = g.person, d = g.demand, no = whyNot(s, g), ask = !d ? 'Não pede nada.' : 'res' in d ? `Quer ${d.n} de ${RES_NAME[d.res].toLowerCase()} para ficar.` : `Só fica se houver ${BUILDS[d.build].name.toLowerCase()} no nível ${d.level}.`;
      return `<div class="person" id="g${p.id}"><img alt="" src="${face(p)}"><div><h3>${esc(p.name)}, nível ${p.level}</h3><small>${JOBS[p.job].name}: ${JOBS[p.job].text}. ${TRAITS[p.trait].name}: ${TRAITS[p.trait].text}.${p.weapon ? ` Traz ${gunName(p.weapon).toLowerCase()}.` : ''}</small></div><div></div><div style="grid-column:2/-1"><p>${g.clue} ${ask}${cured(s) && g.secret === 'mordida' ? ' <b class="ruim">A enfermaria achou uma mordida.</b>' : ''}</p><div class="row" style="margin-top:8px">${btn(`aceita:${p.id}`, 'Deixar entrar', 'go', !!no)}${btn(`recusa:${p.id}`, 'Mandar embora')}${no ? `<small class="ruim">${no}</small>` : ''}</div></div></div>`;
    }).join('')}</div></div>`;
}

function people(): string {
  const rows = s.people.map((p) => {
    const out = away(s, p), more = open === p.id, w = p.weapon, hp = Math.round(p.hp * maxHp(p));
    const state = out ? 'Na estrada' : p.hurt ? `Ferimento: ${clock(p.hurt)}` : '';
    return `<div class="card" id="p${p.id}"><div class="person ${p.hurt ? 'off' : ''}"><img alt="" src="${face(p)}"><div><h3>${esc(p.name)} <small>nível ${p.level}</small></h3><small>${JOBS[p.job].name}, ${TRAITS[p.trait].name.toLowerCase()}</small></div>${btn(`abre:${p.id}`, more ? 'Fechar' : 'Ver', 'quiet')}
      <div style="grid-column:2/-1;display:grid;gap:6px">${bar(p.hp, `thin ${p.hp < 0.35 ? 'red' : ''}`)}<div class="row tight"><small class="grow">${gunName(w)}${state ? `. ${state}` : ''}</small><select data-task="${p.id}" id="t${p.id}" aria-label="Tarefa de ${esc(p.name)}" data-v="${p.task}" style="width:136px" ${out ? 'disabled' : ''}>${TASK_IDS.map((t) => `<option value="${t}" ${(t === 'oficina' || t === 'enfermaria') && !s.builds[t] ? 'disabled' : ''}>${TASKS[t].name}</option>`).join('')}</select></div></div>
      ${more ? `<div class="more"><p class="dim">${hp} de ${Math.round(maxHp(p))} de vida, ${damage(p).toFixed(0)} de dano. Experiência ${n(p.xp)} de ${n(xpNeed(p.level))}.<br>${JOBS[p.job].name}: ${JOBS[p.job].text}.<br>${TRAITS[p.trait].name}: ${TRAITS[p.trait].text}.<br>Tarefa: ${TASKS[p.task].text}.</p>
        ${w ? `<div class="item"><div><b>${gunName(w)}</b><br><small>${gunText(w)}</small></div>${btn(`melhora:${p.id}`, `Melhorar ${amounts(upgradeCost(w.tier))}`, 'go', out || !s.builds.oficina || w.tier > s.builds.oficina || !can(s, upgradeCost(w.tier)), !s.builds.oficina ? 'Construa a oficina' : w.tier > s.builds.oficina ? `Exige oficina no nível ${w.tier}` : '')}</div>${w.tier > s.builds.oficina ? `<small>${s.builds.oficina ? `Para melhorar mais: oficina no nível ${w.tier}.` : 'Para melhorar: construa a oficina.'}</small>` : ''}` : ''}
        ${s.stash.map((x) => `<div class="item"><div>${gunName(x)}<br><small>${gunText(x)}</small></div>${btn(`pega:${p.id}:${x.id}`, 'Usar', '', out)}${btn(`desmonta:${x.id}`, `Desmontar ${amounts({ sucata: scrapValue(x) }, false)}`, 'quiet')}</div>`).join('') || '<small>Nenhuma arma sobrando no depósito.</small>'}
        <div>${btn(`dispensa:${p.id}`, sure === `d${p.id}` ? `Confirmar: mandar ${esc(p.name)} embora` : 'Mandar embora', sure === `d${p.id}` ? 'bad' : 'quiet', out || s.people.length < 2)}</div></div>` : ''}</div></div>`;
  }).join('');
  return `<div class="row wide"><p class="dim grow">${s.people.length} pessoas, ${beds(s.builds.dormitorio)} camas${fed(s) ? '' : '. <b class="ruim">Sem comida, todos rendem metade.</b>'}</p>${btn('arma', 'Distribuir armas', '', !s.stash.length, 'Dá a melhor arma a cada pessoa, começando pela busca')}</div>${rows}`;
}
function works(): string {
  return BUILD_IDS.map((id) => {
    const l = s.builds[id], b = BUILDS[id], cost = buildCost(id, l), top = l >= b.max;
    return `<div class="card"><div class="row"><div class="grow"><h3>${b.name} <small>${l ? `nível ${l}` : ['cerca', 'horta', 'dormitorio', 'deposito'].includes(id) ? 'nível 0' : 'ainda não existe'}</small></h3><small>${b.text(l)}${top ? '' : `<br>Depois: ${b.text(l + 1).toLowerCase()}`}</small></div>${btn(`obra:${id}`, top ? 'No máximo' : `${l ? 'Melhorar' : 'Construir'}<span>${amounts(cost)}</span>`, 'go tall', top || !can(s, cost))}</div>${id === 'oficina' && l ? `<div>${btn('coquetel', `Fazer 1 molotov ${amounts({ sucata: MOLOTOV_COST })}`, 'quiet', s.res.sucata < MOLOTOV_COST)}</div>` : ''}</div>`;
  }).join('');
}
function camps(): string {
  if (!s.camps.length) return '<div class="card wide"><h2>Nenhum vizinho ainda</h2><p class="dim">Rotas com fumaça de acampamento levam a outros grupos. Alguns trocam, alguns atacam.</p></div>';
  return s.camps.map((c) => {
    const st = stance(c), o = c.offer, k = `s${c.id}`;
    return `<div class="card"><div class="row"><div class="grow"><h3>${esc(c.name)}</h3><small>km ${c.km}, ${c.people} pessoas</small></div><b class="${st === 'Hostil' ? 'ruim' : st === 'Aliado' ? 'bom' : ''}">${st}</b></div>${bar(c.bond / 100, st === 'Hostil' ? 'red thin' : 'thin')}
      <small>${st === 'Hostil' ? 'Pode atacar a cerca. Comida acalma.' : st === 'Aliado' ? 'Manda ajuda quando há invasão.' : 'Trocas e presentes aproximam.'}</small>
      ${o ? `<div class="item"><div>Dão ${amounts({ [o.get]: o.getN }, false)} por ${amounts({ [o.give]: o.giveN })}</div>${btn(`troca:${c.id}`, 'Trocar', 'go', s.res[o.give] < o.giveN)}</div>` : `<small>${st === 'Hostil' ? 'Não negocia.' : `Nova proposta em ${clock(c.refresh)}.`}</small>`}
      <div class="row">${btn(`presente:${c.id}`, `Mandar ${amounts({ comida: giftCost(c) })}`, '', c.bond >= 100 || s.res.comida < giftCost(c))}${btn(`saque:${c.id}`, sure === k ? 'Confirmar ataque' : 'Saquear', sure === k ? 'bad' : 'quiet', !!s.trip || !partyOf(s).length, 'O grupo de busca ataca este acampamento')}</div></div>`;
  }).join('');
}
const diary = () => `<div class="card wide"><ul class="log">${s.log.map((l) => `<li><small>${clock(s.time - l.at)}</small><span class="${l.tone}">${esc(l.text)}</span></li>`).join('')}</ul><small>Há quanto tempo aconteceu, em tempo de jogo.</small></div>`;

function paint() {
  if (!s.trip && stage.mode !== 'acampamento') stage.setMode('acampamento');
  if (s.trip) stage.setMode(mode);
  morph($('stock'), stock()); morph($('place'), place()); morph($('alert'), raidAlert());
  const now = performance.now(); notes = notes.filter((x) => x.until > now);
  morph($('feed'), notes.slice(-2).map((x) => `<p class="${x.tone}">${esc(x.text)}</p>`).join(''));
  const m = (id: Mode, label: string, extra: string) => `<button data-do="olha:${id}" aria-pressed="${mode === id}">${label}${extra}</button>`;
  morph($('modes'), m('estrada', 'Estrada', s.trip ? '' : '<span class="dot">!</span>') + m('acampamento', 'Acampamento', s.raid.battle ? '<span class="dot red">!</span>' : s.gate.length ? `<span class="dot">${s.gate.length}</span>` : '') + `<button data-do="ritmo" class="pace" title="Trocar o ritmo do jogo">Ritmo ${pace}×</button>`);
  morph($('panel'), mode === 'estrada' ? road() : home());
  const g = GOALS[s.goal];
  morph($('goal'), g ? `<div><small>Próxima meta</small><h3>${g.text}</h3></div>${g.done(s) ? `<button class="go" data-do="meta">Receber ${amounts(g.gift, false)}</button>` : `<span>${amounts(g.gift, false)}</span>`}` : '<div><small>Metas</small><h3>Tudo cumprido. A estrada continua depois do mar.</h3></div>');
  const ready = BUILD_IDS.filter((b) => s.builds[b] < BUILDS[b].max && can(s, buildCost(b, s.builds[b]))).length, deals = s.camps.filter((c) => c.offer && s.res[c.offer.give] >= c.offer.giveN).length;
  const t = (id: typeof tab, label: string, k = 0) => `<button data-do="aba:${id}" aria-pressed="${tab === id}">${label}${k ? `<span class="dot">${k}</span>` : ''}</button>`;
  morph($('tabs'), t('gente', 'Gente') + t('obras', 'Obras', ready) + t('vizinhos', 'Vizinhos', deals) + t('diario', 'Diário'));
  morph($('side'), tab === 'gente' ? people() : tab === 'obras' ? works() : tab === 'vizinhos' ? camps() : diary());
}

// ---------- Ações ----------

const note = (text: string, tone = 'neutro', ms = 5200) => { notes.push({ text, tone, until: performance.now() + ms }); };
function absorb(out: Ev[]) {
  stage.events(s, out);
  for (const e of out) {
    if (e.t === 'log') note(e.text, e.tone, e.tone === 'radio' ? 11000 : 5200);
    else if (e.t === 'level') { const p = s.people.find((q) => q.id === e.who); if (p) { note(`${p.name} chegou ao nível ${p.level}.`, 'bom', 3000); play('nivel'); } }
    else if (e.t === 'scene') {
      if (e.what === 'raid') play('sirene'); else if (e.what === 'won') play('vitoria'); else if (e.what === 'lost' || e.what === 'wipe') play('derrota'); else if (e.what === 'radio') play('radio'); else if (e.what === 'boss') play('grito'); else if (e.what === 'km' || e.what === 'gate') play('achou');
      if (e.what === 'radio' && s.maxKm === GOAL_KM) ending();
    }
  }
}
const say = (why: string | null | undefined) => { if (why) { note(why, 'ruim', 3500); play('nao'); } return !why; };
const STEP: Record<Packed, number> = { comida: 4, municao: 10, remedio: 1, molotov: 1 };
const ACT: Record<string, (a: string[]) => void> = {
  ritmo: () => { pace = pace === 1 ? 2 : 1; store2.set('cerca-viva.ritmo', String(pace)); },
  olha: ([m]) => { mode = m as Mode; }, aba: ([t]) => { tab = t as typeof tab; }, abre: ([id]) => { open = open === +id ? null : +id; },
  sair: () => { s.start = Math.min(s.start, s.maxKm + 1); const out: Ev[] = []; if (say(depart(s, out))) { mode = 'estrada'; absorb(out); } },
  km: ([d]) => { s.start = Math.max(1, Math.min(s.maxKm + 1, s.start + +d)); },
  leva: ([r, d]) => { const k = r as Packed; s.pack[k] = Math.max(0, Math.min(k === 'municao' ? 500 : 99, s.pack[k] + +d * STEP[k])); },
  rota: ([i]) => { if (s.trip) s.trip.pick = +i; }, voltar: () => recall(s),
  fogo: ([where]) => { const out: Ev[] = []; if (throwFire(s, out, where === 'acampamento')) absorb(out); },
  sino: () => { setAlarm(s, !s.alarm); if (s.alarm) play('sirene'); }, conserta: () => { if (repair(s)) play('obra'); },
  aceita: ([id]) => { const out: Ev[] = []; if (say(answer(s, +id, true, out))) { absorb(out); play('vitoria'); } }, recusa: ([id]) => { const out: Ev[] = []; answer(s, +id, false, out); absorb(out); },
  obra: ([id]) => { if (build(s, id as Build)) { play('obra'); note(`${BUILDS[id as Build].name}: nível ${s.builds[id as Build]}.`, 'bom', 2600); } }, coquetel: () => { if (brew(s)) play('obra'); },
  melhora: ([id]) => { if (say(upgrade(s, +id))) play('obra'); }, pega: ([p, w]) => equip(s, +p, +w), desmonta: ([id]) => { scrap(s, +id); play('obra'); }, arma: () => { armAll(s); play('obra'); },
  dispensa: ([id]) => { if (sure !== `d${id}`) { sure = `d${id}`; return; } sure = ''; const out: Ev[] = []; if (say(dismiss(s, +id, out))) absorb(out); },
  troca: ([id]) => { const out: Ev[] = []; if (trade(s, +id, out)) { absorb(out); play('achou'); } }, presente: ([id]) => { const out: Ev[] = []; if (gift(s, +id, out)) { absorb(out); play('achou'); } },
  saque: ([id]) => { if (sure !== `s${id}`) { sure = `s${id}`; return; } sure = ''; const out: Ev[] = []; if (say(depart(s, out, +id))) { mode = 'estrada'; absorb(out); } },
  meta: () => { if (claim(s)) play('vitoria'); }, ajustes: () => settings(), fecha: () => box.close(),
  copia: () => { const a = $('code') as HTMLTextAreaElement; a.value = encode(s); a.select(); navigator.clipboard.writeText(a.value).then(() => note('Código copiado.', 'bom'), () => note('Selecione o código e copie.')); },
  cola: () => { const b = decode((($('code') as HTMLTextAreaElement).value)); if (!b) { $('msg').textContent = 'Este código não é um progresso válido.'; play('nao'); return; } s = b.state; last = Date.now(); store(s); box.close(); note('Progresso carregado.', 'bom'); },
  zera: () => { if (sure !== 'zera') { sure = 'zera'; (document.querySelector('[data-do=zera]') as HTMLElement).textContent = 'Confirmar: apagar tudo e recomeçar'; return; } sure = ''; s = newGame((Math.random() * 2 ** 31) | 0); last = Date.now(); store(s); mode = 'estrada'; tab = 'gente'; box.close(); },
  aqui: () => { const b = load(); if (b) { s = b.state; } paused = false; last = Date.now(); own(); box.close(); },
};
const box = $('box') as HTMLDialogElement;
const show = (html: string) => { box.innerHTML = `<div class="stack">${html}</div>`; if (!box.open) box.showModal(); };
function settings() {
  show(`<h2>Ajustes</h2><label>Volume<input type="range" id="vol" min="0" max="1" step="0.05" value="${volume}"></label>
  <div class="stack"><p>O progresso fica salvo neste navegador. Para levar a outro aparelho, copie o código aqui e cole lá.</p><textarea id="code" spellcheck="false" aria-label="Código de progresso"></textarea><p id="msg" class="ruim"></p><div class="row"><button data-do="copia">Copiar meu progresso</button><button data-do="cola">Carregar código colado</button></div></div>
  <div class="row"><button class="quiet" data-do="zera">Recomeçar do zero</button><button class="go end" data-do="fecha">Fechar</button></div>`);
  sure = '';
  $('vol').oninput = (e) => { volume = +(e.target as HTMLInputElement).value; setVolume(volume); store2.set('cerca-viva.som', String(volume)); };
}
const ending = () => show(`<h2>O mar</h2><p>No fim da rodovia, a água. Dalva desce do farol com uma lanterna e conta vocês um por um: ${s.people.length}. Cabem todos no barco. Ninguém entra.</p><p>"Tem mais gente naquela estrada", alguém diz. E tem uma cerca que vocês sabem consertar.</p><p class="dim">A viagem continua: a estrada segue pela costa, sem fim.</p><button class="go" data-do="fecha">Continuar</button>`);
function report(r: ReturnType<typeof catchUp>) {
  const got = RES.filter((x) => r.got[x as Res]).map((x) => `<span class="res">${resIcon(x)}${RES_NAME[x]} <b class="${r.got[x] > 0 ? 'bom' : 'ruim'}">${r.got[x] > 0 ? '+' : '−'}${n(Math.abs(r.got[x]))}</b></span>`).join(' ');
  show(`<h2>Você ficou fora por ${clock(r.seconds)}</h2><div class="row tight">${got || 'O depósito ficou igual.'}</div><p>${[r.km ? `${r.km} km novos` : '', r.kills ? `${n(r.kills)} inimigos abatidos` : '', r.won > 0 ? `${r.won} invasões resistidas` : ''].filter(Boolean).join(', ') || 'Uma vigília tranquila'}.</p><ul class="log">${r.log.map((l) => `<li style="display:block" class="${l.tone}">${esc(l.text)}</li>`).join('')}</ul><button class="go" data-do="fecha">Voltar ao posto</button>`);
}

document.addEventListener('pointerdown', () => wake(), { passive: true });
document.addEventListener('keydown', () => wake());
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-do]');
  if (!b || (b as HTMLButtonElement).disabled) return;
  const [name, ...args] = b.dataset.do!.split(':');
  if (!['dispensa', 'saque', 'zera'].includes(name)) { sure = ''; play('clique'); }
  ACT[name]?.(args); paint();
});
document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement & HTMLSelectElement, o = t.dataset.order;
  if (t.dataset.task) { const why = setTask(s, +t.dataset.task, t.value as Task); say(why); t.blur(); }
  else if (o === 'route') { s.orders.route = t.value as Orders['route']; replan(s); t.blur(); }
  else if (o) s.orders[o as 'full'] = t.checked;
  paint();
});
$('frame').addEventListener('pointermove', (e) => { const u = stage.at(s, e.clientX, e.clientY), f = u?.foe ? FOES[u.foe] : null; $('stage').title = f ? `${f.name}. ${f.text} Clique para o grupo mirar nele.` : ''; $('stage').style.cursor = f ? 'crosshair' : ''; });
$('stage').addEventListener('click', (e) => { const u = stage.at(s, e.clientX, e.clientY); if (u) { markFoe(s, stage.mode === 'acampamento', u.id); play('clique'); } });

// ---------- Uma aba por vez ----------

const ME = String(Math.random()), OWNER = 'cerca-viva.aba';
const own = () => store2.set(OWNER, ME);
addEventListener('storage', (e) => { if (e.key === OWNER && e.newValue && e.newValue !== ME && !paused) { paused = true; show('<h2>O jogo está aberto em outra aba</h2><p>Esta aba parou para não misturar os dois progressos.</p><button class="go" data-do="aqui">Jogar nesta aba</button>'); } });
box.addEventListener('cancel', (e) => { if (paused) e.preventDefault(); });
own();

const keep = () => { if (!paused) store(s); };
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
(window as { claude?: { hot?: { snapshot?: (f: () => unknown) => void } } }).claude?.hot?.snapshot?.(() => { keep(); return {}; });

let painted = 0, kept = 0;
function loop() {
  requestAnimationFrame(loop);
  if (paused) return;
  const now = Date.now(); let dt = (now - last) / 1000; last = now;
  if (dt < 0) dt = 0;
  if (dt > 4) { const r = catchUp(s, Math.min(dt, AWAY_MAX)); stage.setMode('acampamento'); if (dt > 120) report(r); dt = 0; }
  const out: Ev[] = []; let run = Math.min(dt, 4) * pace;
  // Golpe decisivo: um instante quase parado.
  if (stage.hold > 0) { stage.hold -= dt; run *= 0.12; }
  // Passos curtos mantêm a luta igual em telas lentas e rápidas.
  for (let left = run; left > 0; left -= 0.05) tick(s, Math.min(0.05, left), out);
  absorb(out);
  stage.draw(s, Math.min(0.1, dt));
  if (now - painted > 200 || out.some((e) => e.t === 'scene')) { painted = now; paint(); }
  if (now - kept > 5000) { kept = now; keep(); }
}
paint(); loop();
