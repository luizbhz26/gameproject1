// Personagens em pixel art: um esqueleto em 2D, membros com volume e roupas por cima.
import { Pix, bayer, mix, seeded, type Color } from './pix';
import type { FoeId, Job, WeaponId } from '../data';

type Ramp = readonly [Color, Color, Color, Color];
const ramp = (c: Color): Ramp => [mix(c, 0x14101f, 0.62), mix(c, 0x1d1a30, 0.32), c, mix(c, 0xffe9b8, 0.34)];
const SKIN = [0xe6b08a, 0xc98a62, 0xa5693f, 0x7c4a2d, 0x5a3524, 0xd69d74].map(ramp);
const ROT = [0x8a9a6c, 0x77906f, 0x9a9878, 0x6f8580].map(ramp);
const HAIR = [0x241a1a, 0x4a2c1c, 0x8a5a2a, 0x6d6a6a, 0x8f3a20, 0x15151d].map(ramp);
const CLOTH = [0xa8402f, 0x3f6f7a, 0xc98d2e, 0x5b6b3a, 0x7a4a6a, 0x46608c, 0x9a6a44, 0x3c4a50].map(ramp);
const PANTS = [0x3a4560, 0x4e4636, 0x2f3438, 0x5d5040].map(ramp);
const STEEL = ramp(0x9aa7ad), WOOD = ramp(0x8a5a34), DARK = ramp(0x33363c), BLOOD = ramp(0x8c1f1f), LEATHER = ramp(0x6a4326), WHITE = ramp(0xd9dccf);
const LINE = 0x120f16;

type Hat = 'nada' | 'bone' | 'palha' | 'capacete' | 'gorro' | 'bandana' | 'choque' | 'capuz' | 'veu' | 'quepe';
interface Look {
  k: number; skin: Ramp; hair: Ramp; cut: number; top: Ramp; pants: Ramp; boots: Ramp; hat: Hat; hatColor: Ramp;
  pack: Ramp | null; vest: Ramp | null; apron: Ramp | null; cross: boolean; glasses: boolean; beard: boolean; sleeves: boolean;
  dead: boolean; belly: number; torn: number; seed: number; skirt: Ramp | null; weapon: WeaponId | 'cutelo' | null; scarf: Ramp | null; lean: number;
}
export type Anim = 'idle' | 'walk' | 'run' | 'hit' | 'dead' | 'corpse';
/** Em `corpse` cada quadro é uma pose diferente de corpo no chão. */
export const FRAMES: Record<Anim, number> = { idle: 4, walk: 8, run: 8, hit: 5, dead: 5, corpse: 4 };
/** Quanto o chão anda em um ciclo completo de passos, para o pé não deslizar. */
export const STRIDE = { walk: 44, shamble: 31, run: 76 };
interface Pose { arms: [number, number, number, number]; legs: [number, number, number, number]; prone: boolean }
const POSES: Pose[] = [
  { arms: [2.5, 3.0, -0.75, -0.35], legs: [0.1, 0.02, -0.3, 0.12], prone: false },
  { arms: [-0.5, -1.1, 0.5, 1.3], legs: [0.75, -0.55, -0.08, 0], prone: false },
  { arms: [3.3, 2.7, -1.0, -1.5], legs: [0.3, 0.1, -0.38, -0.5], prone: false },
  { arms: [2.9, 3.4, 0.9, 2.1], legs: [0.28, -0.1, -0.2, 0.3], prone: true },
];

