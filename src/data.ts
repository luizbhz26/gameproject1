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
  /** `power` multiplica o ataque. `execute` multiplica o dano abaixo de 35% de vida. `drain` cura o grupo com parte do dano. */
  | { do: 'damage'; to: Target; power: number; hits?: number; execute?: number; drain?: number }
  | { do: 'heal'; to: Target; power: number }
  /** `power` é a fração da vida máxima de quem conjura. */
  | { do: 'shield'; to: Target; power: number }
  /** Em burn, bleed, poison e regen, `value` multiplica o ataque por segundo. Nos demais, é um percentual. */
  | { do: 'status'; to: Target; status: StatusKind; value: number; time: number };

export type SkillFx = 'fire' | 'holy' | 'dark' | 'blade' | 'arrow' | 'poison' | 'bone' | 'blood';

export interface Skill { name: string; fx: SkillFx; cooldown: number; effects: Effect[] }

const dmg = (to: Target, power: number, extra: { hits?: number; execute?: number; drain?: number } = {}): Effect => ({ do: 'damage', to, power, ...extra });
const heal = (to: Target, power: number): Effect => ({ do: 'heal', to, power });
const shield = (to: Target, power: number): Effect => ({ do: 'shield', to, power });
const status = (to: Target, kind: StatusKind, value: number, time: number): Effect => ({ do: 'status', to, status: kind, value, time });
const skill = (name: string, fx: SkillFx, cooldown: number, ...effects: Effect[]): Skill => ({ name, fx, cooldown, effects });

// ---------- Talentos ----------

export interface TalentNode { id: string; name: string; ranks: number; mods?: Partial<Mods>; skill?: Skill }
/** Uma especialização: o primeiro talento é o juramento, que exclui o outro caminho. */
export interface Path { id: 'a' | 'b'; className: string; lore: string; nodes: TalentNode[] }

const passive = (id: string, name: string, mods: Partial<Mods>, ranks = 5): TalentNode => ({ id, name, ranks, mods });
const active = (id: string, s: Skill, mods?: Partial<Mods>): TalentNode => ({ id, name: s.name, ranks: 1, skill: s, mods });
/** Talento final repetível: os pontos nunca deixam de ter uso. */
const echo = (id: string): TalentNode => ({ id, name: 'Eco Sem Fim', ranks: 999, mods: { hp: 0.03, atk: 0.03 } });

