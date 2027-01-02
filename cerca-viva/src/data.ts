// Conteúdo e números do jogo. É aqui que se cria coisa nova.

export const RES = ['comida', 'sucata', 'municao', 'remedio', 'pecas', 'molotov'] as const;
export type Res = (typeof RES)[number];
export type Stock = Record<Res, number>;
export const RES_NAME: Record<Res, string> = { comida: 'Comida', sucata: 'Sucata', municao: 'Munição', remedio: 'Remédio', pecas: 'Peças', molotov: 'Molotov' };

// ---------- Gente ----------

/** Multiplicadores de cada profissão; o que não aparece vale 1. */
export interface Bonus { hp?: number; fight?: number; loot?: number; farm?: number; craft?: number; heal?: number; guard?: number; food?: number; xp?: number }
export const JOBS = {
  seguranca: { name: 'Segurança', text: '+25% de dano, +25% na guarda', bonus: { fight: 1.25, guard: 1.25 } },
  saude: { name: 'Enfermagem', text: 'Dobro na enfermaria; cura o grupo no caminho', bonus: { heal: 2 } },
  mecanica: { name: 'Mecânica', text: 'Dobro na oficina, +10% de dano', bonus: { craft: 2, fight: 1.1 } },
  roca: { name: 'Roça', text: 'Dobro na horta, +10% de vida', bonus: { farm: 2, hp: 1.1 } },
  cozinha: { name: 'Cozinha', text: 'Come metade, +40% na horta', bonus: { food: 0.5, farm: 1.4 } },
  esporte: { name: 'Esporte', text: '+35% de vida', bonus: { hp: 1.35 } },
  entrega: { name: 'Entregas', text: '+35% do que o grupo acha', bonus: { loot: 1.35 } },
  ensino: { name: 'Ensino', text: 'Aprende 50% mais rápido', bonus: { xp: 1.5 } },
} as const satisfies Record<string, { name: string; text: string; bonus: Bonus }>;
export type Job = keyof typeof JOBS;
export const JOB_IDS = Object.keys(JOBS) as Job[];

export const TRAITS = {
  mira: { name: 'Mira boa', text: '+15% de dano', bonus: { fight: 1.15 } },
  leve: { name: 'Mãos leves', text: '+20% do que acha', bonus: { loot: 1.2 } },
  couro: { name: 'Couro grosso', text: '+20% de vida', bonus: { hp: 1.2 } },
  fome: { name: 'Come por dois', text: 'Come o dobro, +30% de vida', bonus: { food: 2, hp: 1.3 } },
  insone: { name: 'Insônia', text: '+40% na guarda', bonus: { guard: 1.4 } },
  curioso: { name: 'Curiosidade', text: '+30% de experiência', bonus: { xp: 1.3 } },
  dedo: { name: 'Dedo verde', text: '+50% na horta', bonus: { farm: 1.5 } },
  medo: { name: 'Mãos trêmulas', text: '-15% de dano, come pouco', bonus: { fight: 0.85, food: 0.6 } },
} as const satisfies Record<string, { name: string; text: string; bonus: Bonus }>;
export type Trait = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];

export const TASKS = {
  busca: { name: 'Busca', text: 'Sai com o grupo' },
  guarda: { name: 'Guarda', text: 'Defende e conserta a cerca' },
  horta: { name: 'Horta', text: 'Planta comida' },
  oficina: { name: 'Oficina', text: 'Transforma sucata em munição' },
  enfermaria: { name: 'Enfermaria', text: 'Cura feridos e faz remédio' },
  sucata: { name: 'Sucata', text: 'Junta sucata em volta do posto' },
} as const;
export type Task = keyof typeof TASKS;
export const TASK_IDS = Object.keys(TASKS) as Task[];
export const MAX_PARTY = 4;

// ---------- Armas ----------

