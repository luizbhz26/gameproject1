// Letras da cena, sem meios-tons: números desenhados à mão e nomes com a fonte da interface, recortada em pixels.
import { BitmapFont, Cache, Texture } from 'pixi.js';
import { pixelTexture } from './textures';

const NAMES = 'nomes-da-cena', DIGITS = 'numeros-da-cena';
/** Altura de cada fonte no atlas. Os números crescem só em múltiplos inteiros, para o pixel seguir quadrado. */
const NAME_SIZE = 24, DIGIT_SIZE = 10;
export const TEXT = { fontFamily: NAMES, fontSize: NAME_SIZE } as const;

const GLYPHS: Record<string, string> = {
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '.##.|###.|.##.|.##.|.##.|.##.|####', 2: '.###.|#...#|....#|..##.|.#...|#....|#####',
  3: '####.|....#|....#|.###.|....#|....#|####.', 4: '...##|..#.#|.#..#|#####|....#|....#|....#', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '.###.|#....|####.|#...#|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|..#..|..#..|..#..', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|...#.|.##..', '!': '##|##|##|##|..|##|##', '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  ',': '..|..|..|..|..|.#|#.', '.': '.|.|.|.|.|.|#', '-': '....|....|....|####|....|....|....', ' ': '..|..|..|..|..|..|..',
  m: '.....|.....|##.#.|#.#.#|#.#.#|#.#.#|#.#.#', i: '#|.|#|#|#|#|#', l: '#|#|#|#|#|#|#', b: '#...|#...|###.|#..#|#..#|#..#|###.',
  t: '.#.|.#.|###|.#.|.#.|.#.|..#', r: '...|...|#.#|##.|#..|#..|#..', q: '....|....|.###|#..#|.###|...#|...#', a: '....|....|.##.|...#|.###|#..#|.###',
  u: '....|....|#..#|#..#|#..#|#..#|.###', e: '....|....|.##.|#..#|####|#...|.###', k: '#...|#...|#..#|#.#.|##..|#.#.|#..#', s: '...|...|.##|#..|.#.|..#|##.',
};
const isNumber = (text: string) => /\d/.test(text) && [...text].every((c) => c in GLYPHS);

/** Fonte e tamanho que mantêm o texto nítido perto do tamanho pedido. */
export function letters(text: string, size: number): { fontFamily: string; fontSize: number } {
  return isNumber(text) ? { fontFamily: DIGITS, fontSize: DIGIT_SIZE * Math.max(2, Math.round(size / DIGIT_SIZE)) } : { fontFamily: NAMES, fontSize: Math.max(NAME_SIZE * 0.875, size) };
}

type Chars = ConstructorParameters<typeof BitmapFont>[0] extends { data: { chars: infer C } } ? C : never;

/** Põe o contorno escuro em volta da tinta e instala a fonte. */
function install(name: string, canvas: HTMLCanvasElement, chars: Chars, size: number, outline: number, smooth: boolean) {
  const { width: w, height: h } = canvas, ctx = canvas.getContext('2d')!, image = ctx.getImageData(0, 0, w, h), { data } = image;
  const ink = Uint8Array.from({ length: w * h }, (_, i) => data[i * 4 + 3]), solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x] > 110;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let near = false;
    // Um pixel a mais embaixo dá peso à letra.
    for (let dy = -outline - 1; dy <= outline && !near; dy++) for (let dx = -outline; dx <= outline; dx++) if (Math.abs(dx) + Math.abs(dy) <= outline + 1 && solid(x + dx, y + dy)) { near = true; break; }
    data.set(ink[i] > 110 ? [255, 255, 255, 255] : near ? [10, 7, 12, 240] : [0, 0, 0, 0], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  const texture = pixelTexture(canvas);
  if (smooth) texture.source.scaleMode = 'linear';
  Cache.set(`${name}-bitmap`, new BitmapFont({ data: { chars, pages: [{ id: 0, file: '' }], lineHeight: size, fontSize: size, fontFamily: name, baseLineOffset: 0 }, textures: [texture as Texture] }));
}

const sheet = (w: number, h: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  return { canvas, ctx };
};

export async function installLetters(): Promise<void> {
  // ---------- Números ----------
  const digits: Chars = {}, keys = Object.keys(GLYPHS), D = 12;
  const a = sheet(D * keys.length, D);
  keys.forEach((letter, i) => {
    const rows = GLYPHS[letter].split('|');
    rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') a.ctx.fillRect(i * D + 2 + x, 2 + y, 1, 1); }));
    digits[letter] = { id: letter.codePointAt(0)!, page: 0, x: i * D, y: 0, width: D, height: D, xOffset: -2, yOffset: -1, xAdvance: rows[0].length + 1, letter, kerning: {} };
  });
  install(DIGITS, a.canvas, digits, DIGIT_SIZE, 1, false);

  // ---------- Nomes ----------
  // Se a fonte da interface demorar, a do sistema serve.
  await Promise.race([document.fonts.load(`700 ${NAME_SIZE}px "Alegreya Sans"`).catch(() => []), new Promise((done) => setTimeout(done, 1500))]);
  const list = [...'’–—…·'];
  for (let c = 32; c < 127; c++) list.push(String.fromCharCode(c));
  for (let c = 192; c < 256; c++) list.push(String.fromCharCode(c));
  const CELL = 40, COLUMNS = 16, LEFT = 6, BASE = 28, names: Chars = {};
  const b = sheet(CELL * COLUMNS, CELL * Math.ceil(list.length / COLUMNS));
  b.ctx.font = `700 ${NAME_SIZE}px "Alegreya Sans", "Trebuchet MS", Verdana, sans-serif`;
  list.forEach((letter, i) => {
    const x = (i % COLUMNS) * CELL, y = Math.floor(i / COLUMNS) * CELL;
    b.ctx.fillText(letter, x + LEFT, y + BASE);
    names[letter] = { id: letter.codePointAt(0)!, page: 0, x, y, width: CELL, height: CELL, xOffset: -LEFT, yOffset: -8, xAdvance: Math.round(b.ctx.measureText(letter).width) + (letter === ' ' ? 0 : 1), letter, kerning: {} };
  });
  install(NAMES, b.canvas, names, NAME_SIZE, 2, true);
}
