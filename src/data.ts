// Todo o conteúdo e os números de balanceamento do jogo ficam aqui.

// ---------- Atributos ----------

/** Bônus percentuais (0.1 = 10%), somados entre si. */
export interface Mods {
  hp: number; atk: number; haste: number; crit: number; critDmg: number; lifesteal: number;
  /** Vida máxima recuperada por segundo. */
  regen: number;
  thorns: number; cdr: number; skill: number; heal: number;
  /** Redução do dano recebido. */
  guard: number;
  boss: number;
}

export const BASE_MODS: Mods = {
  hp: 0, atk: 0, haste: 0, crit: 0.05, critDmg: 0.5, lifesteal: 0, regen: 0, thorns: 0, cdr: 0, skill: 0, heal: 0, guard: 0, boss: 0,
};

export const MOD_LABELS: Record<keyof Mods, string> = {
  hp: 'vida máxima', atk: 'ataque', haste: 'velocidade de ataque', crit: 'chance de crítico', critDmg: 'dano crítico',
  lifesteal: 'roubo de vida', regen: 'vida regenerada por segundo', thorns: 'dano refletido', cdr: 'recarga das habilidades',
  skill: 'dano de habilidades', heal: 'cura e escudos', guard: 'redução de dano', boss: 'dano contra chefes',
};

// ---------- Habilidades ----------

export type StatusKind =
  | 'burn' | 'bleed' | 'poison' | 'regen' | 'stun' | 'weaken' | 'vulnerable' | 'rally' | 'haste' | 'guard' | 'taunt';

export const STATUS: Record<StatusKind, { name: string; good: boolean; color: number }> = {
  burn: { name: 'Queimadura', good: false, color: 0xff7a2e },
  bleed: { name: 'Sangramento', good: false, color: 0xc0222f },
  poison: { name: 'Veneno', good: false, color: 0x9bbf3a },
  regen: { name: 'Regeneração', good: true, color: 0x8fe0a0 },
  stun: { name: 'Atordoamento', good: false, color: 0xf2e6a0 },
  weaken: { name: 'Fraqueza', good: false, color: 0x7b7f96 },
  vulnerable: { name: 'Vulnerabilidade', good: false, color: 0xb35ad6 },
  rally: { name: 'Fúria', good: true, color: 0xff5a48 },
  haste: { name: 'Pressa', good: true, color: 0x8fd8ff },
  guard: { name: 'Proteção', good: true, color: 0xb9c4d8 },
  taunt: { name: 'Provocação', good: true, color: 0xd9a05a },
};

export type Target = 'enemy' | 'weakest' | 'enemies' | 'self' | 'hurt' | 'allies';

export type Effect =
  /** `power` multiplica o ataque. `execute` multiplica o dano abaixo de 35% de vida. `drain` cura o grupo com parte do dano. `vs` soma dano contra quem sofre a condição. */
  | { do: 'damage'; to: Target; power: number; hits?: number; execute?: number; drain?: number; vs?: { status: StatusKind; bonus: number } }
  | { do: 'heal'; to: Target; power: number }
  /** `power` é a fração da vida máxima de quem conjura. */
  | { do: 'shield'; to: Target; power: number }
  /** Em burn, bleed, poison e regen, `value` multiplica o ataque por segundo. Nos demais, é um percentual. */
  | { do: 'status'; to: Target; status: StatusKind; value: number; time: number }
  /** Remove as condições ruins. */
  | { do: 'cleanse'; to: Target }
  /** Adianta a recarga das habilidades, em segundos. */
  | { do: 'rush'; to: Target; time: number }
  /** Reergue um aliado caído com esta fração da vida. */
  | { do: 'revive'; power: number };

export type SkillFx = 'fire' | 'holy' | 'dark' | 'blade' | 'arrow' | 'poison' | 'bone' | 'blood' | 'frost' | 'storm';

/** Recargas a partir daqui são de habilidades supremas. */
export const ULTIMATE = 19;
export interface Skill { name: string; fx: SkillFx; cooldown: number; effects: Effect[] }

/** start: a luta começa · struck: recebe um golpe · half/low: cai abaixo de 50%/35% da vida · fallen: um aliado cai. */
export type TriggerOn = 'start' | 'attack' | 'skill' | 'crit' | 'kill' | 'struck' | 'half' | 'low' | 'fallen';
/** Reação automática. `every`: só a cada N ocorrências. `once`: uma vez por luta. */
export interface Trigger extends Skill { on: TriggerOn; every?: number; once?: boolean }

export const dmg = (to: Target, power: number, extra: Omit<Extract<Effect, { do: 'damage' }>, 'do' | 'to' | 'power'> = {}): Effect => ({ do: 'damage', to, power, ...extra });
export const heal = (to: Target, power: number): Effect => ({ do: 'heal', to, power });
export const shield = (to: Target, power: number): Effect => ({ do: 'shield', to, power });
export const status = (to: Target, kind: StatusKind, value: number, time: number): Effect => ({ do: 'status', to, status: kind, value, time });
export const cleanse = (to: Target): Effect => ({ do: 'cleanse', to });
export const rush = (to: Target, time: number): Effect => ({ do: 'rush', to, time });
const revive = (power: number): Effect => ({ do: 'revive', power });
export const when = (on: TriggerOn, every: number | 'once', name: string, fx: SkillFx, ...effects: Effect[]): Trigger =>
  ({ name, fx, cooldown: 0, effects, on, ...(every === 'once' ? { once: true } : { every }) });
export const skill = (name: string, fx: SkillFx, cooldown: number, ...effects: Effect[]): Skill => ({ name, fx, cooldown, effects });

// ---------- Talentos ----------

export interface TalentNode { id: string; name: string; ranks: number; mods?: Partial<Mods>; skill?: Skill; trigger?: Trigger;
  /** Dogma: só um por caminho. */
  fork?: boolean }
/** A evolução de um caminho já completo: novo nome, nova aparência e três talentos. */
export interface Ascension { className: string; lore: string; nodes: TalentNode[] }
export type PathId = 'a' | 'b' | 'c';
/** Uma especialização: o primeiro talento é o juramento, que exclui os outros caminhos. */
export interface Path { id: PathId; className: string; lore: string; nodes: TalentNode[]; rise: Ascension }

const passive = (id: string, name: string, mods: Partial<Mods>, ranks = 5): TalentNode => ({ id, name, ranks, mods });
const active = (id: string, s: Skill, mods?: Partial<Mods>): TalentNode => ({ id, name: s.name, ranks: 1, skill: s, mods });
const technique = (id: string, trigger: Trigger): TalentNode => ({ id, name: trigger.name, ranks: 1, trigger });
const dogma = (id: string, name: string, mods: Partial<Mods>, trigger?: Trigger): TalentNode => ({ id, name, ranks: 1, mods, trigger, fork: true });
/** Talento final repetível: os pontos nunca deixam de ter uso. */
const echo = (id: string): TalentNode => ({ id, name: 'Eco Sem Fim', ranks: 999, mods: { hp: 0.03, atk: 0.03 } });

const rise = (id: PathId, className: string, lore: string, crown: Skill, crownMods: Partial<Mods>, name: string, mods: Partial<Mods>, trigger: Trigger): Ascension =>
  ({ className, lore, nodes: [active(`${id}9`, crown, crownMods), passive(`${id}10`, name, mods), technique(`${id}11`, trigger)] });

export const OATH_LEVEL = 10;
/** A ascensão pede este nível e um dogma escolhido. */
export const ASCENSION_LEVEL = 45;
export const talentPoints = (level: number) => Math.floor(level / 2);

// ---------- Heróis ----------

