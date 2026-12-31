// Aparência de cada personagem: materiais, trajes e adereços.
import type { Color } from './pix';
import { as, mat, type Mat } from './body';

export const STEEL = as(mat(0x7a8396, true), 'worn'), IRON = as(mat(0x4e4f60, true), 'worn'), DARK = as(mat(0x343044, true), 'worn'), RUST = as(mat(0x7a5440, true), 'worn'), GOLD = mat(0xae8440, true);
export const PALE = as(mat(0x9a9c88, true), 'worn'), COPPER = as(mat(0xa8562c, true), 'worn'), VIOLET = as(mat(0x664a92, true), 'worn'), CRIMSON = as(mat(0x862c32, true), 'worn');
export const BONE = as(mat(0xb8ad90), 'bone'), SKIN = as(mat(0xb48a74), 'skin'), FAIR = mat(0xcfb0a0), DEAD = as(mat(0x7e846c), 'skin'), GREY = as(mat(0x86807e), 'weave'), ASH = as(mat(0x40343a), 'bark'), STONE = as(mat(0x7c7c78), 'leather'), MOSS = as(mat(0x55703a), 'fur');
export const BLACK = as(mat(0x322e40), 'weave'), RED = as(mat(0x90282f), 'weave'), BLUE = as(mat(0x3f5078), 'weave'), GREEN = as(mat(0x4c6040), 'weave'), PURPLE = as(mat(0x5a3a7a), 'weave'), WHITE = as(mat(0xccc6b8), 'weave');
export const EMBER = as(mat(0xb04a1c), 'weave'), BROWN = as(mat(0x644838), 'leather'), TAN = as(mat(0x8c6e50), 'leather'), DEMON = as(mat(0x922c2a), 'scales'), WOOD = as(mat(0x4e382e), 'bark'), FLESHY = as(mat(0xb06a62), 'skin');
export const VOID = 0x08060c;

export type Head = 'greathelm' | 'tomb' | 'crescent' | 'hood' | 'ember' | 'forge' | 'veil' | 'cornette' | 'sorrow' | 'oracle' | 'face' | 'kettle' | 'skull' | 'bare' | 'ribs' | 'void'
  | 'sack' | 'hangman' | 'judge' | 'crown' | 'horned' | 'wolf' | 'corvid' | 'antlers' | 'blind' | 'candles' | 'halo' | 'hat' | 'bell' | 'drowned' | 'pyre' | 'tyrant';
export type Weapon = 'greatsword' | 'sword' | 'broken' | 'mace' | 'staff' | 'eye' | 'needle' | 'bow' | 'scythe' | 'axe' | 'cleaver' | 'hammer' | 'gavel' | 'shovel' | 'anchor' | 'bell' | 'spear' | 'claws' | 'flame' | 'censer';
export type Armor = 'plate' | 'leather' | 'cloth' | 'flesh';
export type Shoulder = 'gold' | 'stone' | 'crescent' | 'skull' | 'spikes' | 'thorns' | 'furnace' | 'plain';
/** Adereços: cada um sabe em que camada se desenha (ver `wear.ts`). */
export type Prop = 'plume' | 'wingedHelm' | 'eclipse' | 'swords' | 'halo' | 'quiver' | 'coffin' | 'logs' | 'totem' | 'ribfan' | 'voidhands' | 'furnace' | 'hooks' | 'gallows' | 'roots' | 'arrows' | 'scales'
  | 'tabard' | 'rosary' | 'chains' | 'ribcage' | 'apron' | 'overskirt' | 'fur' | 'plumage' | 'mantle' | 'pelt' | 'cracks' | 'stars'
  | 'heads' | 'keys' | 'vials' | 'lamp' | 'brazier' | 'book' | 'crow' | 'candle' | 'algae' | 'wisps' | 'braid' | 'tail' | 'noose' | 'blood'
  | 'collar' | 'sacs' | 'mane' | 'wound' | 'impaled' | 'lanterns' | 'maw' | 'bandage' | 'moss' | 'pouch';

