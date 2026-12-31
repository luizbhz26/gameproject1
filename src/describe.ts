// Gera as descrições a partir dos próprios dados, para o texto nunca divergir do efeito.
import { MOD_LABELS, STATUS, type Effect, type Mods, type Skill, type Target } from './data';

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
        + (e.drain ? `, e cura o grupo em ${pct(e.drain)} do dano` : '');
    case 'heal': return `Cura ${pct(e.power)} do ataque ${ON[e.to]}`;
    case 'shield': return e.to === 'self' ? `Ganha um escudo de ${pct(e.power)} da própria vida máxima` : `Dá ao grupo um escudo de ${pct(e.power)} da vida máxima de quem conjura`;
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

export const describeSkill = (s: Skill) => `${s.effects.map(effect).join('. ')}.`;

export const describeMods = (mods: Partial<Mods>, ranks = 1) =>
  (Object.entries(mods) as [keyof Mods, number][])
    .map(([k, v]) => `${k === 'cdr' ? '-' : '+'}${pct(v * ranks)} de ${MOD_LABELS[k]}`).join(', ');
