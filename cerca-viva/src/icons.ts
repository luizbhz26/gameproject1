// Ícones de 10×10 desenhados à mão: um caractere por pixel.
import type { Res } from './data';
const PAL: Record<string, string> = { k: '#0b1612', r: '#d8402c', R: '#ff8a6a', y: '#f2c230', Y: '#ffe9a0', w: '#f3f1e2', g: '#7d8f92', G: '#c3cfd0', b: '#8a5a34', B: '#c89a5e', o: '#ff9a3a', t: '#3f8f92', T: '#8fd3d6', d: '#4a575a' };
const ART: Record<Res, string> = {
  comida: '..kkkkkk..|.kGGGGGGk.|.kggggggk.|.krrRrrrk.|.krYYYrrk.|.krYyYrrk.|.krrRrrrk.|.kggggggk.|.kGGGGGGk.|..kkkkkk..',
  sucata: '...kkkk...|.kkGggGkk.|kGgkkkkGgk|kgk....kgk|kgk.kk.kgk|kGk.kBkkGk|kggkkbBkgk|.kdggkbBk.|..kkkdkbBk|.....kkkkk',
  municao: '..k..k..k.|.kYkkYkkYk|.kykkykkyk|.kykkykkyk|.kBkkBkkBk|.kykkykkyk|.kykkykkyk|.kykkykkyk|.kbkkbkkbk|.kkkkkkkkk',
  remedio: '...kkkk...|..k....k..|.kkkkkkkk.|kwwwrrwwwk|kwwwrrwwwk|kwrrrrrrwk|kwrrrrrrwk|kwwwrrwwwk|kGGGrrGGGk|.kkkkkkkk.',
  pecas: '...kkkk...|.kkkTTkkk.|.kTTttTTk.|kkttkkttkk|kTtk..ktTk|kTtk..kttk|kkttkkttkk|.kttttttk.|.kkkttkkk.|...kkkk...',
  molotov: '.....oo...|....oyo...|....kwk...|....kGk...|...kkkkk..|..kTttttk.|..kToootk.|..ktooobk.|..ktooobk.|...kkkkk..',
};
export const icon = (rows: string): string => {
  const c = document.createElement('canvas'); c.width = c.height = 10; const g = c.getContext('2d')!;
  rows.split('|').forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
};
const made = {} as Record<Res, string>;
export const resIcon = (r: Res) => `<img class="i" alt="" src="${(made[r] ??= icon(ART[r]))}">`;
