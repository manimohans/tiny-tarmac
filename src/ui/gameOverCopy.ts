import type { GameOverReason } from '../sim/types';

const HEADLINES: Record<GameOverReason, string> = {
  'midair-collision': 'MIDAIR COLLISION',
  'runway-collision': 'RUNWAY COLLISION',
  'fuel-exhaustion': 'FUEL EXHAUSTED',
  'aircraft-lost': 'AIRCRAFT LOST',
};

export function gameOverHeadline(reason: GameOverReason): string {
  return HEADLINES[reason];
}
