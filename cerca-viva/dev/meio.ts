// Gera um save de meio de jogo para olhar as telas: node ... <minutos>
import { newGame, tick, type State } from '../src/engine';
import { play } from './balance';
export function mid(seed: number, minutes: number): State { const s = newGame(seed); for (let i = 1; i <= minutes * 240; i++) { tick(s, 0.25, []); if (i % 60 === 0) play(s); } return s; }
