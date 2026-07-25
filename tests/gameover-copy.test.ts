import { describe, expect, it } from 'vitest';
import { gameOverHeadline } from '../src/ui/gameOverCopy';

describe('game-over copy', () => {
  it('labels runway crashes separately from midair collisions', () => {
    expect(gameOverHeadline('runway-collision')).toBe('RUNWAY COLLISION');
    expect(gameOverHeadline('midair-collision')).toBe('MIDAIR COLLISION');
  });

  it('keeps the fuel failure label', () => {
    expect(gameOverHeadline('fuel-exhaustion')).toBe('FUEL EXHAUSTED');
  });

  it('labels a plane steered beyond the map', () => {
    expect(gameOverHeadline('aircraft-lost')).toBe('AIRCRAFT LOST');
  });
});