export interface Look {
  kind: 'human' | 'beast';
  scale: number;
  armor: Armor;
  /** Armadura ou roupa principal. */
  body: Mat;
  /** Capa, saiote e detalhes. */
  cloth: Mat;
  skin: Mat; trim: Mat; blade: Mat;
  head: Head; weapon: Weapon;
  /** Comprimento da capa, de 0 a 1. */
  cape: number;
  /** Manto até os pés. */
  robe: boolean;
  shield: boolean;
  /** Sem pernas: flutua. */
  floats: boolean;
  wings: boolean;
  /** Largura dos ombros e grossura dos membros. */
  bulk: number;
  /** Curvatura das costas, em radianos. */
  hunch: number;
  /** Olhos e aura do personagem. */
  glow: Color;
  props?: readonly Prop[];
  shoulder?: Shoulder;
  /** Forma do escudo: heráldico, lápide ou torre. */
  crest?: 'heater' | 'tomb' | 'tower';
  /** Postura própria em repouso: mão (x, y), ângulo da arma, quadril e tronco. */
  stance?: readonly [number, number, number, number, number];
  // Vindos dos equipamentos:
  /** Brilho da arma, quando difere do personagem. */
  flare?: Color;
  runes?: boolean;
  /** Gema no peito. */
  gem?: Color;
  /** Espinhos na ombreira. */
  spikes?: boolean;
  relic?: { color: Color; shards: number; ring: boolean };
}

const human = (look: Partial<Look>): Look => ({
  kind: 'human', scale: 1, armor: 'leather', body: IRON, cloth: BLACK, skin: SKIN, trim: BROWN, blade: STEEL, head: 'face', weapon: 'sword',
  cape: 0, robe: false, shield: false, floats: false, wings: false, bulk: 1, hunch: 0, glow: 0xffc070, ...look,
});
const beast = (look: Partial<Look>): Look => ({ ...human(look), kind: 'beast' });

