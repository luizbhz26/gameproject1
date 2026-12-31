// Todo o conteúdo e os números de balanceamento do jogo ficam aqui.

export type SkillKind = 'shield' | 'heal' | 'aoe' | 'snipe' | 'drain' | 'execute';

export interface Skill {
  kind: SkillKind;
  name: string;
  description: string;
  cooldown: number;
  /** Multiplicador sobre o ataque (ou sobre a vida máxima, no caso do escudo). */
  power: number;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  role: string;
  hp: number;
  atk: number;
  /** Segundos entre ataques básicos. */
  interval: number;
  /** Peso para ser escolhido como alvo pelos inimigos. */
  threat: number;
  /** Fase que precisa ser alcançada para o herói se juntar ao grupo. */
  unlockStage: number;
  skill: Skill;
}

export const HERO_IDS = ['knight', 'priestess', 'pyromancer', 'huntress', 'necromancer', 'executioner'] as const;
export type HeroId = (typeof HERO_IDS)[number];

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight', name: 'Aldric', role: 'Cavaleiro Caído', hp: 130, atk: 8, interval: 1.5, threat: 6, unlockStage: 1,
    skill: { kind: 'shield', name: 'Muralha de Ossos', description: 'Ganha um escudo de 25% da vida máxima.', cooldown: 8, power: 0.25 },
  },
  priestess: {
    id: 'priestess', name: 'Morwen', role: 'Sacerdotisa Profana', hp: 75, atk: 7, interval: 1.6, threat: 1, unlockStage: 1,
    skill: { kind: 'heal', name: 'Prece de Sangue', description: 'Cura o aliado mais ferido em 350% do ataque.', cooldown: 4, power: 3.5 },
  },
  pyromancer: {
    id: 'pyromancer', name: 'Ignar', role: 'Piromante', hp: 65, atk: 12, interval: 1.8, threat: 1, unlockStage: 1,
    skill: { kind: 'aoe', name: 'Chuva de Cinzas', description: 'Causa 140% do ataque em todos os inimigos.', cooldown: 6, power: 1.4 },
  },
  huntress: {
    id: 'huntress', name: 'Sylva', role: 'Caçadora Maldita', hp: 70, atk: 11, interval: 1.2, threat: 1, unlockStage: 5,
    skill: { kind: 'snipe', name: 'Flecha Negra', description: 'Causa 350% do ataque no inimigo com menos vida.', cooldown: 6, power: 3.5 },
  },
  necromancer: {
    id: 'necromancer', name: 'Vesper', role: 'Necromante', hp: 85, atk: 13, interval: 1.6, threat: 1, unlockStage: 15,
    skill: { kind: 'drain', name: 'Ceifar Almas', description: 'Causa 250% do ataque e cura o grupo em 40% do dano.', cooldown: 7, power: 2.5 },
  },
  executioner: {
    id: 'executioner', name: 'Kael', role: 'Carrasco', hp: 105, atk: 17, interval: 1.9, threat: 2.5, unlockStage: 25,
    skill: { kind: 'execute', name: 'Sentença', description: 'Causa 220% do ataque. Triplica contra inimigos abaixo de 35% da vida.', cooldown: 6, power: 2.2 },
  },
};

export const ENEMY_IDS = ['skeleton', 'bat', 'ghoul', 'cultist', 'wraith', 'demon'] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];

export interface EnemyDef { name: string; hp: number; atk: number; interval: number }

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  skeleton: { name: 'Esqueleto', hp: 42, atk: 7, interval: 1.7 },
  bat: { name: 'Morcego', hp: 28, atk: 5, interval: 1.1 },
  ghoul: { name: 'Carniçal', hp: 58, atk: 8, interval: 2 },
  cultist: { name: 'Cultista', hp: 38, atk: 10, interval: 2 },
  wraith: { name: 'Espectro', hp: 45, atk: 8, interval: 1.6 },
  demon: { name: 'Demônio', hp: 62, atk: 10, interval: 2 },
};

export type Scenery = 'crypt' | 'forest' | 'abyss';

export interface ZoneDef { name: string; scenery: Scenery; enemies: EnemyId[]; boss: EnemyId; bossName: string }

export const ZONES: ZoneDef[] = [
  { name: 'Cripta Esquecida', scenery: 'crypt', enemies: ['skeleton', 'bat', 'ghoul'], boss: 'skeleton', bossName: 'Rei Sem Túmulo' },
  { name: 'Bosque dos Enforcados', scenery: 'forest', enemies: ['ghoul', 'cultist', 'bat'], boss: 'cultist', bossName: 'Profeta Oco' },
  { name: 'Abismo Ardente', scenery: 'abyss', enemies: ['wraith', 'demon', 'cultist'], boss: 'demon', bossName: 'Azgaroth, o Faminto' },
];

export const STAGES_PER_ZONE = 10;
export const MAX_PARTY = 4;

export const BALANCE = {
  heroGrowth: 1.07,
  levelCostBase: 8,
  levelCostGrowth: 1.11,
  enemyGrowth: 1.105,
  goldPerEnemy: 5,
  goldGrowth: 1.13,
  bossHp: 5,
  bossAtk: 1.7,
  bossGold: 8,
  /** Combates mais longos que isso contam como derrota. */
  maxFightSeconds: 60,
  pauseSeconds: 1.2,
  offlineCapSeconds: 8 * 3600,
};