export interface WeaponDef { name: string; dmg: number; cd: number; range: number; ammo: number; hits?: number; from: number }
export const WEAPONS = {
  faca: { name: 'Faca', dmg: 7, cd: 0.75, range: 22, ammo: 0, from: 1 },
  taco: { name: 'Taco', dmg: 13, cd: 1.15, range: 26, ammo: 0, from: 1 },
  machado: { name: 'Machado', dmg: 20, cd: 1.5, range: 26, ammo: 0, from: 4 },
  pistola: { name: 'Pistola', dmg: 11, cd: 0.9, range: 180, ammo: 1, from: 1 },
  besta: { name: 'Besta', dmg: 20, cd: 2, range: 210, ammo: 0, from: 5 },
  espingarda: { name: 'Espingarda', dmg: 20, cd: 1.7, range: 110, ammo: 1, hits: 3, from: 6 },
  rifle: { name: 'Rifle', dmg: 27, cd: 1.35, range: 260, ammo: 1, from: 9 },
} as const satisfies Record<string, WeaponDef>;
export type WeaponId = keyof typeof WEAPONS;
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const tierMul = (tier: number) => 1.16 ** (tier - 1);

// ---------- Inimigos ----------

export interface FoeDef { name: string; hp: number; dmg: number; speed: number; cd: number; range: number; human?: boolean; boss?: boolean; armor?: number; text: string }
export const FOES = {
  andarilho: { name: 'Andarilho', hp: 30, dmg: 5, speed: 29, cd: 1.4, range: 18, text: 'Lento, mas nunca vem só.' },
  corredor: { name: 'Corredor', hp: 20, dmg: 4, speed: 82, cd: 0.9, range: 18, text: 'Chega antes do segundo tiro.' },
  inchado: { name: 'Inchado', hp: 62, dmg: 8, speed: 20, cd: 2, range: 20, text: 'Estoura ao cair e fere quem está perto.' },
  gritador: { name: 'Gritador', hp: 28, dmg: 3, speed: 26, cd: 1.6, range: 18, text: 'O grito chama mais andarilhos.' },
  blindado: { name: 'Blindado', hp: 52, dmg: 7, speed: 24, cd: 1.5, range: 18, armor: 0.5, text: 'O colete segura metade do dano à distância.' },
  saqueador: { name: 'Saqueador', hp: 42, dmg: 7, speed: 51, cd: 1.2, range: 22, human: true, text: 'Quer a sua mochila.' },
  atirador: { name: 'Atirador', hp: 30, dmg: 6, speed: 37, cd: 1.7, range: 120, human: true, text: 'Atira de longe.' },
  noiva: { name: 'A Noiva', hp: 210, dmg: 8, speed: 24, cd: 1.3, range: 24, boss: true, text: 'O cortejo inteiro ainda a segue.' },
  acougueiro: { name: 'O Açougueiro', hp: 360, dmg: 17, speed: 20, cd: 2, range: 28, boss: true, text: 'Um golpe por vez. Basta.' },
  patrulheiro: { name: 'O Patrulheiro', hp: 270, dmg: 12, speed: 27, cd: 1.5, range: 24, boss: true, armor: 0.5, text: 'Ainda guarda a rodovia.' },
} as const satisfies Record<string, FoeDef>;
export type FoeId = keyof typeof FOES;
export const BOSSES: FoeId[] = ['noiva', 'acougueiro', 'patrulheiro'];

// ---------- Lugares ----------