export function personLook(seed: number, job: Job, weapon: WeaponId | null): Look {
  const r = seeded(seed), any = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const l: Look = { k: 1, skin: any(SKIN), hair: any(HAIR), cut: Math.floor(r() * 5), top: any(CLOTH), pants: any(PANTS), boots: any([LEATHER, DARK]), hat: 'nada', hatColor: any(CLOTH), pack: any([LEATHER, ramp(0x5b6b3a), ramp(0x46608c)]), vest: null, apron: null, cross: false, glasses: false, beard: r() < 0.3, sleeves: r() < 0.7, dead: false, belly: 0, torn: 0, seed, skirt: null, weapon, scarf: r() < 0.35 ? any(CLOTH) : null, lean: 1 };
  if (job === 'seguranca') { l.vest = ramp(0x2c3a4a); l.hat = 'bone'; l.hatColor = ramp(0x2c3a4a); }
  if (job === 'saude') { l.top = ramp(0x8fc0b4); l.pants = ramp(0x6d9c94); l.cross = true; l.scarf = null; }
  if (job === 'mecanica') { l.top = l.pants = ramp(0x4b6388); l.hat = 'bandana'; l.hatColor = ramp(0xb8452e); }
  if (job === 'roca') { l.hat = 'palha'; l.hatColor = ramp(0xd8b464); l.top = any([ramp(0xa8402f), ramp(0x46608c)]); }
  if (job === 'cozinha') { l.apron = WHITE; l.hat = 'bandana'; l.hatColor = WHITE; }
  if (job === 'esporte') { l.top = ramp(0xd8a72c); l.sleeves = false; l.pants = ramp(0x2f6b50); }
  if (job === 'entrega') { l.hat = 'capacete'; l.hatColor = ramp(0xc43d2c); l.pack = ramp(0xc43d2c); l.top = ramp(0x3c4a50); }
  if (job === 'ensino') { l.glasses = true; l.top = ramp(0x8a6a4a); l.scarf = ramp(0x7a2f3a); }
  return l;
}
export function foeLook(foe: FoeId, seed: number): Look {
  const r = seeded(seed * 77 + foe.length * 13), any = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const l: Look = { k: 1, skin: any(ROT), hair: any(HAIR), cut: Math.floor(r() * 5), top: any(CLOTH), pants: any(PANTS), boots: any([LEATHER, DARK, ROT[0]]), hat: 'nada', hatColor: any(CLOTH), pack: null, vest: null, apron: null, cross: false, glasses: false, beard: r() < 0.15, sleeves: r() < 0.5, dead: true, belly: 0, torn: 0.34, seed, skirt: null, weapon: null, scarf: null, lean: 5 };
  if (foe === 'corredor') { l.hat = r() < 0.5 ? 'capuz' : 'nada'; l.hatColor = l.top; l.lean = 8; l.top = any([ramp(0xa8402f), ramp(0xc98d2e), ramp(0x46608c)]); if (l.hat === 'capuz') l.hatColor = l.top; }
  if (foe === 'inchado') { l.belly = 7; l.k = 1.1; l.skin = ramp(0x93a25e); l.lean = 1; l.torn = 0.5; l.top = ramp(0xb9a98a); }
  if (foe === 'gritador') { l.skin = ramp(0xa9a79a); l.cut = 3; l.hair = HAIR[5]; l.top = ramp(0x6b4a66); l.sleeves = false; l.lean = 3; }
  if (foe === 'blindado') { l.hat = 'choque'; l.hatColor = ramp(0x39434f); l.vest = ramp(0x39434f); l.top = ramp(0x2c3440); l.pants = ramp(0x2c3440); l.torn = 0.12; l.sleeves = true; l.lean = 3; }
  if (foe === 'saqueador' || foe === 'atirador') { Object.assign(l, { dead: false, skin: any(SKIN), lean: 2, torn: 0.06, vest: foe === 'saqueador' ? LEATHER : null, hat: any(['gorro', 'bandana', 'capuz'] as const), scarf: BLOOD, top: any([ramp(0x4a4038), ramp(0x3c4a50), ramp(0x55432e)]), weapon: foe === 'atirador' ? 'rifle' : any(['taco', 'machado', 'faca'] as const), pack: DARK, sleeves: true }); l.hatColor = any([DARK, BLOOD, LEATHER]); }
  if (foe === 'noiva') { l.k = 1.4; l.skirt = WHITE; l.top = WHITE; l.hat = 'veu'; l.hatColor = WHITE; l.cut = 3; l.skin = ramp(0xa3a99a); l.torn = 0.12; l.lean = 3; l.sleeves = true; }
  if (foe === 'acougueiro') { l.k = 1.62; l.belly = 4; l.apron = ramp(0xc9b8a0); l.top = ramp(0x8a8f8a); l.sleeves = false; l.weapon = 'cutelo'; l.skin = ramp(0x8f8f72); l.cut = 4; l.lean = 3; l.torn = 0.08; }
  if (foe === 'patrulheiro') { l.k = 1.45; l.vest = ramp(0x3c4438); l.top = ramp(0xb39a5c); l.pants = ramp(0x4a4a3c); l.hat = 'quepe'; l.hatColor = ramp(0x4a4a3c); l.sleeves = true; l.torn = 0.08; l.glasses = true; l.lean = 3; l.weapon = 'taco'; }
  return l;
}

