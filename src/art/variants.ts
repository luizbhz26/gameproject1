// Nenhum inimigo é igual ao vizinho: cores, elmos, armas e miudezas variam a cada um que entra em cena.
import { as, mat, type Mat } from './body';
import { ASH, BLACK, BLUE, BONE, BROWN, COPPER, DEAD, DEMON, EMBER, GOLD, GREEN, GREY, IRON, PALE, PURPLE, RED, RUST, STEEL, TAN, WHITE, MOSS, type Look, type Prop } from './looks';
import { seeded } from './pix';

interface Range {
  /** Listas de valores possíveis; o primeiro de cada uma é o do traje original. */
  pick?: { [K in keyof Look]?: readonly NonNullable<Look[K]>[] };
  /** Pares que só fazem sentido juntos, como arma e lâmina. */
  arms?: readonly Partial<Look>[];
  /** Adereços que podem ou não aparecer. */
  maybe?: readonly Prop[];
}

const cold = as(mat(0x6c7a86), 'skin'), sallow = as(mat(0x94886a), 'skin'), wine = as(mat(0x5c2834), 'weave'), ochre = as(mat(0x8a6a34), 'weave'), slate = as(mat(0x4a5560), 'weave');
const fur = (c: number): Mat => as(mat(c), 'fur'), hide = (c: number): Mat => as(mat(c), 'scales');

