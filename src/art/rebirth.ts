// A fogueira do renascimento: um quadro largo, com a chama viva, no topo da janela do Legado.
import { flame, kneeler, mist, spire, toneOf, tower } from './pieces';
import { Pix, bayer, mix, seeded } from './pix';
import { PALETTES, bonfire } from './scenery';

const W = 300, H = 96, FLOOR = 82, FIRE_X = 150;

let still: HTMLCanvasElement | null = null;

function paint(): HTMLCanvasElement {
  const p = new Pix(W, H), rng = seeded(41), palette = PALETTES.ramparts[0];
  p.gradient(0, H, [0x0c0a10, 0x1c1720, 0x40323a, 0x7c5a4c], 10);
  const far = toneOf(0x54424a, 0xffc890, 0.6), mid = toneOf(0x33282f, 0xffb878, 0.9), near = toneOf(0x1a151b, 0xffa860, 1);
  for (const [x, w, h] of [[18, 12, 44], [52, 9, 34], [84, 14, 58], [118, 8, 30], [176, 9, 34], [204, 15, 62], [240, 10, 38], [270, 13, 48]]) tower(p, x, FLOOR, w, h, far, rng, 'spire', 0.2);
  mist(p, 44, FLOOR, 0x7c5a4c, 0, 0.6);
  for (const [x, w, h] of [[-4, 20, 56], [284, 20, 52]]) tower(p, x, FLOOR, w, h, mid, rng, 'ruin', 0);
  // O sino que chama de volta, entre dois pilares
  for (const x of [34, 62]) { p.rect(x, 34, 4, FLOOR - 34, mid.ramp[2]); spire(p, x - 1, 34, 6, 10, mid); }
  p.rect(32, 36, 36, 3, mid.ramp[4]);
  p.poly([46, 40, 54, 40, 57, 52, 59, 56, 41, 56, 43, 52], (x) => mid.ramp[Math.max(1, Math.min(mid.ramp.length - 1, Math.round(6 - Math.abs(x - 52) * 0.6)))]);
  p.rect(49, 56, 2, 3, near.ramp[1]);
  // Quem já voltou antes, ajoelhado em volta do fogo
  for (const [x, dir] of [[104, 1], [200, -1], [234, -1]] as const) kneeler(p, x, FLOOR + 3, 0.34, near, dir);
  for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) {
    const glow = Math.max(0, 1 - Math.hypot((x - FIRE_X) / 120, (y - FLOOR) / 26));
    p.set(x, y, mix(0x17121a, 0xb05a2c, Math.floor(glow * glow * 10 + bayer(x, y)) / 12));
  }
  bonfire(p, FIRE_X, FLOOR + 6, toneOf(0x6a5a58, 0xffc890, 1), palette);
  return p.flush();
}

/** Desenha a cena e mantém a chama acesa enquanto a janela estiver aberta. */
export function lightBonfire(canvas: HTMLCanvasElement): void {
  still ??= paint();
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const fire = flame(26, PALETTES.ramparts[0].fire, 2), small = flame(13, PALETTES.ramparts[0].fire, 5);
  const embers = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 60 - 30, speed: 9 + (i * 13) % 14, at: (i * 0.618) % 1 }));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = (t: number) => {
    ctx.drawImage(still!, 0, 0);
    const glow = ctx.createRadialGradient(FIRE_X, FLOOR - 8, 2, FIRE_X, FLOOR - 8, 70 + Math.sin(t * 7) * 3);
    glow.addColorStop(0, '#ff9a3070');
    glow.addColorStop(1, '#ff9a3000');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    for (const [s, x, y, o] of [[small, -9, 4, 3], [small, 9, 4, 6], [fire, 0, 3, 0]] as const) {
      const f = (Math.floor(t * 10) + o) % s.n;
      ctx.drawImage(s.canvas, f * s.w, 0, s.w, s.h, Math.round(FIRE_X + x - s.ox), Math.round(FLOOR + y - s.oy), s.w, s.h);
    }
    for (const e of embers) {
      const u = (e.at + t * e.speed / 80) % 1;
      ctx.fillStyle = u < 0.4 ? '#ffd468' : u < 0.75 ? '#ff9a30' : '#8a8088';
      ctx.fillRect(Math.round(FIRE_X + e.x * (0.3 + u) + Math.sin(t + e.x) * 4), Math.round(FLOOR - 6 - u * 76), 1, 1);
    }
  };
  draw(0);
  if (calm) return;
  const loop = (now: number) => {
    if (!canvas.isConnected || !canvas.closest('dialog')?.open) return;
    draw(now / 1000);
    setTimeout(() => requestAnimationFrame(loop), 70);
  };
  requestAnimationFrame(loop);
}