/** Folha de quadros: tamanho e ponto dos pés iguais em todos. */
export const SIZE = (k: number, lie = false) => (lie ? { w: Math.ceil(84 * k), h: Math.ceil(44 * k), x: Math.round(42 * k), y: Math.ceil(28 * k) } : { w: Math.ceil(76 * k), h: Math.ceil(66 * k), x: Math.round(32 * k), y: Math.ceil(66 * k) - 5 });

export function drawFigure(l: Look, anim: Anim, frame: number, flip = false): HTMLCanvasElement {
  const lie = anim === 'corpse' ? POSES[frame % POSES.length] : null, moving = anim === 'walk' || anim === 'run', run = anim === 'run', sun = flip ? -0.5 : 0.5;
  const { w, h, x: fx, y: fy } = SIZE(l.k, !!lie), p = new Pix(w, h), k = l.k, noise = seeded(l.seed + 5);
  const grain = Array.from({ length: 64 }, () => noise());
  const u = frame / FRAMES[anim], a = u * Math.PI * 2;
  // Queda: o corpo inteiro gira em torno dos pés.
  const fall = lie ? 1.53 : anim === 'dead' ? [0.25, 0.75, 1.25, 1.5, 1.52][frame] : 0, cs = Math.cos(-fall), sn = Math.sin(-fall);
  const face = lie?.prone ? -1 : 1, flat = lie ? 2.6 * k : 0;
  const R = (X: number, y: number): [number, number] => { const x = X * face; return [fx + (x * cs - y * sn) * k + fall * 9 * k, fy + (x * sn + y * cs) * k - fall * 2.2 * k + flat]; };

  /** Membro com volume: cápsula de raio variável, iluminada pela direita e por cima. */
  const limb = (x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, c: Ramp, tear = 0) => {
    const [ax, ay] = R(x1, y1), [bx, by] = R(x2, y2), ra = r1 * k, rb = r2 * k, dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1, m = Math.max(ra, rb) + 1;
    for (let y = Math.floor(Math.min(ay, by) - m); y <= Math.max(ay, by) + m; y++) for (let x = Math.floor(Math.min(ax, bx) - m); x <= Math.max(ax, bx) + m; x++) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)), r = ra + (rb - ra) * t, nx = (x - ax - dx * t) / r, ny = (y - ay - dy * t) / r, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const light = nx * sun - ny * 0.55 + Math.sqrt(1 - d) * 0.45 + (bayer(x, y) - 0.5) * 0.16;
      let col = c;
      if (tear && grain[((x >> 1) * 7 + (y >> 1) * 13) & 63] < tear * 0.5) col = grain[((x >> 2) * 3 + (y >> 2) * 5) & 63] < 0.4 ? BLOOD : l.skin;
      p.set(x, y, col[light > 0.74 ? 3 : light > 0.3 ? 2 : light > -0.12 ? 1 : 0]);
    }
  };
  const dot = (x: number, y: number, c: Color, s = 1) => { const [X, Y] = R(x, y), n = Math.max(1, Math.round(s * k)); p.rect(X - (n - 1) / 2, Y - (n - 1) / 2, n, n, c); };
  const line = (x1: number, y1: number, x2: number, y2: number, c: Color, t = 1) => { const [a1, b1] = R(x1, y1), [a2, b2] = R(x2, y2); p.line(a1, b1, a2, b2, c, Math.max(1, Math.round(t * k))); };

  const z = l.dead, breath = anim === 'idle' ? Math.sin(a) * 0.6 : 0, bob = run ? Math.abs(Math.sin(a)) * 3 - 1.2 : moving ? Math.abs(Math.sin(a)) * 1.3 : 0;
  // Golpe: recua, avança no quadro do impacto e volta.
  const punch = anim === 'hit' ? [-0.5, 1, 0.75, 0.35, 0.1][frame] : 0;
  const lean = l.lean + (run ? 4.5 : moving ? 1.5 : 0) + punch * 2.5;
  const hip = { x: 0, y: -20 + bob - (z ? -1 : 0) }, chest = { x: lean * 0.75, y: hip.y - 13 - breath * 0.5 }, neck = { x: lean, y: hip.y - 16.5 - breath }, head = { x: lean + (z ? 3 : 1.2), y: neck.y - 5.2 + (z ? 1 : 0) };

  const leg = (phase: number, back: boolean) => {
    const s = Math.sin(a + phase), c = Math.cos(a + phase), walk = moving, amp = run ? 0.92 : z ? 0.42 : 0.62;
    const th = lie ? lie.legs[back ? 2 : 0] : walk ? s * amp : back ? -0.2 : 0.2 + punch * 0.15, kn = lie ? lie.legs[back ? 3 : 1] : walk ? th - Math.max(0, c) * (run ? 1.5 : z ? 0.5 : 0.95) - 0.08 : th - (back ? 0.15 : 0.1);
    const kx = hip.x + Math.sin(th) * 10 + (back ? -1 : 1), ky = hip.y + Math.cos(th) * 10, ax = kx + Math.sin(kn) * 9, ay = Math.min(-1.5, ky + Math.cos(kn) * 9);
    const c1: Ramp = back ? [l.pants[0], l.pants[0], l.pants[1], l.pants[2]] : l.pants;
    limb(hip.x + (back ? -1 : 1), hip.y, 3.8, kx, ky, 2.9, c1, l.torn); limb(kx, ky, 2.8, ax, ay, 2.1, c1, l.torn);
    limb(ax - 0.5, ay + 0.2, 2.2, ax + 3.4, ay + 0.9, 1.6, l.boots);
  };
  const arm = (back: boolean): [number, number, number] => {
    const sx = chest.x + (back ? 1.5 : -1), sy = chest.y - 1.5, gun = l.weapon && ['pistola', 'besta', 'espingarda', 'rifle'].includes(l.weapon);
    let sh: number, el: number;
    const sw = moving ? Math.sin(a + (back ? 0 : Math.PI)) * (run ? 0.95 : 0.5) : 0;
    if (lie) { sh = lie.arms[back ? 0 : 2]; el = lie.arms[back ? 1 : 3]; }
    else if (z && !l.weapon) { sh = 1.25 + (back ? 0.2 : -0.1) + Math.sin(a + (back ? 1 : 0)) * 0.12 + punch * 0.5; el = sh + 0.35 - punch * 0.3; }
    else if (gun) { const up = run ? 0.5 + Math.sin(a * 2) * 0.08 : moving ? 0.35 : 0; sh = (back ? 1.35 : 0.85) - up - punch * 0.12; el = (back ? 1.6 : 1.75) - up * 0.7 - punch * 0.08; }
    else if (l.weapon && !back) { sh = anim === 'hit' ? [3.0, 1.5, 1.0, 0.8, 0.6][frame] : 0.35 + sw * 0.4; el = anim === 'hit' ? [3.5, 1.4, 0.7, 0.9, 1.2][frame] : 1.5 + sw * 0.3; }
    else { sh = 0.1 + sw; el = sh + (run ? 1.25 : 0.55); }
    const ex = sx + Math.sin(sh) * 7.5, ey = sy + Math.cos(sh) * 7.5, hx = ex + Math.sin(el) * 7, hy = ey + Math.cos(el) * 7;
    const shade = (c: Ramp): Ramp => (back ? [c[0], c[0], c[1], c[2]] : c);
    limb(sx, sy, 2.9, ex, ey, 2.2, shade(l.top), l.torn);
    limb(ex, ey, 2.1, hx, hy, 1.7, shade(l.sleeves ? l.top : l.skin), l.sleeves ? l.torn : 0);
    limb(hx, hy, 1.9, hx + Math.sin(el), hy + Math.cos(el), 1.7, shade(l.skin));
    return [hx, hy, el];
  };

  arm(true);
  if (l.pack) { limb(chest.x - 6, chest.y + 1, 3.8, hip.x - 5.5, hip.y - 5, 4, l.pack); line(chest.x - 8, chest.y + 4, chest.x - 3, chest.y + 4, l.pack[0]); limb(chest.x - 7, chest.y - 3.2, 1.9, chest.x - 4, chest.y - 3.6, 1.9, WHITE); }
  leg(Math.PI, true);
  if (!l.skirt) leg(0, false);
  limb(hip.x, hip.y, 4.3, chest.x, chest.y, 5.2, l.top, l.torn);
  if (l.skirt) for (let i = -2; i <= 2; i++) limb(hip.x, hip.y - 2, 4, hip.x + i * 3.6 + (moving ? Math.sin(a + i) * (run ? 2 : 1) : 0), -2, 2.8, i % 2 ? [l.skirt[0], l.skirt[1], l.skirt[1], l.skirt[2]] : l.skirt, l.torn);
  if (l.belly) limb(hip.x + 2.5, hip.y - 3, 4 + l.belly * 0.72, chest.x + 1.5, chest.y + 4, 3.5 + l.belly * 0.5, l.torn > 0.3 ? l.skin : l.top, l.torn > 0.3 ? 0.12 : 0);
  if (!l.skirt && !l.belly) line(hip.x - 4, hip.y - 1, hip.x + 4, hip.y - 1, LEATHER[0], 1.4);
  if (l.vest) { limb(hip.x + 0.4, hip.y - 4, 4.8, chest.x + 0.2, chest.y + 1, 5.5, l.vest); for (const i of [0, 1]) { dot(chest.x - 1 + i * 4, chest.y + 7, l.vest[3], 2); dot(chest.x - 1 + i * 4, chest.y + 8.5, l.vest[0], 2); } line(chest.x - 3, chest.y + 2.5, chest.x + 4, chest.y + 2.5, l.vest[3]); }
  if (l.apron) { const g = l.belly * 0.9; limb(hip.x + 2 + g, hip.y + 5, 3.4, chest.x + 2.5 + g * 0.6, chest.y + 4, 3.4, l.apron); if (z) for (let i = 0; i < 9; i++) dot(hip.x + g + grain[i] * 5, hip.y + 6 - grain[i + 9] * 12, BLOOD[i % 3], 1 + grain[i + 20] * 1.5); }
  if (l.cross) { line(chest.x + 1, chest.y + 3, chest.x + 4, chest.y + 3, 0xd0392b); line(chest.x + 2.5, chest.y + 1.5, chest.x + 2.5, chest.y + 4.5, 0xd0392b); }
  if (z && !l.vest && l.torn > 0.2) for (let i = 0; i < 3; i++) line(chest.x - 1, chest.y + 3 + i * 2, chest.x + 3, chest.y + 3.5 + i * 2, i % 2 ? BLOOD[1] : 0xcfc6a0);
  if (l.pack) line(chest.x + 1, chest.y - 3, chest.x - 1, chest.y + 6, l.pack[0]);

  // Cabeça
  limb(chest.x, chest.y - 2, 2.2, neck.x + 0.6, neck.y - 0.5, 2, l.skin);
  if (l.cut === 3 && l.hat !== 'capuz') limb(head.x - 3, head.y, 3, head.x - 5, head.y + (l.k > 1.2 ? 13 : 9), 1.6, l.hair);
  if (l.hat === 'veu') for (let i = 0; i < 4; i++) limb(head.x - 3, head.y - 3, 2.4, head.x - 7 - i * 1.5, head.y + 9 + i * 5, 2.6, i % 2 ? [WHITE[0], WHITE[1], WHITE[1], WHITE[2]] : WHITE, 0.1);
  limb(head.x - 0.4, head.y - 1, 4.9, head.x + 0.8, head.y + 1.6, 3.7, l.skin);
  dot(head.x + 4.8, head.y + 0.4, l.skin[2], 1.4);
  const mouth = z && (anim === 'hit' || l.seed % 2 === 0);
  if (z) { dot(head.x + 2.4, head.y - 0.9, 0x1a1015, 2); if (!lie) dot(head.x + 2.8, head.y - 0.9, 0xf4e27a); if (mouth) { dot(head.x + 2.8, head.y + 3.2, 0x3a0d12, 2.6); dot(head.x + 2, head.y + 2.2, 0xd8d0b0); } else line(head.x + 1.5, head.y + 3, head.x + 4, head.y + 3, 0x3a0d12); dot(head.x - 1, head.y + 2.4, BLOOD[1], 1.5); dot(head.x + 3, head.y + 5, BLOOD[1]); }
  else { dot(head.x + 2.7, head.y - 0.6, 0x17121a, 1.3); line(head.x + 1.6, head.y - 2.1, head.x + 3.8, head.y - 2, l.hair[0]); if (!l.scarf || l.hat === 'nada') line(head.x + 2, head.y + 2.9, head.x + 3.4, head.y + 2.9, l.skin[0]); dot(head.x - 1, head.y + 0.6, l.skin[1], 1.6); }
  if (l.beard) { limb(head.x + 0.6, head.y + 3.4, 2.4, head.x + 2.5, head.y + 3.8, 1.9, l.hair); dot(head.x + 3, head.y + 2.6, l.skin[0]); }
  if (l.cut < 4 || l.hat !== 'nada') {
    limb(head.x - 2.8, head.y - 2.6, 3.4, head.x + 0.6, head.y - 4.3, 2.6, l.hair);
    if (l.cut === 1) limb(head.x - 4, head.y + 0.5, 2, head.x - 4, head.y + 3, 1.4, l.hair);
    if (l.cut === 2 && l.hat === 'nada') for (let i = 0; i < 4; i++) limb(head.x - 3.4 + i * 1.9, head.y - 5.2, 2.1, head.x - 3.4 + i * 1.9, head.y - 5.6, 2, l.hair);
    if (l.cut === 0 && l.hat === 'nada') limb(head.x + 0.5, head.y - 4.6, 1.8, head.x + 3.2, head.y - 3.4, 1.1, l.hair);
  }
  const H = l.hatColor;
  if (l.hat === 'bone' || l.hat === 'quepe') { limb(head.x - 2, head.y - 4, 3.3, head.x + 1, head.y - 4.6, 3, H); line(head.x + 1, head.y - 2.6, head.x + 7, head.y - 2.3, H[1], 1.5); if (l.hat === 'quepe') { limb(head.x - 4, head.y - 7, 1.7, head.x + 3.6, head.y - 7.4, 1.7, H); dot(head.x + 2.4, head.y - 5, 0xe0b94a, 1.6); } }
  if (l.hat === 'palha') { limb(head.x - 1.5, head.y - 5, 3, head.x + 1, head.y - 5.4, 2.8, H); limb(head.x - 8, head.y - 2.8, 1, head.x + 8, head.y - 3, 1, H); line(head.x - 3.6, head.y - 4.2, head.x + 3.4, head.y - 4.4, 0x8c1f1f); }
  if (l.hat === 'gorro') limb(head.x - 1.8, head.y - 3.6, 3.9, head.x + 0.8, head.y - 4.4, 3.2, H);
  if (l.hat === 'bandana') { limb(head.x - 2, head.y - 3.6, 3.5, head.x + 1.4, head.y - 3.9, 2.4, H); line(head.x - 5, head.y - 1.8, head.x - 7.5, head.y + 1.5, H[1], 1.4); }
  if (l.hat === 'capacete' || l.hat === 'choque') { limb(head.x - 1, head.y - 2.4, 5.5, head.x - 0.5, head.y - 1.5, 5.3, H); limb(head.x + 2.8, head.y - 0.9, 2.6, head.x + 3, head.y + 0.3, 2.5, l.hat === 'choque' ? ramp(0x6f9095) : ramp(0x2c3b48)); dot(head.x + 3.8, head.y - 1.8, 0xe8f4f0, 1.2); if (!z) line(head.x - 4, head.y - 4, head.x + 2, head.y - 6, WHITE[3]); }
  if (l.hat === 'capuz') { limb(head.x - 2.6, head.y - 1.6, 4.5, head.x - 2.6, head.y + 3, 3.8, H); limb(head.x - 1, head.y - 4, 2.8, head.x + 2, head.y - 4, 1.9, H); }
  if (l.hat === 'veu') { limb(head.x - 3, head.y - 4, 2.4, head.x + 1, head.y - 5, 1.8, WHITE); for (let i = 0; i < 3; i++) dot(head.x - 2 + i * 2.2, head.y - 6.2, [0xd98a9a, 0xe8e0c8, 0xb85a6a][i], 2); }
  if (l.glasses) { dot(head.x + 2.8, head.y - 0.6, z ? 0x1a1a20 : 0xdbe8e4, 2.4); if (!z) dot(head.x + 3, head.y - 0.6, 0x17121a); line(head.x - 2, head.y - 0.8, head.x + 2, head.y - 0.8, 0x2a2228); }
  if (l.scarf) { limb(neck.x - 2, neck.y + 1.3, 2.1, neck.x + 2.4, neck.y + 1.8, 2, l.scarf); if (!l.dead && (l.hat === 'gorro' || l.hat === 'bandana' || l.hat === 'capuz') && l.vest !== undefined && l.pack === DARK) limb(head.x + 0.6, head.y + 2.6, 2.7, head.x + 3, head.y + 2.6, 2.2, l.scarf); }

  if (!l.skirt && anim !== 'dead') { /* a perna da frente já está atrás do tronco */ }
  const draw = (hx: number, hy: number, el: number) => {
    const W = l.weapon; if (!W || lie) return;
    const ang = W === 'pistola' || W === 'rifle' || W === 'espingarda' || W === 'besta' ? 1.57 - (run ? 0.5 : moving ? 0.35 : 0) + (punch > 0 ? punch * 0.14 : 0) : el + 1.35 - (anim === 'hit' && frame > 0 ? 0.9 : 0);
    const dx = Math.sin(ang), dy = Math.cos(ang), at = (d: number, side = 0): [number, number] => [hx + dx * d + dy * side, hy + dy * d - dx * side];
    const seg = (a1: number, b1: number, c: Ramp, r: number, side = 0) => { const [x1, y1] = at(a1, side), [x2, y2] = at(b1, side); limb(x1, y1, r, x2, y2, r, c); };
    if (W === 'pistola') { seg(0, 6, DARK, 1.1, 1); seg(0, 0.4, DARK, 1.3, -0.6); dot(...at(5, 1.6), STEEL[2]); }
    if (W === 'rifle') { seg(-7, -2, WOOD, 1.8); seg(-2, 6, WOOD, 1.3); seg(4, 16, DARK, 0.9, 0.4); seg(0, 5, DARK, 1, 2.6); }
    if (W === 'espingarda') { seg(-7, -2, WOOD, 2); seg(-1, 12, DARK, 1.2, 0.6); seg(4, 8, WOOD, 1.5, -0.8); }
    if (W === 'besta') { seg(-6, 9, WOOD, 1.3); const [x1, y1] = at(8, 6), [x2, y2] = at(8, -6), [x3, y3] = at(1, 0); line(x1, y1, ...at(10, 0), DARK[2], 1.4); line(x2, y2, ...at(10, 0), DARK[2], 1.4); line(x1, y1, x3, y3, 0xd8d0b0); line(x2, y2, x3, y3, 0xd8d0b0); }
    if (W === 'faca') { seg(-1, 1.5, WOOD, 1.1); seg(2, 7.5, STEEL, 1); }
    if (W === 'taco') { seg(-2, 5, WOOD, 1); seg(5, 15, WOOD, 1.8); for (const d of [8, 11, 14]) { dot(...at(d, 2.4), STEEL[3]); dot(...at(d, -2.4), STEEL[2]); } }
    if (W === 'machado') { seg(-3, 14, WOOD, 1); seg(12, 12.5, STEEL, 2.4, 2.6); seg(11, 14, STEEL, 1.3, 4.6); seg(12, 13, BLOOD, 1.6, 0.2); }
    if (W === 'cutelo') { seg(-2, 2, WOOD, 1.2); seg(4, 11, STEEL, 2.6, 0.5); dot(...at(10, 1), DARK[0], 1.2); seg(5, 8, BLOOD, 1, 2.4); }
  };
  // Arma na mão da frente; o braço passa por cima do cabo.
  const probe = { w: l.weapon };
  if (probe.w) { const keep = p.data.slice(); const [hx, hy, el] = arm(false); p.data.set(keep); draw(hx, hy, el); }
  arm(false);
  if (lie && (z || l.scarf)) wounds(p, l.seed + frame);
  rim(p, flip);
  return p.flush();
}

