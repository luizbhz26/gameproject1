// A partitura: temas escritos à mão, arranjados compasso a compasso. Puro, sem tocar nada.
import type { Scenery } from '../data';
import { seeded } from '../art/pix';
import type { Struck } from './samples';

export type Voice = 'strings' | 'cello' | 'choir' | 'organ' | 'brass' | 'hum' | 'drone' | Struck;
/** `at` e `long` em tempos do compasso; `note` em número MIDI; `force` de 0 a 1. */
export interface Note { at: number; long: number; note: number; voice: Voice; force: number; pan?: number }

export type ThemeId = Scenery | 'fire' | 'bossKing' | 'bossWitch' | 'bossSeraph' | 'bossDemon' | 'bossFrost' | 'bossBeast' | 'bossScribe' | 'bossFirst';

interface Theme {
  root: number; scale: number[]; bpm: number; beats: number;
  /** Graus dos acordes, um por compasso. `+` levanta a sétima: a tensão que pede volta. */
  chords: [string, string];
  /** grau:duração, compassos separados por barra. `+` acompanha o acorde. */
  melody: [string, string];
  pad: Voice; lead: [Voice, Voice];
  /** Quanto da nave se ouve. */
  hall: number;
}

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10], EMBER = [0, 1, 4, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
const DUEL: Pick<Theme, 'chords' | 'melody' | 'beats'> = {
  beats: 4,
  chords: ['0 0 5 4+ 0 0 3 4+', '5 6 0 0 5 3 4+ 4+'],
  melody: ['0:3 2:1|4:4|5:3 4:1|4:2 6:2|7:3 4:1|4:4|5:2 7:2|8:2 6:2', '7:2 9:2|8:4|7:2 4:2|2:4|9:3 7:1|10:4|8:2 6:2|4:4'],
};

export const THEMES: Record<ThemeId, Theme> = {
  ramparts: {
    root: 38, scale: AEOLIAN, bpm: 58, beats: 4, chords: ['0 5 3 4+ 0 2 5 4+', '5 2 3 0 5 6 4+ 0'],
    melody: ['4:3 3:1|2:2 0:2|3:3 2:1|1:4|4:3 5:1|6:2 4:2|5:2 4:1 3:1|1:4', '7:3 6:1|4:4|5:2 3:2|4:4|7:2 9:2|8:3 6:1|8:2 6:2|7:4'],
    pad: 'strings', lead: ['cello', 'choir'], hall: 0.45,
  },
  swamp: {
    root: 41, scale: PHRYGIAN, bpm: 69, beats: 3, chords: ['0 1 0 6 0 3 1 0', '3 0 1 0 5 3 1 0'],
    melody: ['4:2 5:1|5:1 3:2|4:2 2:1|1:3|4:2 5:1|7:2 5:1|5:1 3:1 1:1|0:3', '7:2 8:1|7:1 4:2|5:2 3:1|4:3|7:2 9:1|10:2 7:1|8:1 5:1 3:1|2:3'],
    pad: 'strings', lead: ['box', 'hum'], hall: 0.4,
  },
  cathedral: {
    root: 36, scale: AEOLIAN, bpm: 54, beats: 4, chords: ['0 3 4+ 0 5 3 4+ 4+', '5 6 0 2 3 0 4+ 0'],
    melody: ['7:2 8:1 9:1|10:3 8:1|8:2 6:2|7:4|9:3 7:1|8:1 7:1 5:2|4:4|8:2 6:2', '9:4|8:3 6:1|7:2 4:2|6:4|5:2 7:2|9:4|8:3 6:1|7:4'],
    pad: 'organ', lead: ['choir', 'cello'], hall: 0.75,
  },
  abyss: {
    root: 40, scale: EMBER, bpm: 60, beats: 4, chords: ['0 0 1 0 3 1 6 0', '3 6 1 0 3 1 6 0'],
    melody: ['0:3 1:1|0:4|3:2 1:2|0:4|3:2 5:2|5:1 3:1 1:2|-1:3 1:1|0:4', '7:3 5:1|6:2 3:2|5:3 3:1|4:4|7:2 8:1 7:1|5:4|6:2 3:1 1:1|0:4'],
    pad: 'choir', lead: ['brass', 'cello'], hall: 0.55,
  },
  frost: {
    root: 43, scale: DORIAN, bpm: 52, beats: 4, chords: ['0 3 0 4 5 3 0 4', '5 2 3 0 5 6 4 0'],
    melody: ['4:3 5:1|7:2 5:2|4:3 2:1|1:4|7:3 6:1|5:2 3:2|2:3 1:1|4:4', '9:3 8:1|6:4|7:2 5:2|4:4|9:2 7:2|8:3 6:1|8:2 6:2|7:4'],
    pad: 'strings', lead: ['box', 'choir'], hall: 0.6,
  },
  grove: {
    root: 40, scale: AEOLIAN, bpm: 63, beats: 3, chords: ['0 5 0 4 3 5 1 4', '3 0 5 2 3 6 4 0'],
    melody: ['2:2 4:1|7:2 5:1|4:3|6:2 4:1|5:1 7:1 5:1|9:2 7:1|5:2 3:1|4:3', '7:2 5:1|4:3|5:2 7:1|6:3|10:2 7:1|8:2 6:1|8:2 6:1|7:3'],
    pad: 'strings', lead: ['hum', 'lute'], hall: 0.5,
  },
  crypt: {
    root: 37, scale: PHRYGIAN, bpm: 50, beats: 4, chords: ['0 1 0 6 3 1 0 0', '3 6 1 0 5 3 1 0'],
    melody: ['0:3 1:1|3:4|2:2 4:2|1:3 0:1|5:2 3:2|5:4|4:3 2:1|0:4', '7:3 5:1|6:4|5:3 3:1|4:4|9:2 7:2|7:2 5:2|8:3 5:1|7:4'],
    pad: 'choir', lead: ['cello', 'organ'], hall: 0.7,
  },
  altar: {
    root: 36, scale: AEOLIAN, bpm: 56, beats: 4, chords: ['0 5 2 6 3 0 4+ 0', '5 6 0 4+ 5 3 4+ 0'],
    melody: ['4:2 7:2|9:3 7:1|6:4|8:3 6:1|7:2 5:2|9:3 7:1|8:2 6:2|7:4', '12:3 11:1|10:4|11:3 9:1|8:4|9:2 7:2|10:3 7:1|8:2 6:2|7:4'],
    pad: 'organ', lead: ['choir', 'brass'], hall: 0.7,
  },
  fire: {
    root: 38, scale: AEOLIAN, bpm: 66, beats: 3, chords: ['0 5 2 6 3 0 5 4', '3 0 5 2 3 6 4+ 0'],
    melody: ['4:3|2:3|4:2 6:1|8:3|7:2 5:1|4:3|2:2 0:1|1:3', '7:3|4:3|5:2 7:1|6:3|5:2 3:1|3:2 1:1|1:3|0:3'],
    pad: 'strings', lead: ['lute', 'hum'], hall: 0.35,
  },
  bossKing: { ...DUEL, root: 38, scale: AEOLIAN, bpm: 100, pad: 'strings', lead: ['brass', 'choir'], hall: 0.4 },
  bossWitch: { ...DUEL, root: 41, scale: PHRYGIAN, bpm: 106, pad: 'choir', lead: ['cello', 'hum'], hall: 0.4 },
  bossSeraph: { ...DUEL, root: 36, scale: AEOLIAN, bpm: 104, pad: 'organ', lead: ['choir', 'brass'], hall: 0.6 },
  bossDemon: { ...DUEL, root: 40, scale: EMBER, bpm: 114, pad: 'choir', lead: ['brass', 'choir'], hall: 0.45 },
  bossFrost: { ...DUEL, root: 43, scale: DORIAN, bpm: 96, pad: 'strings', lead: ['choir', 'brass'], hall: 0.55 },
  bossBeast: { ...DUEL, root: 40, scale: PHRYGIAN, bpm: 122, pad: 'strings', lead: ['hum', 'cello'], hall: 0.4 },
  bossScribe: { ...DUEL, root: 37, scale: PHRYGIAN, bpm: 102, pad: 'organ', lead: ['cello', 'choir'], hall: 0.6 },
  bossFirst: { ...DUEL, root: 38, scale: AEOLIAN, bpm: 110, pad: 'organ', lead: ['choir', 'brass'], hall: 0.65 },
};

export const isBoss = (id: ThemeId) => id.startsWith('boss');
/** Um arranjo completo antes de o ciclo recomeçar com outras variações. */
export const SECTIONS = 5;
const PHRASE = 8;

const pitch = (theme: Theme, degree: number, raised: boolean) => {
  const n = theme.scale.length, step = ((degree % n) + n) % n;
  return theme.root + Math.floor(degree / n) * 12 + theme.scale[step] + (raised && step === 6 && theme.scale[6] === 10 ? 1 : 0);
};

export function readMelody(line: string): { degree: number; at: number; long: number }[] {
  let at = 0;
  return line.split(' ').map((part) => {
    const [degree, long] = part.split(':').map(Number), note = { degree, at, long };
    at += long;
    return note;
  });
}

/** Um compasso do tema. `rage` é a segunda fase do chefe; `shift` transpõe o tema, em semitons. */
export function composeBar(id: ThemeId, bar: number, rage = false, shift = 0): Note[] {
  const theme = THEMES[id], { beats } = theme, boss = isBoss(id);
  const section = Math.floor(bar / PHRASE) % SECTIONS, round = Math.floor(bar / PHRASE / SECTIONS), i = bar % PHRASE;
  const part = section === 2 || section === 4 ? 1 : 0;
  const chord = theme.chords[part].split(' ')[i], raised = chord.endsWith('+'), degree = parseInt(chord, 10);
  const tone = (d: number) => pitch(theme, d, raised) + shift, rng = seeded(bar * 131 + id.length * 17 + round);
  const notes: Note[] = [];
  const add = (voice: Voice, note: number, at: number, long: number, force: number, pan = 0) => notes.push({ voice, note, at, long, force, pan });
  const triad = [degree, degree + 2, degree + 4];
  /** Leva o acorde para a região do meio, com o mínimo de salto entre um e outro. */
  const middle = triad.map((d) => { let n = tone(d); while (n < 53) n += 12; while (n > 64) n -= 12; return n; }).sort((a, b) => a - b);
  const melody = readMelody(theme.melody[part].split('|')[i]);
  const lead = (voice: Voice, force: number, lift: number, pan = 0.12) => { for (const m of melody) add(voice, tone(m.degree) + lift, m.at, m.long, force, pan); };

  if (boss) {
    // Duelo: a corda baixa não para, o tambor marca, o tema entra por cima.
    const low = tone(degree) - (tone(degree) >= 43 ? 12 : 0), run = [0, 0, 7, 0, 12, 0, 7, 3];
    for (let k = 0; k < 8; k++) add('strings', low + (run[k] === 3 ? tone(degree + 2) - tone(degree) : run[k] === 7 ? tone(degree + 4) - tone(degree) : run[k]) + 12, k / 2, 0.34, k % 4 === 0 ? 0.75 : 0.5, -0.25);
    add('drone', low, 0, beats, 0.6);
    for (const [k, n] of middle.entries()) add(theme.pad, n, 0, beats * 0.96, 0.5, (k - 1) * 0.35);
    for (const [at, f] of [[0, 1], [1.5, 0.55], [2, 0.8], [3.5, 0.5]]) add('drum', 36, at, 1, f);
    if (section > 0 || rage) for (const at of [1, 3]) add('taiko', 45, at, 1, 0.6, 0.3);
    if (section !== 0 || i >= 4) lead(theme.lead[section % 2], 0.75, 12);
    if (rage) {
      for (let k = 0; k < 8; k++) add('taiko', 45, k / 2 + 0.25, 0.5, 0.32 + rng() * 0.18, k % 2 ? 0.4 : -0.4);
      for (const n of middle) add('choir', n + 12, 0, beats * 0.9, 0.5);
      if (i % 2 === 0) add('bell', tone(degree) + 12, 0, 4, 0.55);
      lead('choir', 0.6, 24, -0.2);
    }
    if (i === PHRASE - 1) for (let k = 0; k < 4; k++) add('taiko', 45 + k, 3 + k / 4, 0.25, 0.5 + k * 0.12);
    return notes;
  }

  // Zonas: seções que respiram. 0 vazio, 1 tema, 2 resposta, 3 quase nada, 4 tudo junto.
  const bare = section === 0 || section === 3, full = section === 4;
  add('drone', tone(degree) - (tone(degree) >= 45 ? 12 : 0), 0, beats * 1.05, bare ? 0.75 : 0.6);
  if (!bare || i % 2 === 0) for (const [k, n] of middle.entries()) add(theme.pad, n, k * 0.06, beats * (bare ? 1.15 : 1), bare ? 0.32 : 0.45, (k - 1) * 0.4);
  if (section === 1) lead(theme.lead[0], 0.7, 12);
  if (section === 2) lead(theme.lead[1], 0.65, id === 'cathedral' ? 0 : 12);
  if (full) { lead(theme.lead[0], 0.7, 12); if (i % 2) add(theme.lead[1], tone(degree + 4) + 12, 0, beats, 0.35, -0.3); }

  if (id === 'ramparts') {
    if (i % 4 === 0) add('drum', 36, 0, 2, bare ? 0.4 : 0.65);
    if (!bare && i % 2 === 1) { add('drum', 36, 2.5, 1, 0.3); add('drum', 36, 3, 1, 0.42); }
    if (i === 0 && bare) add('bell', tone(0), 0, 6, 0.4, 0.4);
  } else if (id === 'swamp') {
    if (!bare || i % 2) for (let k = 0; k < 3; k++) if (rng() < 0.8) add('lute', tone(degree + [0, 2, 4][k]) + 12, k, 1, 0.34 + rng() * 0.12, -0.35);
    if (bare && i % 4 === 2) add('box', tone(degree + 7) + 24, 1, 2, 0.35, 0.5);
    if (section !== 0 && i % 2 === 0) add('rim', 60, 2, 1, 0.25, 0.4);
  } else if (id === 'cathedral') {
    if (i % 4 === 0) add('bell', tone(0) + (full ? 12 : 0), 0, 6, bare ? 0.5 : 0.36, i ? 0.45 : -0.45);
    if (bare && i % 4 === 2) add('choir', middle[2] + 12, 0, beats * 1.8, 0.3, 0.3);
  } else if (id === 'abyss') {
    for (const [at, f] of i % 2 ? [[0, 0.5], [2.5, 0.3], [3, 0.45]] : [[0, 0.65]]) if (!bare || at === 0) add('taiko', 40, at, 1, f, 0.15);
    if (i % 4 === 3) add('chain', 60, 1 + Math.floor(rng() * 2), 1, 0.3, rng() < 0.5 ? -0.6 : 0.6);
    if (bare && i % 4 === 1) add('brass', tone(0), 0, beats * 1.2, 0.35, -0.2);
  } else if (id === 'frost') {
    // Flocos: notas soltas muito agudas, cada vez num lugar
    for (let k = 0; k < 4; k++) if (rng() < (bare ? 0.35 : 0.6)) add('box', tone(degree + [7, 9, 11, 14][k]) + 12, k + (rng() < 0.3 ? 0.5 : 0), 1, 0.16 + rng() * 0.12, rng() * 1.4 - 0.7);
    if (full && i % 4 === 0) add('drum', 36, 0, 2, 0.45);
  } else if (id === 'grove') {
    for (const at of i % 2 ? [0, 2] : [0, 1.5]) if (!bare || at === 0) add('rim', 60, at, 1, 0.2 + rng() * 0.12, at ? 0.45 : -0.45);
    if (!bare) for (let k = 0; k < 3; k++) if (rng() < 0.55) add('lute', tone(degree + [0, 4, 2][k]) + 12, k + 0.5, 1, 0.26 + rng() * 0.1, 0.35);
    if (bare && i % 4 === 3) add('hum', middle[1] + 12, 1, 2, 0.3, -0.5);
  } else if (id === 'crypt') {
    if (i % 4 === 0) add('bell', tone(0), 0, 6, 0.34, 0.3);
    if (i % 2 === 1) add('chain', 60, 2 + Math.floor(rng() * 2), 1, 0.16, rng() < 0.5 ? -0.6 : 0.6);
    if (full) for (const at of [0, 2]) add('drum', 36, at, 1, 0.4);
  } else if (id === 'altar') {
    if (i % 2 === 0) add('bell', tone(degree) + 12, 0, 6, bare ? 0.42 : 0.3, i % 4 ? 0.4 : -0.4);
    if (!bare) for (const [at, f] of [[0, 0.55], [3, 0.3]]) add('taiko', 40, at, 1, f);
    if (section === 2 || full) add('choir', middle[2] + 12, 0, beats, 0.3, 0.35);
  } else {
    const roll = [0, 4, 7, 9, 7, 4];
    for (let k = 0; k < 6; k++) if (!bare || k % 2 === 0) add('lute', tone(degree + roll[k] % 7) + (roll[k] >= 7 ? 24 : 12), k / 2, 1, 0.3 + rng() * 0.1, -0.2);
  }
  return notes;
}