export const HERO_IDS = ['knight', 'priestess', 'pyromancer', 'huntress', 'necromancer', 'executioner'] as const;
export type HeroId = (typeof HERO_IDS)[number];

export interface HeroDef {
  name: string; className: string; lore: string;
  hp: number; atk: number;
  /** Segundos entre ataques básicos. */
  interval: number;
  /** Peso para ser escolhido como alvo. */
  threat: number;
  unlockStage: number;
  innate: Skill;
  /** Mecânica própria da classe, sempre ativa. */
  trait: Trigger;
  trunk: TalentNode[];
  paths: [Path, Path, Path];
}

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    name: 'Aldric', className: 'Cavaleiro Caído', lore: 'Jurou guardar um rei que já não lembra o próprio nome.',
    hp: 130, atk: 8, interval: 1.5, threat: 5, unlockStage: 1,
    innate: skill('Muralha de Ossos', 'bone', 9, shield('self', 0.22), status('self', 'taunt', 1, 5)),
    trait: when('struck', 5, 'Escudo que Responde', 'blade', shield('self', 0.08), dmg('enemy', 0.9)),
    trunk: [
      passive('t1', 'Couraça Ancestral', { hp: 0.05 }),
      active('t2', skill('Golpe de Escudo', 'blade', 8, dmg('enemy', 1.8), status('enemy', 'stun', 0, 1.5))),
      passive('t3', 'Vigília Eterna', { guard: 0.02 }),
    ],
    paths: [
      { id: 'a', className: 'Guardião do Túmulo', lore: 'A pedra não sente medo.', nodes: [
        active('a1', skill('Juramento de Pedra', 'holy', 12, shield('allies', 0.1)), { hp: 0.05 }),
        passive('a2', 'Espinhos de Ferro', { thorns: 0.07 }),
        passive('a3', 'Carne que Não Morre', { regen: 0.002, hp: 0.03 }),
        technique('a6', when('struck', 7, 'Eco da Pedra', 'bone', shield('allies', 0.06))),
        active('a4', skill('Último Bastião', 'holy', 22, shield('self', 0.35), status('allies', 'guard', 0.3, 6), status('self', 'taunt', 1, 6))),
        dogma('a7', 'Mártir de Vhar', { hp: 0.06, atk: -0.1 }, when('low', 'once', 'Mártir de Vhar', 'holy', shield('self', 0.35), status('allies', 'guard', 0.12, 6))),
        dogma('a8', 'Muralha de Espinhos', { thorns: 0.35, guard: 0.04, haste: -0.1 }),
        echo('a5'),
      ], rise: rise('a', 'Colosso de Vhar', 'A muralha caiu. Ele ficou no lugar dela, e ninguém notou a diferença.', skill('Estátua Viva', 'holy', 28, shield('allies', 0.2), status('allies', 'guard', 0.25, 8), status('self', 'taunt', 1, 8)), { hp: 0.1 },
        'Pedra sobre Pedra', { hp: 0.03, guard: 0.005 }, when('struck', 10, 'Contragolpe do Colosso', 'bone', dmg('enemies', 1.2), status('enemies', 'weaken', 0.15, 4))) },
      { id: 'b', className: 'Cavaleiro do Eclipse', lore: 'Quando o sol se apagou, ele aprendeu a ver.', nodes: [
        active('b1', skill('Lâmina Eclipsada', 'dark', 9, dmg('enemies', 1.5), status('enemies', 'vulnerable', 0.12, 5)), { atk: 0.35 }),
        passive('b2', 'Fome da Lâmina', { lifesteal: 0.02, atk: 0.03 }),
        passive('b3', 'Olhar do Eclipse', { crit: 0.03 }),
        technique('b6', when('kill', 1, 'Fome Negra', 'dark', heal('self', 3), status('self', 'rally', 0.2, 6))),
        active('b4', skill('Sol Negro', 'dark', 20, dmg('enemies', 3.6), status('enemies', 'weaken', 0.25, 6))),
        dogma('b7', 'Coroa do Eclipse', { crit: 0.12, guard: -0.06 }, when('crit', 3, 'Coroa do Eclipse', 'dark', dmg('enemies', 0.9))),
        dogma('b8', 'Sangue por Sombra', { lifesteal: 0.07, hp: -0.12 }, when('low', 'once', 'Sangue por Sombra', 'blood', status('self', 'rally', 0.5, 8), status('self', 'haste', 0.3, 8))),
        echo('b5'),
      ], rise: rise('b', 'Rei do Sol Negro', 'Oswin temia o escuro. Aldric o usa como coroa.', skill('Coroação', 'dark', 26, dmg('enemies', 4.5), status('self', 'rally', 0.4, 8)), { atk: 0.35 },
        'Luz Devorada', { atk: 0.06, critDmg: 0.05 }, when('skill', 3, 'Anoitecer', 'dark', dmg('enemies', 1.4))) },
      { id: 'c', className: 'Lança da Tempestade', lore: 'O raio só cai onde há alguém de pé.', nodes: [
        active('c1', skill('Lança de Raio', 'storm', 8, dmg('enemy', 3.2)), { atk: 0.35 }),
        passive('c2', 'Ferro Condutor', { skill: 0.06 }),
        passive('c3', 'Passo do Trovão', { haste: 0.04 }),
        technique('c6', when('attack', 4, 'Descarga', 'storm', dmg('enemies', 0.8))),
        active('c4', skill('Queda do Céu', 'storm', 20, dmg('enemies', 4), status('enemies', 'stun', 0, 1))),
        dogma('c7', 'Tempestade Perfeita', { haste: 0.15, hp: -0.05 }, when('crit', 2, 'Tempestade Perfeita', 'storm', dmg('weakest', 1.1))),
        dogma('c8', 'Para-raios', { guard: 0.04, thorns: 0.15 }, when('struck', 5, 'Para-raios', 'storm', dmg('enemies', 0.9), rush('self', 1))),
        echo('c5'),
      ], rise: rise('c', 'Matador de Dragões', 'Nunca viu um dragão. Os dragões é que já o viram.', skill('Lança do Dragão', 'storm', 26, dmg('enemy', 8, { execute: 1.6 }), status('enemy', 'stun', 0, 1.5)), { atk: 0.25 },
        'Escamas no Cinto', { boss: 0.05, atk: 0.03 }, when('skill', 2, 'Trovão Tardio', 'storm', dmg('weakest', 1.6))) },
    ],
  },
  priestess: {
    name: 'Morwen', className: 'Sacerdotisa Profana', lore: 'Reza a um deus que só responde com sangue.',
    hp: 75, atk: 7, interval: 1.6, threat: 1, unlockStage: 1,
    innate: skill('Prece de Sangue', 'holy', 4.5, heal('hurt', 3.4)),
    trait: when('skill', 3, 'Graça Amarga', 'holy', cleanse('allies'), heal('hurt', 1.2)),
    trunk: [
      passive('t1', 'Rosário de Dentes', { heal: 0.05 }),
      active('t2', skill('Véu de Penitência', 'holy', 12, status('allies', 'regen', 0.35, 6))),
      passive('t3', 'Fé Febril', { cdr: 0.03 }),
    ],
    paths: [
      { id: 'a', className: 'Santa das Chagas', lore: 'Toma para si cada ferida que fecha.', nodes: [
        active('a1', skill('Comunhão Escarlate', 'blood', 10, heal('allies', 1.7)), { heal: 0.1 }),
        passive('a2', 'Estigmas', { heal: 0.05, hp: 0.03 }),
        passive('a3', 'Jejum das Cinzas', { regen: 0.003, guard: 0.01 }),
        technique('a6', when('skill', 2, 'Unção', 'holy', status('allies', 'regen', 0.25, 4))),
        active('a4', skill('Milagre Negado', 'holy', 24, heal('allies', 4), status('allies', 'guard', 0.2, 5))),
        dogma('a7', 'A Morte Recusada', {}, when('fallen', 'once', 'A Morte Recusada', 'holy', revive(0.35))),
        dogma('a8', 'Corpo Partilhado', { heal: 0.2, cdr: 0.06, atk: -0.15 }, when('start', 1, 'Corpo Partilhado', 'holy', shield('allies', 0.22))),
        echo('a5'),
      ], rise: rise('a', 'Mãe dos Feridos', 'Já não há pele sua que não tenha sido de outro.', skill('Colo de Luz', 'holy', 28, cleanse('allies'), heal('allies', 5), status('allies', 'regen', 0.5, 8)), { heal: 0.06 },
        'Colo de Cinzas', { heal: 0.05, hp: 0.03 }, when('half', 'once', 'Última Prece', 'holy', heal('allies', 2.5), status('allies', 'guard', 0.15, 6))) },
      { id: 'b', className: 'Oráculo da Ruína', lore: 'Viu o fim, e gostou do que viu.', nodes: [
        active('b1', skill('Maldição Sussurrada', 'dark', 9, dmg('enemy', 2.6), status('enemy', 'vulnerable', 0.25, 6)), { atk: 0.3 }),
        passive('b2', 'Língua Bifurcada', { atk: 0.05 }),
        passive('b3', 'Presságio', { skill: 0.06 }),
        technique('b6', when('skill', 3, 'Sussurro Repetido', 'dark', status('enemies', 'poison', 0.35, 5))),
        active('b4', skill('Profecia do Fim', 'dark', 20, dmg('enemies', 2.4), status('enemies', 'weaken', 0.25, 7), status('enemies', 'poison', 0.5, 7))),
        dogma('b7', 'Olho do Fim', { skill: 0.3, heal: -0.15 }),
        dogma('b8', 'Coro da Ruína', { cdr: 0.08 }, when('kill', 1, 'Coro da Ruína', 'dark', status('enemies', 'vulnerable', 0.2, 6), rush('allies', 1))),
        echo('b5'),
      ], rise: rise('b', 'Boca do Fim', 'Ela fala, e a coisa termina.', skill('Última Palavra', 'dark', 26, dmg('enemies', 3.8), status('enemies', 'vulnerable', 0.25, 8)), { skill: 0.12, atk: 0.2 },
        'Sílabas Mortas', { skill: 0.05, cdr: 0.015 }, when('skill', 4, 'Amém', 'dark', dmg('weakest', 2, { execute: 2 }))) },
      { id: 'c', className: 'Irmã do Flagelo', lore: 'A dor é uma oração que sempre chega.', nodes: [
        active('c1', skill('Açoite Penitente', 'blood', 8, dmg('enemy', 2.4, { drain: 0.6 })), { atk: 0.35 }),
        passive('c2', 'Cilício', { atk: 0.04, thorns: 0.03 }),
        passive('c3', 'Fervor', { haste: 0.04 }),
        technique('c6', when('attack', 3, 'Gota por Gota', 'blood', heal('hurt', 1.4))),
        active('c4', skill('Procissão Sangrenta', 'blood', 20, dmg('enemies', 2.2, { hits: 2, drain: 0.5 }), status('allies', 'rally', 0.2, 6))),
        dogma('c7', 'Êxtase', { haste: 0.2, heal: -0.1 }, when('low', 'once', 'Êxtase', 'blood', heal('allies', 3), status('self', 'haste', 0.5, 8))),
        dogma('c8', 'Carne Ofertada', { hp: 0.15, lifesteal: 0.04 }, when('struck', 4, 'Carne Ofertada', 'blood', heal('allies', 1), dmg('enemy', 0.8))),
        echo('c5'),
      ], rise: rise('c', 'Santa dos Espinhos', 'Coroaram-na para zombar. Ela agradeceu.', skill('Coroa de Espinhos', 'blood', 26, dmg('enemies', 4, { drain: 0.6 }), status('enemies', 'bleed', 0.5, 6)), { atk: 0.25 },
        'Pele Aberta', { lifesteal: 0.015, atk: 0.04 }, when('attack', 5, 'Estigma Vivo', 'holy', dmg('enemies', 0.9, { drain: 0.4 }))) },
    ],
  },
  pyromancer: {
    name: 'Ignar', className: 'Piromante', lore: 'Carrega nas mãos a última brasa de uma cidade.',
    hp: 65, atk: 12, interval: 1.8, threat: 1, unlockStage: 1,
    innate: skill('Chuva de Cinzas', 'fire', 6.5, dmg('enemies', 1.3)),
    trait: when('attack', 3, 'Brasa Acumulada', 'fire', dmg('enemy', 0.5, { vs: { status: 'burn', bonus: 1 } }), status('enemy', 'burn', 0.25, 4)),
    trunk: [
      passive('t1', 'Sangue Fervente', { atk: 0.04 }),
      active('t2', skill('Brasa Viva', 'fire', 8, dmg('enemy', 1.8), status('enemy', 'burn', 0.5, 5))),
      passive('t3', 'Fôlego de Fornalha', { haste: 0.04 }),
    ],
    paths: [
      { id: 'a', className: 'Arauto da Brasa', lore: 'O mundo começou no fogo. Ele quer ver de novo.', nodes: [
        active('a1', skill('Coluna de Fogo', 'fire', 10, dmg('enemies', 1.5), status('enemies', 'burn', 0.35, 5)), { atk: 0.38, hp: 0.1 }),
        passive('a2', 'Pele em Carvão', { skill: 0.06 }),
        passive('a3', 'Combustão', { crit: 0.02, critDmg: 0.06 }),
        technique('a6', when('crit', 2, 'Rastilho', 'fire', status('enemies', 'burn', 0.3, 4))),
        active('a4', skill('Primeira Chama', 'fire', 22, dmg('enemies', 5), status('enemies', 'burn', 0.7, 6))),
        dogma('a7', 'Incêndio', { skill: 0.1 }, when('attack', 5, 'Incêndio', 'fire', dmg('enemies', 1, { vs: { status: 'burn', bonus: 1 } }))),
        dogma('a8', 'Supernova', { atk: 0.2, hp: -0.12 }, when('low', 'once', 'Supernova', 'fire', dmg('enemies', 6))),
        echo('a5'),
      ], rise: rise('a', 'Sol Encarnado', 'Não carrega mais a brasa. É carregado por ela.', skill('Aurora Final', 'fire', 27, dmg('enemies', 7), status('enemies', 'burn', 0.8, 6)), { atk: 0.3, hp: 0.1 },
        'Núcleo Branco', { skill: 0.05, atk: 0.05 }, when('attack', 6, 'Erupção Solar', 'fire', dmg('enemies', 1.3))) },
      { id: 'b', className: 'Forjador de Almas', lore: 'Tempera guerreiros como quem tempera aço.', nodes: [
        active('b1', skill('Têmpera', 'fire', 12, status('allies', 'rally', 0.2, 6)), { hp: 0.1 }),
        passive('b2', 'Martelo Paciente', { cdr: 0.03 }),
        passive('b3', 'Liga Viva', { atk: 0.03, hp: 0.04 }),
        technique('b6', when('skill', 2, 'Faísca na Lâmina', 'fire', rush('allies', 0.8))),
        active('b4', skill('Coração da Forja', 'fire', 24, status('allies', 'rally', 0.3, 8), status('allies', 'haste', 0.25, 8), shield('allies', 0.25))),
        dogma('b7', 'Aço Vivo', { hp: 0.08 }, when('start', 1, 'Aço Vivo', 'fire', shield('allies', 0.13), status('allies', 'guard', 0.08, 8))),
        dogma('b8', 'Bigorna do Mundo', { cdr: 0.08, atk: -0.08 }, when('attack', 4, 'Bigorna do Mundo', 'fire', status('allies', 'rally', 0.18, 4))),
        echo('b5'),
      ], rise: rise('b', 'Ferreiro dos Deuses', 'Os deuses de Vhar não tinham armas. Agora têm medo.', skill('Arma Sem Nome', 'fire', 28, status('allies', 'rally', 0.35, 10), status('allies', 'haste', 0.2, 10), rush('allies', 3)), { hp: 0.06 },
        'Aço Estelar', { cdr: 0.02, hp: 0.03 }, when('skill', 3, 'Têmpera Divina', 'fire', shield('allies', 0.12))) },
      { id: 'c', className: 'Senhor da Fumaça', lore: 'Onde há fumaça, houve alguém.', nodes: [
        active('c1', skill('Cortina de Fuligem', 'dark', 10, dmg('enemies', 0.9), status('enemies', 'weaken', 0.2, 6)), { guard: 0.05 }),
        passive('c2', 'Pulmão de Forneiro', { hp: 0.05 }),
        passive('c3', 'Cinza nos Olhos', { skill: 0.06 }),
        technique('c6', when('struck', 3, 'Sumir na Fumaça', 'dark', status('self', 'guard', 0.3, 3), status('enemy', 'weaken', 0.15, 4))),
        active('c4', skill('Noite de Cárdia', 'fire', 21, dmg('enemies', 2.2), status('enemies', 'weaken', 0.3, 8), status('enemies', 'burn', 0.5, 6))),
        dogma('c7', 'Sufocar', { skill: 0.2 }, when('skill', 2, 'Sufocar', 'dark', dmg('enemies', 1.2, { vs: { status: 'weaken', bonus: 1 } }))),
        dogma('c8', 'Vela ao Contrário', { cdr: 0.06, hp: 0.1 }, when('start', 1, 'Vela ao Contrário', 'dark', status('enemies', 'weaken', 0.22, 7), status('allies', 'haste', 0.1, 8))),
        echo('c5'),
      ], rise: rise('c', 'Véu de Cárdia', 'A cidade inteira anda atrás dele.', skill('Cidade em Cinzas', 'fire', 27, dmg('enemies', 3), status('enemies', 'stun', 0, 1.5), status('enemies', 'weaken', 0.3, 8)), { skill: 0.12 },
        'Mil Vizinhos', { guard: 0.01, skill: 0.04 }, when('skill', 3, 'Vozes na Fumaça', 'dark', status('enemies', 'vulnerable', 0.18, 5))) },
    ],
  },
  huntress: {
    name: 'Sylva', className: 'Caçadora Maldita', lore: 'Persegue a fera que veste o seu rosto.',
    hp: 76, atk: 12, interval: 1.2, threat: 1, unlockStage: 5,
    innate: skill('Flecha Negra', 'arrow', 6, dmg('weakest', 3.2)),
    trait: when('crit', 2, 'Rastro de Sangue', 'arrow', status('enemy', 'bleed', 0.3, 4), rush('self', 0.6)),
    trunk: [
      passive('t1', 'Pulso Firme', { crit: 0.02 }),
      active('t2', skill('Chuva de Espinhos', 'arrow', 10, dmg('enemies', 0.9), status('enemies', 'bleed', 0.25, 5))),
      passive('t3', 'Passo de Névoa', { haste: 0.04 }),
    ],
    paths: [
      { id: 'a', className: 'Olho do Corvo', lore: 'Uma flecha. Um nome riscado.', nodes: [
        active('a1', skill('Tiro Perfurante', 'arrow', 9, dmg('enemy', 4)), { crit: 0.08, atk: 0.1 }),
        passive('a2', 'Mira Cruel', { critDmg: 0.1 }),
        passive('a3', 'Matadora de Gigantes', { boss: 0.06 }),
        technique('a6', when('start', 1, 'Marca do Corvo', 'dark', status('enemies', 'vulnerable', 0.2, 8))),
        active('a4', skill('Caçada Sem Lua', 'arrow', 20, dmg('weakest', 2.6, { hits: 4, execute: 1.8 }))),
        dogma('a7', 'Um Só Tiro', { critDmg: 0.6, haste: -0.12 }),
        dogma('a8', 'Revoada', {}, when('crit', 3, 'Revoada', 'arrow', dmg('weakest', 0.7, { hits: 3 }))),
        echo('a5'),
      ], rise: rise('a', 'Morte Alada', 'Os corvos pararam de seguir a caça. Agora seguem Sylva.', skill('Flecha do Último Nome', 'arrow', 25, dmg('weakest', 9, { execute: 2 })), { crit: 0.06, atk: 0.12 },
        'Pena Negra', { crit: 0.015, critDmg: 0.05 }, when('kill', 1, 'Próxima Presa', 'arrow', dmg('weakest', 2), rush('self', 2))) },
      { id: 'b', className: 'Espinho Pútrido', lore: 'Aprendeu com o pântano a ter paciência.', nodes: [
        active('b1', skill('Névoa Pútrida', 'poison', 10, status('enemies', 'poison', 0.5, 8)), { atk: 0.28 }),
        passive('b2', 'Glândula Negra', { skill: 0.06 }),
        passive('b3', 'Pressa da Praga', { cdr: 0.03 }),
        technique('b6', when('kill', 1, 'Contágio', 'poison', status('enemies', 'poison', 0.6, 6))),
        active('b4', skill('Praga Rainha', 'poison', 22, dmg('enemies', 1.5), status('enemies', 'poison', 1, 8), status('enemies', 'weaken', 0.2, 8))),
        dogma('b7', 'Peçonha Lenta', { skill: 0.25, crit: -0.04 }, when('attack', 4, 'Peçonha Lenta', 'poison', status('enemy', 'poison', 0.5, 5))),
        dogma('b8', 'Carne Fraca', {}, when('attack', 5, 'Carne Fraca', 'arrow', dmg('enemy', 1.6, { vs: { status: 'poison', bonus: 1.2 } }))),
        echo('b5'),
      ], rise: rise('b', 'Rainha do Brejo', 'O Brejo esperou por séculos. Era por ela.', skill('Maré Podre', 'poison', 27, dmg('enemies', 2.5), status('enemies', 'poison', 1.3, 8), status('enemies', 'vulnerable', 0.15, 8)), { skill: 0.12 },
        'Sangue Verde', { skill: 0.05, hp: 0.03 }, when('skill', 3, 'Esporos', 'poison', status('enemies', 'poison', 0.6, 6))) },
      { id: 'c', className: 'Fera Desperta', lore: 'Parou de perguntar qual das duas ela era.', nodes: [
        active('c1', skill('Bote', 'blood', 7, dmg('enemy', 3.1), status('enemy', 'bleed', 0.4, 5)), { hp: 0.15, atk: 0.22, lifesteal: 0.03 }),
        passive('c2', 'Garras Longas', { atk: 0.04 }),
        passive('c3', 'Fome Antiga', { haste: 0.04, lifesteal: 0.005 }),
        technique('c6', when('crit', 2, 'Cheiro de Medo', 'blood', status('self', 'haste', 0.25, 4))),
        active('c4', skill('Noite de Caça', 'blood', 19, dmg('weakest', 1.6, { hits: 4, drain: 0.3, vs: { status: 'bleed', bonus: 0.4 } }))),
        dogma('c7', 'Sem Coleira', { haste: 0.2, guard: -0.08 }, when('kill', 1, 'Sem Coleira', 'blood', heal('self', 4), status('self', 'rally', 0.3, 6))),
        dogma('c8', 'Pele de Loba', { hp: 0.2, guard: 0.05 }, when('struck', 4, 'Pele de Loba', 'blood', dmg('enemy', 1.4), status('enemy', 'bleed', 0.4, 4))),
        echo('c5'),
      ], rise: rise('c', 'Lua Faminta', 'Quando ela uiva, a lua olha para outro lado.', skill('Uivo da Lua Cheia', 'blood', 25, dmg('enemies', 3.2, { drain: 0.3 }), status('self', 'haste', 0.5, 10), status('allies', 'rally', 0.2, 8)), { atk: 0.25 },
        'Presas', { critDmg: 0.05, lifesteal: 0.01 }, when('attack', 5, 'Dilacerar', 'blood', dmg('enemy', 2, { vs: { status: 'bleed', bonus: 1 } }))) },
    ],
  },
  necromancer: {
    name: 'Vesper', className: 'Necromante', lore: 'Nunca está só. Nunca mais.',
    hp: 85, atk: 13, interval: 1.6, threat: 1, unlockStage: 12,
    innate: skill('Ceifar Almas', 'dark', 7, dmg('enemy', 2.4, { drain: 0.4 })),
    trait: when('skill', 2, 'Espírito Servo', 'dark', dmg('weakest', 1, { drain: 0.5 })),
    trunk: [
      passive('t1', 'Pacto de Medula', { hp: 0.03, atk: 0.02 }),
      active('t2', skill('Mãos do Sepulcro', 'bone', 13, dmg('enemies', 0.7), status('enemies', 'stun', 0, 1.2))),
      passive('t3', 'Sede dos Mortos', { lifesteal: 0.02 }),
    ],
    paths: [
      { id: 'a', className: 'Lorde do Ossário', lore: 'Seu exército cabe num saco de ossos.', nodes: [
        active('a1', skill('Armadura de Ossário', 'bone', 12, shield('allies', 0.16)), { hp: 0.12 }),
        passive('a2', 'Coroa de Costelas', { heal: 0.05 }),
        passive('a3', 'Marcha Incansável', { haste: 0.03, regen: 0.002 }),
        technique('a6', when('kill', 1, 'Erguer os Caídos', 'bone', dmg('enemies', 0.7), shield('allies', 0.08))),
        active('a4', skill('Legião', 'bone', 22, dmg('enemies', 1.1, { hits: 4 }))),
        dogma('a7', 'Pacto de Retorno', { hp: 0.05 }, when('fallen', 'once', 'Pacto de Retorno', 'bone', revive(0.3), status('allies', 'rally', 0.25, 6))),
        dogma('a8', 'Exército Inquieto', { atk: 0.25, hp: 0.06 }, when('skill', 2, 'Exército Inquieto', 'bone', dmg('enemies', 0.6, { hits: 3 }))),
        echo('a5'),
      ], rise: rise('a', 'Imperador dos Ossos', 'A corte morta procurava um trono. Ele se sentou no chão, e bastou.', skill('Exército Sem Fim', 'bone', 27, dmg('enemies', 1.3, { hits: 5 }), shield('allies', 0.15)), { hp: 0.12 },
        'Trono de Vértebras', { hp: 0.05, atk: 0.03 }, when('skill', 3, 'Guarda Imperial', 'bone', dmg('weakest', 1.2), shield('allies', 0.08))) },
      { id: 'b', className: 'Tecelão do Vazio', lore: 'Costura almas com o escuro entre as estrelas.', nodes: [
        active('b1', skill('Fenda Faminta', 'dark', 10, dmg('enemies', 1.7), status('enemies', 'vulnerable', 0.12, 5)), { atk: 0.25 }),
        passive('b2', 'Fio de Sombra', { skill: 0.06 }),
        passive('b3', 'Eco do Nada', { cdr: 0.03 }),
        technique('b6', when('crit', 2, 'Rasgo no Véu', 'dark', status('enemy', 'vulnerable', 0.15, 5), rush('self', 1))),
        active('b4', skill('Eclipse da Alma', 'dark', 20, dmg('enemies', 3.2, { drain: 0.35 }))),
        dogma('b7', 'Devorador', { lifesteal: 0.05, hp: 0.08 }, when('kill', 1, 'Devorador', 'dark', heal('self', 5), status('self', 'rally', 0.25, 8))),
        dogma('b8', 'Silêncio Absoluto', { skill: 0.08 }, when('skill', 3, 'Silêncio Absoluto', 'dark', status('enemies', 'stun', 0, 0.8), status('enemies', 'weaken', 0.15, 5))),
        echo('b5'),
      ], rise: rise('b', 'Estrela Morta', 'Ainda brilha. É só a luz chegando atrasada.', skill('Horizonte', 'dark', 26, dmg('enemies', 5, { drain: 0.3 }), status('enemies', 'weaken', 0.25, 8)), { atk: 0.12 },
        'Gravidade', { skill: 0.05, critDmg: 0.05 }, when('crit', 3, 'Colapso', 'dark', dmg('enemies', 1.2))) },
      { id: 'c', className: 'Escriba dos Nomes', lore: 'Quem está no livro, atende.', nodes: [
        active('c1', skill('Riscar o Nome', 'dark', 9, dmg('weakest', 2.6, { execute: 1.8 })), { cdr: 0.05 }),
        passive('c2', 'Tinta de Cinza', { skill: 0.05 }),
        passive('c3', 'Caligrafia Firme', { cdr: 0.03 }),
        technique('c6', when('kill', 1, 'Mais uma Linha', 'holy', rush('allies', 1.2), heal('allies', 0.8))),
        active('c4', skill('Ler em Voz Alta', 'dark', 21, status('enemies', 'vulnerable', 0.25, 8), dmg('enemies', 2.4), status('allies', 'haste', 0.2, 8))),
        dogma('c7', 'Página do Rei', { boss: 0.2 }, when('start', 1, 'Página do Rei', 'dark', status('enemies', 'vulnerable', 0.2, 10))),
        dogma('c8', 'Nota de Rodapé', { cdr: 0.06, hp: 0.06 }, when('skill', 3, 'Nota de Rodapé', 'dark', dmg('weakest', 1.4), rush('allies', 0.6))),
        echo('c5'),
      ], rise: rise('c', 'Autor do Silêncio', 'Escreve o fim primeiro. O resto obedece.', skill('Ponto Final', 'dark', 25, dmg('weakest', 8, { execute: 2.2 }), status('weakest', 'stun', 0, 1.5)), { skill: 0.12 },
        'Capa de Pele', { skill: 0.04, guard: 0.01 }, when('skill', 4, 'Epílogo', 'dark', status('enemies', 'vulnerable', 0.15, 5), rush('allies', 0.8))) },
    ],
  },
  executioner: {
    name: 'Kael', className: 'Carrasco', lore: 'Contou cada cabeça. Falta a dele.',
    hp: 110, atk: 17, interval: 1.9, threat: 2.5, unlockStage: 22,
    innate: skill('Sentença', 'blade', 6.5, dmg('weakest', 2.2, { execute: 2.5 })),
    trait: when('kill', 1, 'Próximo da Fila', 'blade', status('self', 'rally', 0.3, 6), rush('self', 2)),
    trunk: [
      passive('t1', 'Braço de Cadafalso', { atk: 0.04 }),
      active('t2', skill('Corte Aberto', 'blood', 9, dmg('enemy', 1.7), status('enemy', 'bleed', 0.6, 5))),
      passive('t3', 'Couro Curtido', { hp: 0.04, guard: 0.01 }),
    ],
    paths: [
      { id: 'a', className: 'Algoz Escarlate', lore: 'O sangue é a única tinta que não desbota.', nodes: [
        active('a1', skill('Banho Rubro', 'blood', 10, dmg('enemies', 1.7, { drain: 0.3 }), status('enemies', 'bleed', 0.3, 5)), { lifesteal: 0.05, atk: 0.2 }),
        passive('a2', 'Fome de Machado', { lifesteal: 0.02 }),
        passive('a3', 'Frenesi', { haste: 0.05 }),
        technique('a6', when('crit', 1, 'Cheiro de Sangue', 'blood', status('enemy', 'bleed', 0.35, 4))),
        active('a4', skill('Colheita Vermelha', 'blood', 20, dmg('enemies', 3.4, { execute: 1.8, drain: 0.25 }))),
        dogma('a7', 'Fúria Rubra', { haste: 0.18, guard: -0.04 }, when('low', 'once', 'Fúria Rubra', 'blood', heal('self', 5), status('self', 'haste', 0.6, 8))),
        dogma('a8', 'Banquete', { lifesteal: 0.02, hp: 0.05 }, when('attack', 4, 'Banquete', 'blood', dmg('enemies', 1.1, { drain: 0.3, vs: { status: 'bleed', bonus: 1 } }))),
        echo('a5'),
      ], rise: rise('a', 'Santo da Carnificina', 'Há quem reze para ele. Por via das dúvidas.', skill('Missa Vermelha', 'blood', 25, dmg('enemies', 4.6, { execute: 1.6, drain: 0.35 })), { atk: 0.25 },
        'Avental Santo', { lifesteal: 0.01, atk: 0.04 }, when('attack', 5, 'Hóstia Crua', 'blood', dmg('enemies', 1.1), heal('self', 1.5))) },
      { id: 'b', className: 'Juiz de Ferro', lore: 'A lei morreu. A pena continua.', nodes: [
        active('b1', skill('Martelo da Lei', 'blade', 10, dmg('enemy', 2.6), status('enemy', 'stun', 0, 2)), { hp: 0.12, atk: 0.1 }),
        passive('b2', 'Peso da Culpa', { boss: 0.06 }),
        passive('b3', 'Toga de Chumbo', { guard: 0.02 }),
        technique('b6', when('skill', 2, 'Precedente', 'blade', status('enemy', 'weaken', 0.2, 5))),
        active('b4', skill('Veredito Final', 'blade', 20, dmg('enemy', 7, { execute: 2 }), status('enemy', 'vulnerable', 0.25, 6))),
        dogma('b7', 'Pena Capital', { boss: 0.25, haste: -0.08 }),
        dogma('b8', 'Tribunal de Ferro', { hp: 0.12, guard: 0.03 }, when('struck', 8, 'Tribunal de Ferro', 'blade', dmg('enemy', 1.6), status('enemy', 'stun', 0, 0.8))),
        echo('b5'),
      ], rise: rise('b', 'Última Lei', 'Sobrou um só artigo, e ele o carrega na mão.', skill('Sentença sem Recurso', 'blade', 25, dmg('enemy', 10, { execute: 2 }), status('enemy', 'vulnerable', 0.3, 8)), { boss: 0.1, atk: 0.12 },
        'Martelo de Chumbo', { boss: 0.05, hp: 0.04 }, when('skill', 3, 'Caso Encerrado', 'blade', dmg('enemy', 1.8), status('enemy', 'stun', 0, 0.8))) },
      { id: 'c', className: 'Carcereiro das Mil Chaves', lore: 'Ninguém foge. Nem ele.', nodes: [
        active('c1', skill('Corrente Curta', 'bone', 9, dmg('enemies', 1.1), status('enemies', 'weaken', 0.15, 5), status('self', 'taunt', 1, 5)), { hp: 0.1 }),
        passive('c2', 'Grilhões', { guard: 0.02 }),
        passive('c3', 'Peso Morto', { thorns: 0.05, hp: 0.03 }),
        technique('c6', when('struck', 6, 'Volta na Chave', 'blade', shield('self', 0.1), dmg('enemy', 1))),
        active('c4', skill('Masmorra', 'bone', 21, dmg('enemies', 2.4), status('enemies', 'stun', 0, 1.5), shield('self', 0.25))),
        dogma('c7', 'Cela Solitária', { atk: 0.12 }, when('attack', 4, 'Cela Solitária', 'blade', dmg('enemy', 1.2), status('enemy', 'weaken', 0.25, 5))),
        dogma('c8', 'Mil Chaves', { hp: 0.08, haste: -0.08 }, when('half', 'once', 'Mil Chaves', 'bone', shield('allies', 0.12), status('allies', 'guard', 0.1, 8), status('self', 'taunt', 1, 8))),
        echo('c5'),
      ], rise: rise('c', 'Portão do Inferno', 'Do lado de dentro, alguém bate. Ele não abre.', skill('Trancar o Mundo', 'bone', 27, dmg('enemies', 3), status('enemies', 'stun', 0, 2), status('allies', 'guard', 0.3, 8)), { hp: 0.08 },
        'Ferro Vivo', { hp: 0.04, thorns: 0.04 }, when('struck', 9, 'Ninguém Sai', 'bone', dmg('enemies', 1.5), status('self', 'guard', 0.25, 4))) },
    ],
  },
};

