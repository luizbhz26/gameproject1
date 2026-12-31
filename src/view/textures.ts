import { CanvasSource, Texture } from 'pixi.js';

export const pixelTexture = (canvas: HTMLCanvasElement, repeat = false) =>
  new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest', addressMode: repeat ? 'repeat' : 'clamp-to-edge' }) });

/** Mancha branca translúcida, feita para ser ampliada sem quadriculado; a cor vem do tint. */
function radial(size: number, alpha: (d: number, angle: number) => number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = Math.max(0, alpha(Math.min(1, Math.hypot(x - c, y - c) / c), Math.atan2(y - c, x - c)));
    image.data.set([255, 255, 255, a * 255], (y * size + x) * 4);
  }
  ctx.putImageData(image, 0, 0);
  const texture = pixelTexture(canvas);
  texture.source.scaleMode = 'linear';
  return texture;
}

export const makeTextures = () => ({
  glow: radial(64, (d) => Math.max(0, 1 - d) ** 2 * 0.95),
  halo: radial(128, (d) => Math.max(0, 1 - d) ** 2 * 0.95),
  rays: radial(300, (d, a) => (1 - d) ** 1.4 * 0.5 * Math.max(0, Math.sin(a * 9) * 0.5 + Math.sin(a * 14 + 1.7) * 0.4 + 0.1)),
  shadow: radial(32, (d) => Math.min(0.75, (1 - d) * 1.9)),
});
export type Textures = ReturnType<typeof makeTextures>;
