// Gera as descrições a partir dos próprios dados, para o texto nunca divergir do efeito.
import { MOD_LABELS, STATUS, type Effect, type Mods, type Skill, type Target, type Trigger, type TriggerOn } from './data';

const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const pct = (v: number) => `${num(v * 100)}%`;

const ON: Record<Target, string> = {
  enemy: 'no inimigo à frente', weakest: 'no inimigo com menos vida', enemies: 'em todos os inimigos',
  self: 'em si', hurt: 'no aliado mais ferido', allies: 'em todo o grupo',
};

function effect(e: Effect): string {
  switch (e.do) {
    case 'damage':
      return `Causa ${e.hits ? `${e.hits} golpes de ` : ''}${pct(e.power)} do ataque ${ON[e.to]}`
        + (e.execute ? `, com dano ×${num(e.execute)} abaixo de 35% da vida` : '')
        + (e.vs ? `, +${pct(e.vs.bonus)} em quem sofre ${STATUS[e.vs.status].name}` : '')
        + (e.drain ? `, e cura o grupo em ${pct(e.drain)} do dano` : '');
    case 'heal': return `Cura ${pct(e.power)} do ataque ${ON[e.to]}`;
    case 'shield': return e.to === 'self' ? `Ganha um escudo de ${pct(e.power)} da própria vida máxima` : `Dá ao grupo um escudo de ${pct(e.power)} da vida máxima de quem conjura`;
    case 'cleanse': return e.to === 'self' ? 'Remove as próprias condições ruins' : `Remove condições ruins ${e.to === 'allies' ? 'de todo o grupo' : ON[e.to]}`;
    case 'rush': return `Adianta em ${num(e.time)}s as habilidades ${e.to === 'self' ? 'próprias' : 'de todo o grupo'}`;
    case 'revive': return `Reergue um aliado caído com ${pct(e.power)} da vida`;
    case 'status': {
      const { name } = STATUS[e.status];
      const detail = {
        burn: `${pct(e.value)} do ataque por segundo`, bleed: `${pct(e.value)} do ataque por segundo`,
        poison: `${pct(e.value)} do ataque por segundo`, regen: `${pct(e.value)} do ataque por segundo`,
        stun: 'não age', weaken: `-${pct(e.value)} de ataque`, vulnerable: `+${pct(e.value)} de dano recebido`,
        rally: `+${pct(e.value)} de ataque`, haste: `+${pct(e.value)} de velocidade`,
        guard: `-${pct(e.value)} de dano recebido`, taunt: 'atrai os ataques',
      }[e.status];
      return `${e.to === 'self' ? `Recebe ${name}` : `Aplica ${name} ${ON[e.to]}`} por ${num(e.time)}s (${detail})`;
    }
  }
}

/** `foe`: a habilidade é de um inimigo, então o alvo dela são os heróis. */
export const describeSkill = (s: Skill, foe = false) => {
  const text = `${s.effects.map(effect).join('. ')}.`;
  return foe ? text.replaceAll('todos os inimigos', 'todos os heróis').replaceAll('no inimigo', 'no herói') : text;
};

const WHEN: Record<TriggerOn, [string, string]> = {
  start: ['Ao começar a luta', ''], attack: ['A cada ataque', 'ataques'], skill: ['Ao usar uma habilidade', 'habilidades usadas'],
  crit: ['Ao acertar um crítico', 'críticos'], kill: ['Ao abater um inimigo', 'abates'], struck: ['Ao ser golpeado', 'golpes recebidos'],
  half: ['Ao cair à metade da vida', ''], low: ['Abaixo de 35% da vida', ''], fallen: ['Quando um aliado cai', ''],
};

export function describeTrigger(t: Trigger, foe = false): string {
  const [single, many] = WHEN[t.on];
  return `${(t.every ?? 1) > 1 ? `A cada ${t.every} ${many}` : single}${t.once ? ', uma vez por luta' : ''}: ${describeSkill(t, foe).replace(/^./, (c) => c.toLowerCase())}`;
}

export const describeMods = (mods: Partial<Mods>, ranks = 1) =>
  (Object.entries(mods) as [keyof Mods, number][])
    .map(([k, v]) => `${(k === 'cdr') === v < 0 ? '+' : '-'}${pct(Math.abs(v) * ranks)} de ${MOD_LABELS[k]}`).join(', ');