/** Feridas e sujeira de quem caiu, e a cor mais apagada. */
function wounds(p: Pix, seed: number) {
  const r = seeded(seed * 31 + 7), { data, w, h } = p, spots = Array.from({ length: 4 }, () => [r() * w, h * (0.6 + r() * 0.35), 1.6 + r() * 2.6]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, v = data[i]; if (!v) continue;
    let c = ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
    c = mix(c, 0x2a2430, 0.22);
    if (spots.some(([a, b, s]) => Math.hypot(x - a, (y - b) * 1.3) < s)) c = mix(c, 0x7a1418, 0.72);
    p.set(x, y, c);
  }
}
/** Contorno que puxa a cor vizinha: escuro na sombra, mais claro no lado da luz. */
function rim(p: Pix, flip: boolean) {
  const { data, w, h } = p, out: [number, Color][] = [], back = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255), d = flip ? -1 : 1;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (data[i]) continue;
    const lit = data[i - d] || data[i + w], dark = data[i + d] || data[i - w];
    if (lit || dark) out.push([i, mix(back(lit || dark), LINE, lit && !dark ? 0.7 : 0.88)]);
  }
  for (const [i, c] of out) p.set(i % w, (i / w) | 0, c);
}

const cache = new Map<string, HTMLCanvasElement>();
export interface Sprite { look: Look; key: string }
export const personSprite = (seed: number, job: Job, weapon: WeaponId | null): Sprite => ({ look: personLook(seed, job, weapon), key: `p${seed}${job}${weapon}` });
export const foeSprite = (foe: FoeId, seed: number): Sprite => ({ look: foeLook(foe, seed), key: `f${foe}${seed}` });
export function frameOf(s: Sprite, anim: Anim, frame: number, white = false, flip = false): HTMLCanvasElement {
  const key = `${s.key}|${anim}${frame}${white ? 'w' : ''}${flip ? 'f' : ''}`;
  let c = cache.get(key);
  if (!c) {
    if (white) {
      const base = frameOf(s, anim, frame, false, flip);
      c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
      const g = c.getContext('2d')!; g.drawImage(base, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff3d6'; g.fillRect(0, 0, c.width, c.height);
    } else c = drawFigure(s.look, anim, frame, flip);
    if (cache.size > 3200) cache.clear();
    cache.set(key, c);
  }
  return c;
}
/** Busto para as fichas. */
export function bust(s: Sprite, bg: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 44; c.height = 44;
  const g = c.getContext('2d')!; g.fillStyle = bg; g.fillRect(0, 0, 44, 44);
  const big = drawFigure({ ...s.look, k: 1.6 * s.look.k ** 0.2, weapon: null }, 'idle', 0), z = SIZE(1.6 * s.look.k ** 0.2);
  g.drawImage(big, 22 - z.x - 3, 30 - z.y + 54);
  return c;
}
