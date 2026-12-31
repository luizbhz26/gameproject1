import { CanvasSource, Texture } from 'pixi.js';
import { bayer } from '../art/pix';

export const pixelTexture = (canvas: HTMLCanvasElement, repeat = false) =>
  new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest', addressMode: repeat ? 'repeat' : 'clamp-to-edge' }) });

/** Mancha branca com alfa pontilhado; a cor vem do tint. */
function radial(size: number, alpha: (d: number, angle: number) => number, dither = true): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = Math.max(0, alpha(Math.hypot(x - c, y - c) / c, Math.atan2(y - c, x - c)));
    image.data.set([255, 255, 255, (dither ? Math.floor(a * 10 + bayer(x, y)) / 10 : a) * 255], (y * size + x) * 4);
  }
  ctx.putImageData(image, 0, 0);
  const texture = pixelTexture(canvas);
  // Sem pontilhado, a textura é feita para ser ampliada.
  if (!dither) texture.source.scaleMode = 'linear';
  return texture;
}

export const makeTextures = () => ({
  glow: radial(64, (d) => (1 - d) ** 2 * 0.95),
  halo: radial(128, (d) => (1 - d) ** 2 * 0.95, false),
  rays: radial(300, (d, a) => (1 - d) ** 1.4 * 0.5 * Math.max(0, Math.sin(a * 9) * 0.5 + Math.sin(a * 14 + 1.7) * 0.4 + 0.1), false),
  disc: radial(64, (d) => (d < 0.96 ? 1 : 0)),
  shadow: radial(32, (d) => (d < 1 ? 0.75 - d * 0.35 : 0)),
});