export const LOOKS: Record<string, Look> = {
  knight: human({ armor: 'plate', body: STEEL, cloth: RED, trim: GOLD, head: 'greathelm', shield: true, cape: 0.95, bulk: 1.08, glow: 0xff5a40, shoulder: 'gold', props: ['plume', 'tabard'] }),
  'knight:a': human({ armor: 'plate', body: PALE, cloth: TAN, trim: STONE, head: 'tomb', weapon: 'mace', blade: DARK, shield: true, crest: 'tomb', cape: 0.85, bulk: 1.24, glow: 0xffe8a0, shoulder: 'stone', props: ['chains', 'candle', 'keys'] }),
  'knight:b': human({ armor: 'plate', body: DARK, cloth: PURPLE, trim: VIOLET, head: 'crescent', weapon: 'greatsword', blade: VIOLET, cape: 1, bulk: 1.1, glow: 0xc58cff, shoulder: 'crescent', stance: [5, 37, 2.2, 0, 0.02], props: ['eclipse', 'tabard'] }),
  priestess: human({ armor: 'cloth', body: WHITE, cloth: BLACK, skin: FAIR, trim: GOLD, head: 'cornette', weapon: 'censer', robe: true, cape: 0.6, bulk: 0.84, glow: 0xffe6a0, props: ['rosary', 'overskirt'] }),
  'priestess:a': human({ armor: 'cloth', body: WHITE, cloth: RED, skin: FAIR, trim: GOLD, head: 'sorrow', weapon: 'censer', robe: true, cape: 0.95, bulk: 0.86, glow: 0xff7a6a, props: ['swords', 'overskirt', 'rosary', 'blood'] }),
  'priestess:b': human({ armor: 'cloth', body: BLACK, cloth: PURPLE, skin: FAIR, trim: GOLD, head: 'oracle', weapon: 'eye', robe: true, cape: 0.9, bulk: 0.86, glow: 0xb98cff, props: ['mantle', 'book'] }),
  pyromancer: human({ armor: 'cloth', body: BROWN, cloth: EMBER, trim: TAN, head: 'hood', weapon: 'flame', robe: true, cape: 0.5, bulk: 0.92, glow: 0xff8a30, props: ['brazier', 'vials'] }),
  'pyromancer:a': human({ armor: 'cloth', body: RED, cloth: EMBER, trim: GOLD, head: 'ember', weapon: 'flame', robe: true, cape: 0.95, bulk: 0.98, glow: 0xff6a20, props: ['mantle', 'cracks', 'overskirt'] }),
  'pyromancer:b': human({ armor: 'flesh', body: SKIN, cloth: BROWN, trim: COPPER, head: 'forge', weapon: 'hammer', blade: IRON, bulk: 1.2, glow: 0xffb050, shoulder: 'furnace', props: ['furnace', 'apron'] }),
  huntress: human({ body: BROWN, cloth: GREEN, skin: FAIR, trim: TAN, head: 'wolf', weapon: 'bow', blade: TAN, cape: 0.8, bulk: 0.86, glow: 0xe8e0a0, props: ['quiver', 'pelt', 'braid'] }),
  'huntress:a': human({ body: BLACK, cloth: BLUE, trim: STEEL, head: 'corvid', weapon: 'bow', cape: 1, bulk: 0.88, glow: 0x9cc8ff, props: ['quiver', 'plumage', 'crow'] }),
  'huntress:b': human({ body: BROWN, cloth: GREEN, trim: BONE, head: 'antlers', weapon: 'bow', blade: BONE, cape: 0.8, bulk: 0.88, glow: 0xa8d040, shoulder: 'thorns', props: ['vials', 'algae'] }),
  necromancer: human({ armor: 'cloth', body: BLACK, cloth: BLUE, skin: DEAD, trim: BONE, head: 'hood', weapon: 'scythe', robe: true, cape: 0.9, bulk: 0.92, hunch: 0.12, glow: 0x70e0d0, props: ['totem', 'heads', 'wisps'] }),
  'necromancer:a': human({ armor: 'cloth', body: BLACK, cloth: TAN, skin: BONE, trim: BONE, head: 'ribs', weapon: 'scythe', blade: BONE, robe: true, cape: 1, bulk: 1.04, hunch: 0.08, glow: 0xb8f0c0, shoulder: 'skull', props: ['ribfan', 'ribcage', 'heads'] }),
  'necromancer:b': human({ armor: 'cloth', body: PURPLE, cloth: BLACK, skin: DEAD, trim: VIOLET, head: 'void', weapon: 'needle', robe: true, floats: true, cape: 0.9, bulk: 0.92, hunch: 0.1, glow: 0xc070ff, props: ['voidhands', 'stars'] }),
  executioner: human({ armor: 'flesh', body: SKIN, cloth: BLACK, trim: IRON, head: 'sack', weapon: 'axe', bulk: 1.3, glow: 0xff5040, props: ['chains', 'heads'] }),
  'executioner:a': human({ armor: 'flesh', body: SKIN, cloth: RED, trim: CRIMSON, head: 'hangman', weapon: 'cleaver', blade: STEEL, bulk: 1.32, glow: 0xff3030, shoulder: 'spikes', props: ['hooks', 'blood', 'apron'] }),
  'executioner:b': human({ armor: 'plate', body: IRON, cloth: BLACK, trim: GOLD, head: 'judge', weapon: 'gavel', blade: GOLD, cape: 0.95, bulk: 1.3, glow: 0xffd070, shoulder: 'gold', props: ['scales', 'tabard', 'keys'] }),

  hollow: human({ body: RUST, cloth: TAN, skin: DEAD, trim: GREY, head: 'kettle', weapon: 'broken', blade: RUST, cape: 0.3, bulk: 0.88, hunch: 0.3, glow: 0xff9040, props: ['arrows'] }),
  hound: beast({ body: as(DEAD, 'fur'), cloth: BONE, glow: 0xff7040, props: ['collar'] }),
  archer: human({ body: BROWN, cloth: TAN, skin: DEAD, head: 'blind', weapon: 'bow', blade: BROWN, cape: 0.45, bulk: 0.82, hunch: 0.18, glow: 0xff9040, props: ['quiver'] }),
  hanged: human({ armor: 'flesh', body: DEAD, cloth: BROWN, skin: DEAD, trim: TAN, head: 'sack', weapon: 'claws', bulk: 0.95, hunch: 0.36, glow: 0xc8d060, props: ['gallows', 'noose'] }),
  witch: human({ armor: 'cloth', body: GREEN, cloth: PURPLE, skin: DEAD, trim: BROWN, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 0.6, bulk: 0.86, hunch: 0.38, glow: 0xa8e050, props: ['vials', 'algae'] }),
  leech: beast({ body: as(GREEN, 'scales'), cloth: PURPLE, glow: 0xc8e050, props: ['sacs'] }),
  acolyte: human({ armor: 'cloth', body: WHITE, cloth: BLUE, trim: GOLD, head: 'candles', weapon: 'censer', robe: true, cape: 0.5, bulk: 0.9, glow: 0x9cc8ff, props: ['rosary'] }),
  wraith: human({ armor: 'cloth', body: BLUE, cloth: BLACK, skin: BONE, trim: BONE, head: 'skull', weapon: 'scythe', robe: true, floats: true, cape: 0.9, bulk: 0.88, hunch: 0.25, glow: 0x80d8ff, props: ['ribcage', 'wisps'] }),
  sentinel: human({ scale: 1.1, armor: 'plate', body: STEEL, cloth: BLUE, trim: GOLD, head: 'greathelm', weapon: 'spear', shield: true, crest: 'tower', cape: 0.7, bulk: 1.22, glow: 0x8cc0ff, shoulder: 'gold', props: ['wingedHelm', 'tabard'] }),
  ashborn: human({ armor: 'flesh', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'bare', weapon: 'broken', blade: COPPER, cape: 0.4, bulk: 0.92, hunch: 0.2, glow: 0xff7a20, props: ['cracks'] }),
  hellhound: beast({ scale: 1.1, body: as(ASH, 'fur'), cloth: EMBER, glow: 0xff6010, props: ['mane'] }),
  demon: human({ scale: 1.12, armor: 'flesh', body: DEMON, cloth: BLACK, skin: DEMON, trim: GOLD, head: 'horned', weapon: 'claws', bulk: 1.28, hunch: 0.2, wings: true, glow: 0xffa030, shoulder: 'spikes', props: ['tail', 'heads'] }),

  gravedigger: human({ scale: 1.15, body: BROWN, cloth: BLACK, skin: DEAD, trim: IRON, head: 'hood', weapon: 'shovel', blade: IRON, bulk: 1.3, hunch: 0.42, glow: 0xffb060, props: ['coffin', 'fur', 'lamp', 'keys'] }),
  drowned: human({ scale: 1.15, armor: 'plate', body: as(mat(0x5e6c66, true), 'worn'), cloth: GREEN, skin: DEAD, trim: RUST, head: 'drowned', weapon: 'anchor', blade: RUST, cape: 0.7, bulk: 1.25, hunch: 0.16, glow: 0xa8e050, shoulder: 'plain', props: ['algae'] }),
  bellringer: human({ scale: 1.18, armor: 'cloth', body: GREY, cloth: BLUE, trim: GOLD, head: 'bell', weapon: 'bell', blade: GOLD, robe: true, cape: 0.4, bulk: 1.35, hunch: 0.26, glow: 0x9cc8ff, props: ['chains', 'mantle', 'overskirt'] }),
  pyreknight: human({ scale: 1.18, armor: 'plate', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'pyre', weapon: 'greatsword', blade: COPPER, cape: 0.8, bulk: 1.3, glow: 0xff7a20, shoulder: 'spikes', props: ['logs', 'cracks'] }),

  bossKing: human({ scale: 1.9, armor: 'plate', body: IRON, cloth: RED, skin: BONE, trim: GOLD, head: 'crown', weapon: 'greatsword', blade: RUST, cape: 1.12, bulk: 1.3, hunch: 0.1, glow: 0xff6040, shoulder: 'gold', stance: [17, 35, -1.5, 0, 0.02], props: ['impaled', 'tabard', 'wound'] }),
  bossWitch: human({ scale: 1.85, armor: 'cloth', body: GREEN, cloth: PURPLE, skin: DEAD, trim: BONE, head: 'hat', weapon: 'staff', blade: BROWN, robe: true, cape: 1, bulk: 1.1, hunch: 0.34, glow: 0xb0f050, props: ['roots', 'lanterns', 'mantle', 'heads', 'algae', 'vials'] }),
  bossSeraph: human({ scale: 1.9, armor: 'cloth', body: WHITE, cloth: BLUE, skin: FAIR, trim: GOLD, head: 'halo', weapon: 'scythe', robe: true, floats: true, wings: true, cape: 0.8, bulk: 0.92, glow: 0xa8d8ff, props: ['halo', 'overskirt', 'rosary', 'mantle'] }),
  bossDemon: human({ scale: 2, armor: 'flesh', body: ASH, cloth: EMBER, skin: ASH, trim: COPPER, head: 'tyrant', weapon: 'axe', blade: COPPER, wings: true, bulk: 1.46, hunch: 0.18, glow: 0xff7818, shoulder: 'spikes', props: ['cracks', 'tail', 'maw', 'heads'] }),
};

export const isRanged = (look: Look) => ['staff', 'eye', 'needle', 'bow', 'flame', 'censer'].includes(look.weapon) && look.kind === 'human';
export const lookFor = (sprite: string, path?: string): Look => LOOKS[path ? `${sprite}:${path}` : sprite] ?? LOOKS[sprite];
