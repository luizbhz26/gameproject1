// Retratos estáticos: a figura parada sobre um fundo.
import { Figure, REST, type Look } from './figures';

const W = 69, H = 78;

/** Figuras grandes ganham um enquadramento maior; o CSS mantém o tamanho na tela. */
export function drawPortrait(canvas: HTMLCanvasElement, look: Look, backdrop?: HTMLCanvasElement) {
  const figure = new Figure(look), k = look.scale > 1.5 ? look.scale * 1.12 : Math.max(1, look.scale * 1.04);
  canvas.width = Math.round(W * k);
  canvas.height = Math.round(H * k);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (backdrop) ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
  const x = look.kind === 'beast' ? 34 : 30;
  ctx.drawImage(figure.draw({ ...REST, time: 0.4 }), Math.round(x * k) - figure.ox, Math.round(75 * k) - figure.oy);
}