// ---------- Inimigos e zonas ----------

export type EnemyId = 'hollow' | 'hound' | 'archer' | 'hanged' | 'witch' | 'leech' | 'acolyte' | 'wraith' | 'sentinel' | 'ashborn' | 'hellhound' | 'demon'
  | 'gravedigger' | 'drowned' | 'bellringer' | 'pyreknight'
  | 'frozen' | 'frostwolf' | 'widow' | 'rimeguard' | 'faceless' | 'stag' | 'maskwitch' | 'woodwose'
  | 'courtier' | 'mourner' | 'pikeman' | 'mason' | 'cinderlord' | 'squire' | 'seer' | 'torchbearer';

/** `veteran`: habilidade que só aparece a partir do segundo ciclo. */
export interface EnemyDef { name: string; hp: number; atk: number; interval: number; skill?: Skill; veteran?: Skill }

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  hollow: { name: 'Soldado Vazio', hp: 42, atk: 7, interval: 1.8, veteran: skill('Estocada Cega', 'blade', 10, dmg('enemy', 1.8)) },
  hound: { name: 'Cão Descarnado', hp: 30, atk: 5, interval: 1.1, veteran: skill('Dentes Soltos', 'blood', 9, status('enemy', 'bleed', 0.5, 4)) },
  archer: { name: 'Arqueiro Sem Olhos', hp: 32, atk: 8, interval: 1.9, veteran: skill('Saraivada', 'arrow', 11, dmg('enemies', 0.6)) },
  hanged: { name: 'Enforcado', hp: 55, atk: 7, interval: 2, skill: skill('Abraço Podre', 'poison', 9, status('enemy', 'poison', 0.4, 4)) },
  witch: { name: 'Bruxa do Lodo', hp: 36, atk: 9, interval: 2, skill: skill('Mau-olhado', 'poison', 10, status('enemy', 'weaken', 0.2, 4)) },
  leech: { name: 'Fera do Brejo', hp: 46, atk: 6, interval: 1.3, veteran: skill('Sugar', 'blood', 10, dmg('enemy', 1.4, { drain: 1 })) },
  acolyte: { name: 'Acólito do Véu', hp: 38, atk: 9, interval: 2, skill: skill('Cântico', 'holy', 10, heal('hurt', 3)) },
  wraith: { name: 'Espectro', hp: 40, atk: 9, interval: 1.6, veteran: skill('Toque Gelado', 'dark', 10, dmg('enemy', 1.2), status('enemy', 'weaken', 0.2, 4)) },
  sentinel: { name: 'Sentinela Oca', hp: 68, atk: 9, interval: 2.2, skill: skill('Guarda Alta', 'bone', 12, shield('self', 0.2)) },
  ashborn: { name: 'Nascido das Cinzas', hp: 46, atk: 9, interval: 1.7, veteran: skill('Sopro de Cinza', 'fire', 10, status('enemies', 'burn', 0.2, 4)) },
  hellhound: { name: 'Mastim de Brasa', hp: 38, atk: 7, interval: 1.1, skill: skill('Mordida em Brasa', 'fire', 9, status('enemy', 'burn', 0.4, 4)) },
  demon: { name: 'Demônio Menor', hp: 66, atk: 11, interval: 2.1, veteran: skill('Garra Incandescente', 'fire', 11, dmg('enemy', 1.6), status('enemy', 'vulnerable', 0.15, 5)) },
  gravedigger: { name: 'Coveiro de Vhar', hp: 74, atk: 9, interval: 2.4, skill: skill('Cova Rasa', 'bone', 10, dmg('enemy', 1.4), status('enemy', 'weaken', 0.15, 5)) },
  drowned: { name: 'Cavaleiro Afogado', hp: 80, atk: 9, interval: 2.3, skill: skill('Água Negra', 'poison', 11, status('enemies', 'poison', 0.2, 5)) },
  bellringer: { name: 'Sineiro Mudo', hp: 80, atk: 10, interval: 2.4, skill: skill('Dobre Fúnebre', 'holy', 12, dmg('enemies', 0.4), status('enemy', 'stun', 0, 1.2)) },
  pyreknight: { name: 'Cavaleiro da Pira', hp: 86, atk: 11, interval: 2.3, skill: skill('Varredura em Chamas', 'fire', 10, dmg('enemies', 0.6), status('enemies', 'burn', 0.12, 4)) },

  frozen: { name: 'Peregrino Congelado', hp: 50, atk: 9, interval: 1.9, skill: skill('Toque de Gelo', 'frost', 10, dmg('enemy', 1), status('enemy', 'weaken', 0.15, 4)) },
  frostwolf: { name: 'Lobo da Nevasca', hp: 42, atk: 8, interval: 1.1, veteran: skill('Uivo Branco', 'frost', 11, status('allies', 'haste', 0.2, 5)) },
  widow: { name: 'Viúva do Gelo', hp: 42, atk: 10, interval: 2, skill: skill('Pranto Congelado', 'frost', 11, status('enemies', 'weaken', 0.12, 5)) },
  rimeguard: { name: 'Guarda da Geada', hp: 88, atk: 11, interval: 2.4, skill: skill('Martelo de Gelo', 'frost', 11, dmg('enemy', 1.4), status('enemy', 'stun', 0, 1)) },
  faceless: { name: 'Sem-Rosto', hp: 52, atk: 10, interval: 1.6, veteran: skill('Rosto Emprestado', 'dark', 11, heal('self', 4), status('self', 'rally', 0.2, 5)) },
  stag: { name: 'Cervo Oco', hp: 54, atk: 9, interval: 1.5, skill: skill('Investida', 'blade', 10, dmg('enemy', 1.5)) },
  maskwitch: { name: 'Mascareira', hp: 44, atk: 11, interval: 2, skill: skill('Riso de Madeira', 'dark', 10, status('enemy', 'vulnerable', 0.18, 5)) },
  woodwose: { name: 'Lenhador Enraizado', hp: 92, atk: 11, interval: 2.3, skill: skill('Raiz e Machado', 'blood', 10, dmg('enemies', 0.55), status('enemy', 'bleed', 0.35, 5)) },
  courtier: { name: 'Cortesão de Ossos', hp: 54, atk: 10, interval: 1.7, veteran: skill('Reverência', 'bone', 10, dmg('enemies', 0.6)) },
  mourner: { name: 'Carpideira', hp: 44, atk: 10, interval: 2, skill: skill('Choro Antigo', 'holy', 10, heal('hurt', 3)) },
  pikeman: { name: 'Lanceiro da Cripta', hp: 64, atk: 11, interval: 1.9, skill: skill('Estocada Longa', 'bone', 10, dmg('weakest', 1.3)) },
  mason: { name: 'Pedreiro de Crânios', hp: 94, atk: 12, interval: 2.5, skill: skill('Reboco de Osso', 'bone', 13, shield('allies', 0.1)) },
  cinderlord: { name: 'Rei Esquecido', hp: 62, atk: 11, interval: 1.9, veteran: skill('Coroa de Cinza', 'fire', 11, dmg('enemy', 1.5), status('self', 'rally', 0.2, 5)) },
  squire: { name: 'Escudeiro Calcinado', hp: 58, atk: 11, interval: 1.4, skill: skill('Corte em Brasa', 'fire', 10, dmg('enemy', 1.2), status('enemy', 'burn', 0.3, 4)) },
  seer: { name: 'Vidente Queimada', hp: 46, atk: 12, interval: 2, skill: skill('Olhar do Sol', 'holy', 11, dmg('enemies', 0.5)) },
  torchbearer: { name: 'Portador da Tocha', hp: 98, atk: 12, interval: 2.4, skill: skill('Incenso de Carne', 'fire', 12, status('enemies', 'burn', 0.14, 5), status('allies', 'rally', 0.12, 5)) },
};