const RANGES: Record<string, Range> = {
  hollow: {
    pick: { head: ['kettle', 'bare', 'kettle', 'face', 'sack'], body: [RUST, IRON, PALE], cloth: [TAN, wine, slate, GREEN], skin: [DEAD, sallow, cold], cape: [0.3, 0, 0.6] },
    arms: [{}, { weapon: 'sword', blade: RUST }, { weapon: 'mace', blade: IRON }, { weapon: 'axe', blade: RUST }, { shield: true, crest: 'heater' }, {}],
    maybe: ['arrows', 'bandage', 'chains', 'pouch'],
  },
  hound: { pick: { body: [fur(0x7e846c), fur(0x6a5a4e), fur(0x565a66), fur(0x8a7a62)], cloth: [BONE, GREY, RUST] }, maybe: ['collar'] },
  archer: { pick: { head: ['blind', 'hood', 'kettle'], body: [BROWN, BLACK, GREY], cloth: [TAN, wine, GREEN, slate], skin: [DEAD, sallow], cape: [0.45, 0.75, 0] }, maybe: ['bandage', 'pouch', 'pelt'] },
  hanged: { pick: { head: ['sack', 'bare', 'sack'], body: [DEAD, cold, sallow], cloth: [BROWN, wine, slate] }, maybe: ['moss', 'bandage', 'algae', 'chains'] },
  witch: { pick: { head: ['hat', 'hat', 'hood'], body: [GREEN, BROWN, slate], cloth: [PURPLE, wine, ochre], skin: [DEAD, cold] }, maybe: ['moss', 'heads', 'rosary', 'wisps'] },
  leech: { pick: { body: [hide(0x4c6040), hide(0x5a4a3c), hide(0x3e5a5c)], cloth: [PURPLE, RED, ochre] } },
  acolyte: { pick: { cloth: [BLUE, wine, PURPLE], body: [WHITE, WHITE, GREY], cape: [0.5, 0.8, 0.2] }, maybe: ['blood', 'book', 'candle', 'overskirt'] },
  wraith: { pick: { cloth: [BLACK, PURPLE, slate], body: [BLUE, slate, BLACK], cape: [0.9, 1.05] }, maybe: ['chains', 'heads', 'stars'] },
  sentinel: { pick: { cloth: [BLUE, wine, PURPLE], body: [STEEL, PALE], cape: [0.7, 0.95, 0.4] }, arms: [{}, { weapon: 'mace', blade: STEEL }, { weapon: 'sword' }, {}], maybe: ['rosary', 'chains', 'candle'] },
  ashborn: { pick: { head: ['bare', 'bare', 'pyre'], cloth: [EMBER, wine, BLACK], cape: [0.4, 0, 0.7] }, arms: [{}, { weapon: 'axe', blade: COPPER }, { weapon: 'claws' }, { weapon: 'mace', blade: IRON }], maybe: ['chains', 'arrows', 'bandage'] },
  hellhound: { pick: { body: [fur(0x40343a), fur(0x4a2826), fur(0x2e2c3a)] } },
  demon: { pick: { cloth: [BLACK, wine, ochre], trim: [GOLD, IRON, COPPER], body: [DEMON] }, arms: [{}, { weapon: 'axe', blade: IRON }, {}], maybe: ['chains', 'cracks', 'blood'] },
  gravedigger: { pick: { cloth: [BLACK, GREEN, wine], body: [BROWN, GREY] }, maybe: ['chains', 'moss', 'heads'] },
  drowned: { pick: { cloth: [GREEN, slate, BLUE] }, maybe: ['chains', 'moss', 'arrows'] },
  bellringer: { pick: { cloth: [BLUE, wine, PURPLE], body: [GREY, WHITE, BLACK] }, maybe: ['rosary', 'candle', 'blood'] },
  pyreknight: { pick: { cloth: [EMBER, wine, BLACK], trim: [COPPER, GOLD], body: [ASH, IRON] }, maybe: ['chains', 'arrows'] },
  frozen: { pick: { head: ['hood', 'blind', 'face'], cloth: [GREY, BLUE, wine], cape: [0.5, 0.8, 0.2] }, arms: [{}, { weapon: 'axe', blade: IRON }, { weapon: 'broken', blade: RUST }], maybe: ['chains', 'pouch', 'rosary', 'lamp'] },
  frostwolf: { pick: { body: [fur(0xb0bcc8), fur(0x8c98a8), fur(0xc8ccd0), fur(0x707c90)] }, maybe: ['collar'] },
  widow: { pick: { cloth: [BLUE, slate, PURPLE], body: [WHITE, GREY], cape: [1, 0.8] }, maybe: ['rosary', 'chains', 'wisps'] },
  rimeguard: { pick: { cloth: [BLUE, wine, slate], body: [STEEL, IRON, PALE] }, maybe: ['chains', 'arrows', 'lamp'] },
  faceless: { pick: { cloth: [RED, PURPLE, ochre, BLACK], body: [BLACK, BROWN, slate], cape: [0.7, 1, 0.4] }, arms: [{}, { weapon: 'axe', blade: RUST }, { weapon: 'claws' }, {}], maybe: ['bandage', 'rosary', 'blood', 'pelt'] },
  stag: { pick: { body: [fur(0x5c4a40), fur(0x484450), fur(0x6c5c48), fur(0x3c3430)] } },
  maskwitch: { pick: { cloth: [RED, PURPLE, ochre], body: [BROWN, BLACK, GREEN] }, maybe: ['heads', 'vials', 'moss'] },
  woodwose: { pick: { cloth: [MOSS, wine, ochre], head: ['antlers', 'bare'] }, maybe: ['chains', 'arrows', 'heads'] },
  courtier: { pick: { cloth: [RED, BLUE, ochre], body: [PURPLE, wine, slate], head: ['skull', 'crown', 'skull'] }, arms: [{}, { weapon: 'mace', blade: GOLD }, { weapon: 'broken', blade: RUST }], maybe: ['chains', 'candle', 'book'] },
  mourner: { pick: { cloth: [BLACK, wine, PURPLE], body: [BLACK, slate], cape: [0.9, 0.6] }, maybe: ['candle', 'book', 'overskirt', 'wisps'] },
  pikeman: { pick: { cloth: [BROWN, wine, BLUE], body: [PALE, RUST, IRON], cape: [0.4, 0.8, 0] }, maybe: ['chains', 'arrows', 'heads'] },
  mason: { pick: { cloth: [TAN, wine, BLACK], body: [DEAD, sallow, cold] }, maybe: ['chains', 'pouch', 'bandage'] },
  cinderlord: { pick: { cloth: [RED, BLUE, PURPLE, ochre], cape: [0.9, 1.05, 0.6] }, arms: [{}, { weapon: 'axe', blade: COPPER }, { weapon: 'mace', blade: GOLD }], maybe: ['chains', 'arrows'] },
  squire: { pick: { cloth: [EMBER, wine, BLACK], body: [IRON, RUST, STEEL], head: ['greathelm', 'kettle', 'pyre'] }, arms: [{}, { weapon: 'sword', blade: COPPER }, { weapon: 'mace', blade: IRON }], maybe: ['chains', 'arrows', 'pouch'] },
  seer: { pick: { cloth: [EMBER, wine, PURPLE], body: [WHITE, GREY] }, maybe: ['rosary', 'book', 'candle'] },
  torchbearer: { pick: { cloth: [EMBER, wine, BLACK] }, maybe: ['chains', 'heads'] },
};

/** Versão única de um inimigo comum. Chefes e heróis voltam como são. */
export function vary(sprite: string, look: Look, seed: number): Look {
  const range = RANGES[sprite];
  if (!range) return look;
  const rng = seeded(Math.floor(seed * 1e6) + 7), one = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const out: Look = { ...look, ...Object.fromEntries(Object.entries(range.pick ?? {}).map(([key, list]) => [key, one(list as readonly unknown[])])) };
  if (range.arms) Object.assign(out, one(range.arms));
  // Pele e corpo nu são o mesmo material.
  if (look.armor === 'flesh' && look.skin === look.body) out.skin = out.body;
  const extras = (range.maybe ?? []).filter((p) => !look.props?.includes(p) && rng() < 0.34).slice(0, 2);
  // Adereço opcional do próprio traje pode faltar.
  const kept = (look.props ?? []).filter((p) => !range.maybe?.includes(p) || rng() < 0.6);
  out.props = [...kept, ...extras];
  out.bulk = look.bulk * (0.93 + rng() * 0.15);
  out.hunch = Math.max(0, look.hunch + (rng() - 0.5) * 0.12);
  out.scale = look.scale * (0.96 + rng() * 0.09);
  return out;
}
