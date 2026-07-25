import { describe, expect, it } from 'vitest';
import { MEDAL_METALS } from '../src/meta';

function brightness(color: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return (r + g + b) / 3;
}

describe('medal metals', () => {
  it('keeps the silver face visibly bright rather than charcoal', () => {
    expect(brightness(MEDAL_METALS.silver.face)).toBeGreaterThan(195);
    expect(brightness(MEDAL_METALS.silver.highlight)).toBeGreaterThan(245);
    expect(brightness(MEDAL_METALS.silver.face)).toBeGreaterThan(
      brightness(MEDAL_METALS.silver.rim) + 55,
    );
  });

  it('gives every medal a brighter highlight than its face and rim', () => {
    for (const metal of Object.values(MEDAL_METALS)) {
      expect(brightness(metal.highlight)).toBeGreaterThan(brightness(metal.face));
      expect(brightness(metal.face)).toBeGreaterThan(brightness(metal.rim));
    }
  });
});