export const OATH_LEVEL = 10;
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
  trunk: TalentNode[];
  paths: [Path, Path];
}

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    name: 'Aldric', className: 'Cavaleiro Caído', lore: 'Jurou guardar um rei que já não lembra o próprio nome.',
    hp: 130, atk: 8, interval: 1.5, threat: 5, unlockStage: 1,
    innate: skill('Muralha de Ossos', 'bone', 9, shield('self', 0.22), status('self', 'taunt', 1, 5)),
    trunk: [
      passive('t1', 'Couraça Ancestral', { hp: 0.05 }),
      active('t2', skill('Golpe de Escudo', 'blade', 8, dmg('enemy', 1.8), status('enemy', 'stun', 0, 1.5))),
      passive('t3', 'Vigília Eterna', { guard: 0.02 }),
    ],
    paths: [
      { id: 'a', className: 'Guardião do Túmulo', lore: 'A pedra não sente medo.', nodes: [
        active('a1', skill('Juramento de Pedra', 'holy', 12, shield('allies', 0.12)), { hp: 0.1 }),
        passive('a2', 'Espinhos de Ferro', { thorns: 0.08 }),
        passive('a3', 'Carne que Não Morre', { regen: 0.003, hp: 0.03 }),
        active('a4', skill('Último Bastião', 'holy', 22, shield('self', 0.35), status('allies', 'guard', 0.3, 6), status('self', 'taunt', 1, 6))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Cavaleiro do Eclipse', lore: 'Quando o sol se apagou, ele aprendeu a ver.', nodes: [
        active('b1', skill('Lâmina Eclipsada', 'dark', 9, dmg('enemies', 1.5), status('enemies', 'vulnerable', 0.12, 5)), { atk: 0.15 }),
        passive('b2', 'Fome da Lâmina', { lifesteal: 0.02, atk: 0.03 }),
        passive('b3', 'Olhar do Eclipse', { crit: 0.03 }),
        active('b4', skill('Sol Negro', 'dark', 20, dmg('enemies', 3.6), status('enemies', 'weaken', 0.25, 6))),
        echo('b5'),
      ] },
    ],
  },
  priestess: {
    name: 'Morwen', className: 'Sacerdotisa Profana', lore: 'Reza a um deus que só responde com sangue.',
    hp: 75, atk: 7, interval: 1.6, threat: 1, unlockStage: 1,
    innate: skill('Prece de Sangue', 'holy', 4.5, heal('hurt', 3.4)),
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
        active('a4', skill('Milagre Negado', 'holy', 24, heal('allies', 4), status('allies', 'guard', 0.2, 5))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Oráculo da Ruína', lore: 'Viu o fim, e gostou do que viu.', nodes: [
        active('b1', skill('Maldição Sussurrada', 'dark', 9, dmg('enemy', 2.6), status('enemy', 'vulnerable', 0.25, 6)), { atk: 0.2 }),
        passive('b2', 'Língua Bifurcada', { atk: 0.05 }),
        passive('b3', 'Presságio', { skill: 0.06 }),
        active('b4', skill('Profecia do Fim', 'dark', 20, dmg('enemies', 2.4), status('enemies', 'weaken', 0.25, 7), status('enemies', 'poison', 0.5, 7))),
        echo('b5'),
      ] },
    ],
  },
  pyromancer: {
    name: 'Ignar', className: 'Piromante', lore: 'Carrega nas mãos a última brasa de uma cidade.',
    hp: 65, atk: 12, interval: 1.8, threat: 1, unlockStage: 1,
    innate: skill('Chuva de Cinzas', 'fire', 6.5, dmg('enemies', 1.3)),
    trunk: [
      passive('t1', 'Sangue Fervente', { atk: 0.04 }),
      active('t2', skill('Brasa Viva', 'fire', 8, dmg('enemy', 1.8), status('enemy', 'burn', 0.5, 5))),
      passive('t3', 'Fôlego de Fornalha', { haste: 0.04 }),
    ],
    paths: [
      { id: 'a', className: 'Arauto da Brasa', lore: 'O mundo começou no fogo. Ele quer ver de novo.', nodes: [
        active('a1', skill('Coluna de Fogo', 'fire', 10, dmg('enemies', 1.1), status('enemies', 'burn', 0.35, 5)), { atk: 0.12 }),
        passive('a2', 'Pele em Carvão', { skill: 0.06 }),
        passive('a3', 'Combustão', { crit: 0.02, critDmg: 0.06 }),
        active('a4', skill('Primeira Chama', 'fire', 22, dmg('enemies', 4), status('enemies', 'burn', 0.7, 6))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Forjador de Almas', lore: 'Tempera guerreiros como quem tempera aço.', nodes: [
        active('b1', skill('Têmpera', 'fire', 12, status('allies', 'rally', 0.2, 6)), { hp: 0.15 }),
        passive('b2', 'Martelo Paciente', { cdr: 0.03 }),
        passive('b3', 'Liga Viva', { atk: 0.03, hp: 0.04 }),
        active('b4', skill('Coração da Forja', 'fire', 24, status('allies', 'rally', 0.3, 8), status('allies', 'haste', 0.25, 8), shield('allies', 0.25))),
        echo('b5'),
      ] },
    ],
  },
  huntress: {
    name: 'Sylva', className: 'Caçadora Maldita', lore: 'Persegue a fera que veste o seu rosto.',
    hp: 70, atk: 11, interval: 1.2, threat: 1, unlockStage: 5,
    innate: skill('Flecha Negra', 'arrow', 6, dmg('weakest', 3.2)),
    trunk: [
      passive('t1', 'Pulso Firme', { crit: 0.02 }),
      active('t2', skill('Chuva de Espinhos', 'arrow', 10, dmg('enemies', 0.9), status('enemies', 'bleed', 0.25, 5))),
      passive('t3', 'Passo de Névoa', { haste: 0.04 }),
    ],
    paths: [
      { id: 'a', className: 'Olho do Corvo', lore: 'Uma flecha. Um nome riscado.', nodes: [
        active('a1', skill('Tiro Perfurante', 'arrow', 9, dmg('enemy', 4)), { crit: 0.08 }),
        passive('a2', 'Mira Cruel', { critDmg: 0.1 }),
        passive('a3', 'Matadora de Gigantes', { boss: 0.06 }),
        active('a4', skill('Caçada Sem Lua', 'arrow', 20, dmg('weakest', 2.6, { hits: 4, execute: 1.8 }))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Espinho Pútrido', lore: 'Aprendeu com o pântano a ter paciência.', nodes: [
        active('b1', skill('Névoa Pútrida', 'poison', 10, status('enemies', 'poison', 0.5, 8)), { atk: 0.12 }),
        passive('b2', 'Glândula Negra', { skill: 0.06 }),
        passive('b3', 'Pressa da Praga', { cdr: 0.03 }),
        active('b4', skill('Praga Rainha', 'poison', 22, dmg('enemies', 1.5), status('enemies', 'poison', 1, 8), status('enemies', 'weaken', 0.2, 8))),
        echo('b5'),
      ] },
    ],
  },
  necromancer: {
    name: 'Vesper', className: 'Necromante', lore: 'Nunca está só. Nunca mais.',
    hp: 85, atk: 13, interval: 1.6, threat: 1, unlockStage: 12,
    innate: skill('Ceifar Almas', 'dark', 7, dmg('enemy', 2.4, { drain: 0.4 })),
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
        active('a4', skill('Legião', 'bone', 22, dmg('enemies', 1.1, { hits: 4 }))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Tecelão do Vazio', lore: 'Costura almas com o escuro entre as estrelas.', nodes: [
        active('b1', skill('Fenda Faminta', 'dark', 10, dmg('enemies', 1.7), status('enemies', 'vulnerable', 0.12, 5)), { atk: 0.12 }),
        passive('b2', 'Fio de Sombra', { skill: 0.06 }),
        passive('b3', 'Eco do Nada', { cdr: 0.03 }),
        active('b4', skill('Eclipse da Alma', 'dark', 20, dmg('enemies', 3.2, { drain: 0.35 }))),
        echo('b5'),
      ] },
    ],
  },
  executioner: {
    name: 'Kael', className: 'Carrasco', lore: 'Contou cada cabeça. Falta a dele.',
    hp: 110, atk: 17, interval: 1.9, threat: 2.5, unlockStage: 22,
    innate: skill('Sentença', 'blade', 6.5, dmg('weakest', 2.2, { execute: 2.5 })),
    trunk: [
      passive('t1', 'Braço de Cadafalso', { atk: 0.04 }),
      active('t2', skill('Corte Aberto', 'blood', 9, dmg('enemy', 1.7), status('enemy', 'bleed', 0.6, 5))),
      passive('t3', 'Couro Curtido', { hp: 0.04, guard: 0.01 }),
    ],
    paths: [
      { id: 'a', className: 'Algoz Escarlate', lore: 'O sangue é a única tinta que não desbota.', nodes: [
        active('a1', skill('Banho Rubro', 'blood', 10, dmg('enemies', 1.3, { drain: 0.3 }), status('enemies', 'bleed', 0.3, 5)), { lifesteal: 0.05 }),
        passive('a2', 'Fome de Machado', { lifesteal: 0.02 }),
        passive('a3', 'Frenesi', { haste: 0.05 }),
        active('a4', skill('Colheita Vermelha', 'blood', 20, dmg('enemies', 3.4, { execute: 1.8, drain: 0.25 }))),
        echo('a5'),
      ] },
      { id: 'b', className: 'Juiz de Ferro', lore: 'A lei morreu. A pena continua.', nodes: [
        active('b1', skill('Martelo da Lei', 'blade', 10, dmg('enemy', 2.6), status('enemy', 'stun', 0, 2)), { hp: 0.12 }),
        passive('b2', 'Peso da Culpa', { boss: 0.06 }),
        passive('b3', 'Toga de Chumbo', { guard: 0.02 }),
        active('b4', skill('Veredito Final', 'blade', 20, dmg('enemy', 7, { execute: 2 }), status('enemy', 'vulnerable', 0.25, 6))),
        echo('b5'),
      ] },
    ],
  },
};

