// Conjuntos de classe: peças que só um herói veste, com bônus ao juntar duas e três.
import { dmg, heal, rush, shield, status, when, type HeroId, type Mods, type Trigger } from './data';
import type { Slot } from './gear';

/** `mods` é a marca fixa da peça, somada aos atributos sorteados. */
export interface SetPiece { name: string; mods: Partial<Mods> }
export interface ClassSet {
  name: string; color: number;
  items: Record<Slot, SetPiece>;
  two: Partial<Mods>;
  three: Trigger;
}

const set = (name: string, color: number, weapon: [string, Partial<Mods>], armor: [string, Partial<Mods>], relic: [string, Partial<Mods>], two: Partial<Mods>, three: Trigger): ClassSet =>
  ({ name, color, items: { weapon: { name: weapon[0], mods: weapon[1] }, armor: { name: armor[0], mods: armor[1] }, relic: { name: relic[0], mods: relic[1] } }, two, three });

/** Três por herói, um para cada caminho, mas qualquer caminho pode usar qualquer um. */
export const CLASS_SETS: Record<HeroId, [ClassSet, ClassSet, ClassSet]> = {
  knight: [
    set('Vigília de Pedra', 0xd8c890, ['Maça da Vigília', { guard: 0.04 }], ['Couraça Tumular', { hp: 0.1, regen: 0.002 }], ['Epitáfio Partido', { thorns: 0.1 }],
      { hp: 0.12, guard: 0.03 }, when('struck', 6, 'Vigília de Pedra', 'bone', shield('allies', 0.07))),
    set('Luto do Sol', 0xb070ff, ['Lâmina do Meio-Dia Negro', { crit: 0.05 }], ['Armadura Sem Sombra', { lifesteal: 0.03 }], ['Disco Eclipsado', { critDmg: 0.2 }],
      { atk: 0.12, crit: 0.04 }, when('crit', 3, 'Luto do Sol', 'dark', dmg('enemies', 1))),
    set('Caça ao Dragão', 0x70c0ff, ['Lança de Vértebra', { haste: 0.08 }], ['Escamas do Vencido', { guard: 0.03 }], ['Dente Fulminado', { skill: 0.12 }],
      { skill: 0.1, haste: 0.05 }, when('skill', 2, 'Caça ao Dragão', 'storm', dmg('weakest', 1.6))),
  ],
  priestess: [
    set('Hábito das Chagas', 0xff8a7a, ['Turíbulo de Feridas', { heal: 0.12 }], ['Hábito Escarlate', { hp: 0.08, guard: 0.02 }], ['Prego Santo', { cdr: 0.05 }],
      { heal: 0.15 }, when('skill', 3, 'Hábito das Chagas', 'holy', heal('allies', 1.2))),
    set('Liturgia do Fim', 0xb98cff, ['Olho Que Previu', { skill: 0.12 }], ['Manto de Sílabas', { cdr: 0.05 }], ['Livro Sem Última Página', { atk: 0.08 }],
      { skill: 0.15, atk: 0.05 }, when('skill', 3, 'Liturgia do Fim', 'dark', status('enemies', 'vulnerable', 0.12, 5))),
    set('Disciplina', 0xe04050, ['Açoite de Sete Nós', { haste: 0.08 }], ['Cilício de Ferro', { thorns: 0.1 }], ['Lágrima Salgada', { lifesteal: 0.03 }],
      { atk: 0.12, lifesteal: 0.03 }, when('attack', 4, 'Disciplina', 'blood', dmg('enemy', 1, { drain: 1 }))),
  ],
  pyromancer: [
    set('Herança da Brasa', 0xff7a20, ['Mão do Incendiário', { skill: 0.12 }], ['Manto que Nunca Apaga', { regen: 0.003 }], ['Carvão Primordial', { atk: 0.08 }],
      { skill: 0.12, atk: 0.06 }, when('attack', 4, 'Herança da Brasa', 'fire', dmg('enemies', 0.8), status('enemies', 'burn', 0.2, 4))),
    set('Oficina de Cárdia', 0xffc050, ['Martelo do Último Ferreiro', { atk: 0.08 }], ['Avental de Bronze', { hp: 0.1 }], ['Bigorna de Bolso', { cdr: 0.06 }],
      { cdr: 0.06, hp: 0.08 }, when('skill', 3, 'Oficina de Cárdia', 'fire', status('allies', 'rally', 0.12, 5))),
    set('Luto de Cárdia', 0x9aa6c0, ['Cachimbo do Vizinho', { haste: 0.07 }], ['Capa de Fuligem', { guard: 0.04 }], ['Chaminé em Miniatura', { skill: 0.1 }],
      { guard: 0.04, skill: 0.08 }, when('skill', 3, 'Luto de Cárdia', 'dark', status('enemies', 'weaken', 0.15, 5))),
  ],
  huntress: [
    set('Asa do Corvo', 0x9cc8ff, ['Arco de Pena Negra', { critDmg: 0.2 }], ['Capa da Revoada', { haste: 0.06 }], ['Olho de Vidro', { crit: 0.05 }],
      { crit: 0.05, critDmg: 0.15 }, when('crit', 4, 'Asa do Corvo', 'arrow', dmg('weakest', 1.8))),
    set('Promessa do Brejo', 0xa8d040, ['Arco de Cipó', { skill: 0.12 }], ['Pele de Sapo-rei', { regen: 0.003 }], ['Frasco Verde', { cdr: 0.06 }],
      { skill: 0.15 }, when('attack', 5, 'Promessa do Brejo', 'poison', status('enemies', 'poison', 0.5, 5))),
    set('Pele de Senna', 0xff5a5a, ['Garras da Irmã', { lifesteal: 0.03 }], ['Casaco de Senna', { hp: 0.1 }], ['Mecha Trançada', { haste: 0.07 }],
      { haste: 0.08, lifesteal: 0.03 }, when('crit', 3, 'Pele de Senna', 'blood', status('enemy', 'bleed', 0.4, 5), status('self', 'haste', 0.2, 4))),
  ],
  necromancer: [
    set('Corte dos Ossos', 0xb8f0c0, ['Foice da Corte', { lifesteal: 0.03 }], ['Manto de Costelas', { hp: 0.1 }], ['Dente do Rei', { heal: 0.12 }],
      { hp: 0.1, heal: 0.08 }, when('skill', 3, 'Corte dos Ossos', 'bone', dmg('enemies', 0.7), shield('allies', 0.05))),
    set('Fio do Vazio', 0xc070ff, ['Agulha do Vazio', { crit: 0.05 }], ['Túnica Sem Avesso', { guard: 0.03 }], ['Novelo Escuro', { skill: 0.12 }],
      { skill: 0.15 }, when('skill', 3, 'Fio do Vazio', 'dark', dmg('enemies', 1, { drain: 0.3 }))),
    set('Livro dos Óbitos', 0xe8dcb0, ['Pena de Osso', { haste: 0.07 }], ['Toga do Arquivo', { cdr: 0.05 }], ['Página Arrancada', { boss: 0.12 }],
      { cdr: 0.08 }, when('kill', 1, 'Livro dos Óbitos', 'holy', rush('allies', 1.5))),
  ],
  executioner: [
    set('Açougue Santo', 0xff4040, ['Cutelo do Açougue', { critDmg: 0.2 }], ['Avental Encharcado', { lifesteal: 0.03 }], ['Gancho Bento', { haste: 0.07 }],
      { lifesteal: 0.04, atk: 0.08 }, when('attack', 5, 'Açougue Santo', 'blood', dmg('enemies', 0.9, { drain: 0.3 }))),
    set('Traje do Tribunal', 0xffd070, ['Malho da Corte', { boss: 0.12 }], ['Toga de Ferro', { guard: 0.04 }], ['Balança Viciada', { crit: 0.05 }],
      { boss: 0.15, hp: 0.06 }, when('skill', 3, 'Traje do Tribunal', 'blade', dmg('enemy', 1.8), status('enemy', 'stun', 0, 0.6))),
    set('Molho de Chaves', 0xa8b8cc, ['Corrente do Carcereiro', { thorns: 0.1 }], ['Gibão de Grades', { hp: 0.1 }], ['Chave Sem Porta', { guard: 0.03 }],
      { hp: 0.1, guard: 0.04 }, when('struck', 6, 'Molho de Chaves', 'blade', shield('self', 0.1), status('enemy', 'weaken', 0.15, 4))),
  ],
};