export interface PlaceDef { name: string; sign: string; names: string[]; loot: Partial<Record<Res, number>>; foes: Partial<Record<FoeId, number>>; danger: number; people?: number; weapons?: number; from: number }
export const PLACES = {
  mercado: { name: 'Mercado', sign: 'MERCADO', names: ['Bom Preço', 'do Zé', 'Estrela', 'Dois Irmãos', 'Economia'], loot: { comida: 7, sucata: 3, molotov: 0.12 }, foes: { andarilho: 5, corredor: 1, inchado: 2 }, danger: 1, from: 1 },
  farmacia: { name: 'Farmácia', sign: 'FARMÁCIA', names: ['Santa Rita', 'Popular', 'Saúde', 'São Jorge', 'da Praça'], loot: { remedio: 5, comida: 1, sucata: 2 }, foes: { andarilho: 4, gritador: 1, corredor: 2 }, danger: 1, from: 1 },
  bairro: { name: 'Bairro', sign: 'VILA', names: ['Vila Nova', 'Jardim das Flores', 'Alto da Serra', 'Vila Operária', 'Boa Vista'], loot: { comida: 3, sucata: 4, remedio: 1 }, foes: { andarilho: 6, corredor: 2 }, danger: 0.9, people: 2, from: 1 },
  ferro: { name: 'Ferro-velho', sign: 'SUCATA', names: ['do Alemão', 'Progresso', 'Três Pontes', 'do Nilo', 'Boa Peça'], loot: { sucata: 10, pecas: 1, molotov: 0.12 }, foes: { andarilho: 4, blindado: 1, inchado: 1 }, danger: 1.05, from: 1 },
  sitio: { name: 'Sítio', sign: 'SÍTIO', names: ['Boa Esperança', 'Recanto', 'Santa Clara', 'Água Limpa', 'Três Marias'], loot: { comida: 9, sucata: 2 }, foes: { andarilho: 3, corredor: 3 }, danger: 0.85, people: 1, from: 2 },
  escola: { name: 'Escola', sign: 'ESCOLA', names: ['Monteiro', 'Cecília', 'Tiradentes', 'Anita', 'Dom Pedro'], loot: { comida: 3, sucata: 4, remedio: 2 }, foes: { corredor: 5, andarilho: 3, gritador: 1 }, danger: 1.1, people: 3, from: 3 },
  delegacia: { name: 'Delegacia', sign: 'POLÍCIA', names: ['1º Distrito', 'da Serra', 'Central', 'Rodoviária', '4º Distrito'], loot: { municao: 9, pecas: 0.8, sucata: 1 }, foes: { blindado: 4, andarilho: 3 }, danger: 1.25, weapons: 0.3, from: 3 },
  hospital: { name: 'Hospital', sign: 'HOSPITAL', names: ['São Lucas', 'Regional', 'Santa Casa', 'Municipal', 'das Clínicas'], loot: { remedio: 9, pecas: 0.8 }, foes: { andarilho: 4, gritador: 3, inchado: 2, corredor: 2 }, danger: 1.35, people: 1, from: 5 },
  oficina: { name: 'Galpão', sign: 'GALPÃO', names: ['da Fábrica', 'Têxtil', 'do Porto Seco', 'Nº 7', 'da Cooperativa'], loot: { pecas: 2.4, sucata: 5, municao: 2 }, foes: { saqueador: 3, atirador: 1, blindado: 1, andarilho: 2 }, danger: 1.3, weapons: 0.2, from: 6 },
  bloqueio: { name: 'Bloqueio', sign: 'PARE', names: ['da Ponte', 'do Viaduto', 'da Serra', 'do Pedágio', 'do Trevo'], loot: { pecas: 3, sucata: 4, municao: 4 }, foes: { andarilho: 4, corredor: 2, blindado: 2 }, danger: 1, weapons: 1, from: 999 },
  vizinho: { name: 'Acampamento', sign: 'FORA', names: [''], loot: { comida: 5, sucata: 5, municao: 5, remedio: 3, pecas: 1.5 }, foes: { saqueador: 4, atirador: 3 }, danger: 1.15, weapons: 0.5, from: 999 },
} as const satisfies Record<string, PlaceDef>;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];

export const SKIES = {
  limpo: { name: 'Céu limpo', text: '', foes: 1, loot: 1, aim: 1, weight: 4 },
  poente: { name: 'Fim de tarde', text: '', foes: 1, loot: 1, aim: 1, weight: 3 },
  chuva: { name: 'Chuva', text: 'armas de fogo -20%', foes: 0.9, loot: 1, aim: 0.8, weight: 2 },
  neblina: { name: 'Neblina', text: 'menos zumbis, menos achados', foes: 0.75, loot: 0.85, aim: 1, weight: 2 },
  noite: { name: 'Noite', text: '+30% de zumbis, +50% de achados', foes: 1.3, loot: 1.5, aim: 1, weight: 2 },
} as const;
export type Sky = keyof typeof SKIES;