// ---------- Inimigos e zonas ----------

export type EnemyId = 'hollow' | 'hound' | 'archer' | 'hanged' | 'witch' | 'leech' | 'acolyte' | 'wraith' | 'sentinel' | 'ashborn' | 'hellhound' | 'demon';

export interface EnemyDef { name: string; hp: number; atk: number; interval: number; skill?: Skill }

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  hollow: { name: 'Soldado Vazio', hp: 42, atk: 7, interval: 1.8 },
  hound: { name: 'Cão Descarnado', hp: 30, atk: 5, interval: 1.1 },
  archer: { name: 'Arqueiro Sem Olhos', hp: 32, atk: 8, interval: 1.9 },
  hanged: { name: 'Enforcado', hp: 55, atk: 7, interval: 2, skill: skill('Abraço Podre', 'poison', 9, status('enemy', 'poison', 0.4, 4)) },
  witch: { name: 'Bruxa do Lodo', hp: 36, atk: 9, interval: 2, skill: skill('Mau-olhado', 'poison', 10, status('enemy', 'weaken', 0.2, 4)) },
  leech: { name: 'Fera do Brejo', hp: 46, atk: 6, interval: 1.3 },
  acolyte: { name: 'Acólito do Véu', hp: 38, atk: 9, interval: 2, skill: skill('Cântico', 'holy', 10, heal('hurt', 3)) },
  wraith: { name: 'Espectro', hp: 40, atk: 9, interval: 1.6 },
  sentinel: { name: 'Sentinela Oca', hp: 68, atk: 9, interval: 2.2, skill: skill('Guarda Alta', 'bone', 12, shield('self', 0.2)) },
  ashborn: { name: 'Nascido das Cinzas', hp: 46, atk: 9, interval: 1.7 },
  hellhound: { name: 'Mastim de Brasa', hp: 38, atk: 7, interval: 1.1, skill: skill('Mordida em Brasa', 'fire', 9, status('enemy', 'burn', 0.4, 4)) },
  demon: { name: 'Demônio Menor', hp: 66, atk: 11, interval: 2.1 },
};