// ---------- Elites ----------

export type EliteId = 'armored' | 'frantic' | 'vampire' | 'thorned' | 'colossal' | 'cursed';
export interface EliteDef { name: string; text: string; color: number; hp: number; atk: number; mods: Partial<Mods>; trigger?: Trigger }
export const ELITES: Record<EliteId, EliteDef> = {
  armored: { name: 'Blindado', text: 'Recebe 30% menos dano.', color: 0xb9c4d8, hp: 1.3, atk: 1, mods: { guard: 0.3 } },
  frantic: { name: 'Frenético', text: 'Ataca 45% mais rápido.', color: 0xff5a48, hp: 1.3, atk: 1, mods: { haste: 0.45 } },
  vampire: { name: 'Vampírico', text: 'Cura-se com metade do dano que causa.', color: 0xc0222f, hp: 1.4, atk: 1.1, mods: { lifesteal: 0.5 } },
  thorned: { name: 'Espinhoso', text: 'Devolve 12% do dano que recebe.', color: 0xd9a05a, hp: 1.4, atk: 1, mods: { thorns: 0.12 } },
  colossal: { name: 'Colossal', text: 'Tem mais que o dobro da vida e bate mais forte.', color: 0xf2e6a0, hp: 2.2, atk: 1.2, mods: {} },
  cursed: { name: 'Amaldiçoado', text: 'Ao cair à metade da vida, amaldiçoa todo o grupo.', color: 0xb35ad6, hp: 1.5, atk: 1, mods: {},
    trigger: when('half', 'once', 'Maldição Solta', 'dark', status('enemies', 'weaken', 0.2, 6), status('enemies', 'poison', 0.2, 6)) },
};

