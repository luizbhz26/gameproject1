// Traduz os equipamentos de um herói para a aparência dele.
import type { HeroId } from '../data';
import { LEGENDARY, LEGENDS, RARITIES, SLOTS, activeSets, setOf, type Gear, type Item } from '../gear';
import { lookPath, type Save } from '../engine';
import { as, mat, type Mat } from './body';
import { lookFor, type Look } from './figures';
import { mix, type Color } from './pix';

export const itemColor = (item: Item): Color => setOf(item)?.color ?? (item.rarity === LEGENDARY ? LEGENDS[item.name].color : parseInt(RARITIES[item.rarity].color.slice(1), 16));

const METAL: (Mat | null)[] = [null, mat(0x8a9088, true), mat(0x5f86b8, true), mat(0x8556b0, true), null];
const tinted = (m: Mat, color: Color, amount: number): Mat => ({ ...m, tones: m.tones.map((t, i) => mix(t, color, amount * (0.4 + i * 0.2))) });

/** Comum não muda nada; daí em diante, cada raridade acrescenta algo visível. */
export function dress(look: Look, gear: Gear = {}): Look {
  const out: Look = { ...look };
  const { weapon, armor, relic } = gear;
  if (weapon && weapon.rarity > 0) {
    const color = itemColor(weapon);
    out.blade = weapon.rarity === LEGENDARY ? tinted(mat(0x5a5560, true), color, 0.5) : tinted(look.blade, METAL[weapon.rarity]!.tones[3], 0.55);
    if (weapon.rarity >= 2) { out.flare = color; out.runes = weapon.rarity >= 3; }
  }
  if (armor && armor.rarity > 0) {
    const color = itemColor(armor);
    out.trim = armor.rarity === LEGENDARY ? mat(mix(color, 0x8a6a3a, 0.35), true) : METAL[armor.rarity]!;
    if (armor.rarity >= 2) out.gem = color;
    if (armor.rarity >= 3) out.spikes = true;
    if (armor.rarity === LEGENDARY) out.body = tinted(look.body, color, 0.22);
  }
  if (relic) out.relic = { color: itemColor(relic), shards: relic.rarity >= 3 ? 3 : relic.rarity >= 1 ? 2 : 1, ring: relic.rarity === LEGENDARY };
  // Peças de classe pintam o que cobrem com a cor do conjunto
  if (weapon?.hero) { out.blade = tinted(mat(0x5a5560, true), itemColor(weapon), 0.42); out.flare = itemColor(weapon); }
  if (armor?.hero) {
    const color = itemColor(armor);
    out.cloth = as(mat(mix(color, 0x241820, 0.52)), 'weave');
    out.trim = mat(mix(color, 0x8a7a60, 0.4), true);
    out.body = tinted(look.body, color, 0.14);
  }
  if (activeSets(gear).some((s) => s.count === 3)) out.props = [...(look.props ?? []).filter((p) => p !== 'aura'), 'aura'];
  return out;
}

export const heroLook = (save: Save, id: HeroId): Look => dress(lookFor(id, lookPath(id, save.talents[id])), save.gear[id]);

/** Muda só quando a aparência muda. */
export const lookKey = (save: Save, id: HeroId): string =>
  `${lookPath(id, save.talents[id])}|${SLOTS.map((s) => { const i = save.gear[id]?.[s]; return i ? `${i.rarity}.${i.hero ? `s${i.name}` : i.rarity === LEGENDARY ? i.name : ''}` : '-'; }).join('|')}`;
