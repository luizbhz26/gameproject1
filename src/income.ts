// Renda do grupo: quanto rende por segundo, medido no último minuto e meio de luta.
const WINDOW = 90, WARMUP = 12;

export interface Income { push: (gold: number, now: number) => void; perSecond: () => number; reset: () => void }

/** `push` recebe as cinzas em mãos e a hora em segundos. Gastar não conta como perda. */
export function makeIncome(): Income {
  let marks: { at: number; earned: number }[] = [], earned = 0, held: number | undefined, seen = 0;
  const reset = () => { marks = []; earned = 0; held = undefined; };
  return {
    push(gold, now) {
      // Relógio que volta ou minutos de ausência de uma vez só: o que foi medido não vale mais.
      if (held !== undefined && (now < seen || now - seen > 5)) reset();
      if (held !== undefined) earned += Math.max(0, gold - held);
      held = gold; seen = now;
      if (marks.length && now - marks.at(-1)!.at < 1) return;
      marks.push({ at: now, earned });
      while (now - marks[0].at > WINDOW) marks.shift();
    },
    perSecond() {
      const first = marks[0], last = marks.at(-1);
      return last && last.at - first.at >= WARMUP ? (last.earned - first.earned) / (last.at - first.at) : 0;
    },
    reset,
  };
}