export type Scenery = 'ramparts' | 'swamp' | 'cathedral' | 'abyss';

export interface BossDef { sprite: string; name: string; interval: number; skills: Skill[] }
export interface ZoneDef { name: string; scenery: Scenery; enemies: EnemyId[]; boss: BossDef }

export const ZONES: ZoneDef[] = [
  { name: 'Muralhas de Vhar', scenery: 'ramparts', enemies: ['hollow', 'hound', 'archer'], boss: {
    sprite: 'bossKing', name: 'Oswin, Rei Sem Túmulo', interval: 2,
    skills: [skill('Varredura Real', 'blade', 8, dmg('enemies', 0.75)), skill('Decreto', 'dark', 13, status('enemies', 'weaken', 0.15, 5))] } },
  { name: 'Brejo dos Enforcados', scenery: 'swamp', enemies: ['hanged', 'leech', 'witch'], boss: {
    sprite: 'bossWitch', name: 'Mãe Helga do Lodo', interval: 1.9,
    skills: [skill('Hálito do Brejo', 'poison', 9, status('enemies', 'poison', 0.22, 5)), skill('Raízes', 'poison', 12, dmg('enemy', 1.5), status('enemy', 'stun', 0, 1.5))] } },
  { name: 'Catedral do Véu', scenery: 'cathedral', enemies: ['acolyte', 'sentinel', 'wraith'], boss: {
    sprite: 'bossSeraph', name: 'Irmã Ysolde, a Velada', interval: 1.7,
    skills: [skill('Ladainha', 'holy', 8, dmg('enemies', 0.7)), skill('Véu de Prata', 'holy', 14, shield('self', 0.06), status('self', 'haste', 0.25, 5))] } },
  { name: 'Abismo da Brasa', scenery: 'abyss', enemies: ['ashborn', 'hellhound', 'demon'], boss: {
    sprite: 'bossDemon', name: 'Azgaroth, Cinza Faminta', interval: 2.2,
    skills: [skill('Erupção', 'fire', 8, dmg('enemies', 0.65), status('enemies', 'burn', 0.15, 4)), skill('Rugido', 'fire', 14, status('self', 'rally', 0.25, 6))] } },
];

export const STAGES_PER_ZONE = 10;
export const MAX_PARTY = 4;

export const BALANCE = {
  heroGrowth: 1.07,
  levelCostBase: 8,
  levelCostGrowth: 1.11,
  enemyGrowth: 1.16,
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
  offlineCapSeconds: 8 * 3600,
};