export type Scenery = 'ramparts' | 'swamp' | 'cathedral' | 'abyss' | 'frost' | 'grove' | 'crypt' | 'altar';

/** `wrath`: segunda fase, na metade da vida. `later`: habilidade a mais a partir do segundo ciclo. */
export interface BossDef { sprite: string; name: string; interval: number; skills: Skill[]; wrath: Trigger; later: Skill }
/** `heavy`: inimigo pesado que surge na segunda metade da zona. */
export interface ZoneDef { name: string; scenery: Scenery; enemies: EnemyId[]; heavy: EnemyId; boss: BossDef }

export const ZONES: ZoneDef[] = [
  { name: 'Muralhas de Vhar', scenery: 'ramparts', enemies: ['hollow', 'hound', 'archer'], heavy: 'gravedigger', boss: {
    sprite: 'bossKing', name: 'Oswin, Rei Sem Túmulo', interval: 2,
    skills: [skill('Varredura Real', 'blade', 8, dmg('enemies', 0.75)), skill('Decreto', 'dark', 13, status('enemies', 'weaken', 0.15, 5))],
    wrath: when('half', 'once', 'O Rei Se Levanta', 'blade', shield('self', 0.12), status('self', 'rally', 0.25, 12)),
    later: skill('Guarda Póstuma', 'bone', 16, shield('self', 0.08), dmg('enemy', 1.6)) } },
  { name: 'Brejo dos Enforcados', scenery: 'swamp', enemies: ['hanged', 'leech', 'witch'], heavy: 'drowned', boss: {
    sprite: 'bossWitch', name: 'Mãe Helga do Lodo', interval: 1.9,
    skills: [skill('Hálito do Brejo', 'poison', 9, status('enemies', 'poison', 0.22, 5)), skill('Raízes', 'poison', 12, dmg('enemy', 1.5), status('enemy', 'stun', 0, 1.5))],
    wrath: when('half', 'once', 'O Brejo Tem Fome', 'poison', status('enemies', 'poison', 0.3, 8), heal('self', 6)),
    later: skill('Corda no Pescoço', 'dark', 16, dmg('weakest', 1.8), status('weakest', 'weaken', 0.25, 5)) } },
  { name: 'Catedral do Véu', scenery: 'cathedral', enemies: ['acolyte', 'sentinel', 'wraith'], heavy: 'bellringer', boss: {
    sprite: 'bossSeraph', name: 'Irmã Ysolde, a Velada', interval: 1.7,
    skills: [skill('Ladainha', 'holy', 8, dmg('enemies', 0.7)), skill('Véu de Prata', 'holy', 14, shield('self', 0.06), status('self', 'haste', 0.25, 5))],
    wrath: when('half', 'once', 'O Véu Cai', 'holy', status('self', 'haste', 0.4, 12), dmg('enemies', 0.8)),
    later: skill('Penitência', 'holy', 16, status('enemies', 'vulnerable', 0.2, 6)) } },
  { name: 'Abismo da Brasa', scenery: 'abyss', enemies: ['ashborn', 'hellhound', 'demon'], heavy: 'pyreknight', boss: {
    sprite: 'bossDemon', name: 'Azgaroth, Cinza Faminta', interval: 2.2,
    skills: [skill('Erupção', 'fire', 8, dmg('enemies', 0.65), status('enemies', 'burn', 0.15, 4)), skill('Rugido', 'fire', 14, status('self', 'rally', 0.25, 6))],
    wrath: when('half', 'once', 'Fome Sem Fundo', 'fire', dmg('enemies', 0.9), status('enemies', 'burn', 0.2, 6), status('self', 'rally', 0.2, 12)),
    later: skill('Mundo em Brasa', 'fire', 16, dmg('enemies', 0.8), status('enemies', 'vulnerable', 0.12, 5)) } },
  { name: 'Ermo da Última Neve', scenery: 'frost', enemies: ['frozen', 'frostwolf', 'widow'], heavy: 'rimeguard', boss: {
    sprite: 'bossFrost', name: 'Bjarn, o Que Não Derreteu', interval: 2.3,
    skills: [skill('Avalanche', 'frost', 8, dmg('enemies', 0.7), status('enemies', 'weaken', 0.1, 4)), skill('Abraço do Inverno', 'frost', 14, dmg('enemy', 1.4), status('enemy', 'stun', 0, 1.2))],
    wrath: when('half', 'once', 'Nevasca', 'frost', dmg('enemies', 0.8), status('enemies', 'weaken', 0.2, 8), shield('self', 0.1)),
    later: skill('Sono Branco', 'frost', 16, dmg('weakest', 1.4), status('weakest', 'stun', 0, 1.5)) } },
  { name: 'Bosque dos Rostos', scenery: 'grove', enemies: ['faceless', 'stag', 'maskwitch'], heavy: 'woodwose', boss: {
    sprite: 'bossBeast', name: 'Senna, a Que Veste Rostos', interval: 1.5,
    skills: [skill('Estraçalhar', 'blood', 8, dmg('enemies', 0.65), status('enemies', 'bleed', 0.12, 4)), skill('Rosto Conhecido', 'dark', 13, dmg('weakest', 1.5), status('weakest', 'weaken', 0.2, 5))],
    wrath: when('half', 'once', 'Todos os Rostos', 'blood', status('self', 'haste', 0.35, 12), dmg('enemies', 0.7), status('enemies', 'bleed', 0.2, 6)),
    later: skill('A Caçada', 'blood', 16, dmg('weakest', 1.8, { execute: 1.4 })) } },
  { name: 'Ossário Real', scenery: 'crypt', enemies: ['courtier', 'mourner', 'pikeman'], heavy: 'mason', boss: {
    sprite: 'bossScribe', name: 'Corvane, o Escrivão de Mil Mãos', interval: 1.9,
    skills: [skill('Inventário', 'bone', 8, dmg('enemies', 0.35, { hits: 2 })), skill('Nome Riscado', 'dark', 13, dmg('weakest', 1.2), status('enemies', 'vulnerable', 0.15, 6))],
    wrath: when('half', 'once', 'O Arquivo Se Abre', 'bone', shield('self', 0.12), dmg('enemies', 0.9), status('self', 'haste', 0.2, 12)),
    later: skill('Errata', 'dark', 16, heal('self', 5), dmg('enemies', 0.6)) } },
  { name: 'Altar do Primeiro Aceso', scenery: 'altar', enemies: ['cinderlord', 'squire', 'seer'], heavy: 'torchbearer', boss: {
    sprite: 'bossFirst', name: 'Vhar, o Primeiro Aceso', interval: 2,
    skills: [skill('Primeiro Fogo', 'fire', 8, dmg('enemies', 0.7), status('enemies', 'burn', 0.15, 4)), skill('Luz que Cega', 'holy', 13, dmg('enemy', 1.5), status('enemy', 'weaken', 0.2, 5))],
    wrath: when('half', 'once', 'Reacender', 'fire', heal('self', 8), status('self', 'rally', 0.3, 12), dmg('enemies', 0.8)),
    later: skill('Amanhecer', 'holy', 16, dmg('enemies', 0.9), status('enemies', 'vulnerable', 0.15, 5)) } },
];

