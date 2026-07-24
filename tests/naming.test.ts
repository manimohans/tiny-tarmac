import { describe, expect, it } from 'vitest';
import { Runway } from '../src/sim/Runway';

describe('runway naming', () => {
  it('derives the number from the heading with an L/R suffix', () => {
    const rw = new Runway({ id: 'r', x: 0, y: 0, angleDeg: 10, length: 100, suffix: 'L' });
    expect(rw.name()).toBe('10L');
    rw.flipped = true;
    expect(rw.name()).toBe('28R'); // reciprocal heading, sides swap
  });

  it('keeps a C suffix through a wind flip', () => {
    const rw = new Runway({ id: 'r', x: 0, y: 0, angleDeg: 90, length: 100, suffix: 'C' });
    expect(rw.name()).toBe('18C');
    rw.flipped = true;
    expect(rw.name()).toBe('36C');
  });

  it('honors explicit name overrides like LAX 24R/06L', () => {
    const rw = new Runway({
      id: 'r',
      x: 0,
      y: 0,
      angleDeg: 155,
      length: 100,
      nameOverride: ['24R', '06L'],
    });
    expect(rw.name()).toBe('24R');
    rw.flipped = true;
    expect(rw.name()).toBe('06L');
  });
});