// ---------- Acampamento ----------

export const BUILDS = {
  cerca: { name: 'Cerca', base: 18, max: 20, text: (l: number) => `${fenceMax(l)} de resistência` },
  torre: { name: 'Torre de vigia', base: 30, max: 15, text: (l: number) => (l ? `${Math.round(towerDps(l))} de dano por segundo nas invasões` : 'Atira sozinha nas invasões') },
  horta: { name: 'Horta', base: 20, max: 15, text: (l: number) => `${farmRate(l).toFixed(1).replace('.', ',')} de comida por minuto por pessoa` },
  dormitorio: { name: 'Ônibus-dormitório', base: 26, max: 10, text: (l: number) => `${beds(l)} camas` },
  deposito: { name: 'Depósito', base: 22, max: 12, text: (l: number) => `Guarda até ${cap(l)} de cada coisa` },
  oficina: { name: 'Oficina', base: 32, max: 12, text: (l: number) => (l ? `Melhora armas até o nível ${l + 1}` : 'Faz munição e melhora armas') },
  enfermaria: { name: 'Enfermaria', base: 28, max: 10, text: (l: number) => (l ? `Cura ${Math.round(healRate(l) * 60)}% da vida por minuto${l > 1 ? '; descobre mordidas' : ''}` : 'Cura mais rápido e trata mordidas') },
  radio: { name: 'Rádio', base: 40, max: 8, text: (l: number) => (l ? `Alguém responde a cada ${Math.round(radioEvery(l) / 60)} min` : 'Chama gente pela estrada') },
} as const;
export type Build = keyof typeof BUILDS;
export const BUILD_IDS = Object.keys(BUILDS) as Build[];
export const buildCost = (id: Build, level: number): Partial<Stock> => {
  const sucata = Math.round(BUILDS[id].base * 1.5 ** level);
  return level >= 2 ? { sucata, pecas: Math.round(1.5 * 1.5 ** (level - 2)) } : { sucata };
};
export function fenceMax(l: number) { return Math.round(160 * 1.32 ** l); }
export function towerDps(l: number) { return l ? 5 * 1.3 ** (l - 1) : 0; }
export function farmRate(l: number) { return l ? 2.4 + 1.1 * l : 1.2; }
export function beds(l: number) { return 4 + l; }
export function cap(l: number) { return Math.round(80 * 1.5 ** l); }
export function healRate(l: number) { return 0.012 * (1 + 0.5 * l); }
export function radioEvery(l: number) { return 720 / (1 + 0.35 * (l - 1)); }
export const upgradeCost = (tier: number): Partial<Stock> => ({ sucata: Math.round(9 * 1.27 ** (tier - 1)), pecas: Math.round(2 * 1.34 ** (tier - 1)) });
export const MOLOTOV_COST = 14;

/** Vozes do rádio, uma a cada cinco quilômetros. A estrada tem um destino. */
export const RADIO = [
  'Se alguém ouve: aqui é Dalva, do farol. Cinquenta quilômetros de estrada até o mar. Tem barco.',
  'Dalva de novo. Vocês passaram a ponte? Vi fumaça daquele lado. Faz três meses que ninguém passa.',
  'Conto os dias pela maré. Hoje entrou um barco vazio, com a mesa posta para quatro.',
  'Não confiem em quem oferece comida sem pedir nada. Perdi o Ari assim.',
  'Metade do caminho. Daqui eu vejo o clarão das suas fogueiras, ou quero ver.',
  'Eles andam para o interior. Ninguém sabe por quê. Vocês estão indo na contramão.',
  'O farol ainda acende. Deixo aceso a noite toda agora. Gasta o gerador, mas deixo.',
  'Dez quilômetros. Se o vento virar, vocês vão sentir o cheiro de sal.',
  'Estou ouvindo os tiros. São vocês, não são? Digam que são vocês.',
  'Estou vendo vocês da varanda. Vou descer. Tragam todo mundo.',
];
export const GOAL_KM = 50;