export const STAGES_PER_ZONE = 10;
export const MAX_PARTY = 4;

export const BALANCE = {
  heroGrowth: 1.07,
  levelCostBase: 8,
  levelCostGrowth: 1.11,
  /** Crescimento dos inimigos por fase: começa em `from` e se aproxima de `to`, com `over` fases de escala.
   *  Depois de `turn` cada fase multiplica por `deep`: a descida é longa, e quem renasce precisa conseguir chegar ao fundo. */
  enemyGrowth: { from: 1.155, to: 1.21, over: 40, turn: 40, deep: 1.16 },
  /** Vida a mais dos inimigos, crescendo até esta fase: dá tempo de as habilidades aparecerem. */
  enemyToughness: { more: 0.5, by: 20 },
  /** Fases em que cada perigo passa a existir. */
  eliteStage: 12, wrathStage: 20, twinEliteStage: 45,
  goldPerEnemy: 5,
  goldGrowth: 1.12,
  bossHp: 230,
  bossAtk: 13,
  bossGold: 8,
  /** Combates mais longos que isso contam como derrota. */
  maxFightSeconds: 75,
  /** Pausa após o combate, antes de o grupo seguir viagem. */
  pauseSeconds: { victory: 0.7, defeat: 2.4 },
  marchSeconds: 2,
  /** Chefes têm entrada e morte próprias, que pedem mais tempo. */
  bossMarchSeconds: 3.3,
  bossVictorySeconds: 1.9,
};
