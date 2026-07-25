import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/config/airports';
import { getAirfieldLayout, runwayIntersectsApron } from '../src/render/airportLayout';
import { localIdentityZones } from '../src/render/localIdentity';

describe('airport visual contracts', () => {
  it('keeps the ten home-screen destinations in their intended order', () => {
    expect(AIRPORTS.map((airport) => airport.id)).toEqual([
      'queenstown',
      'santorini',
      'marrakesh',
      'manchester',
      'chennai',
      'rio',
      'sydney',
      'tokyo',
      'dubai',
      'losangeles',
    ]);
  });

  it('keeps each gameplay runway signature aligned with its home card', () => {
    expect(Object.fromEntries(AIRPORTS.map((airport) => [airport.id, airport.runways.length]))).toEqual({
      queenstown: 1,
      santorini: 1,
      marrakesh: 1,
      manchester: 2,
      chennai: 2,
      rio: 2,
      sydney: 3,
      tokyo: 4,
      dubai: 2,
      losangeles: 4,
    });
  });

  it('gives every gameplay map a landmark and protected local-identity scenery zones', () => {
    for (const airport of AIRPORTS) {
      expect(airport.landmark, `${airport.id} landmark`).toBeDefined();
      expect(localIdentityZones(airport.id).length, `${airport.id} identity zones`).toBeGreaterThan(0);
    }
  });

  it('keeps every runway clear of the terminal apron', () => {
    for (const airport of AIRPORTS) {
      const { apron } = getAirfieldLayout(airport);
      const overlaps = airport.runways
        .filter((runway) => runwayIntersectsApron(runway, apron))
        .map((runway) => runway.id);
      expect(overlaps, `${airport.id} runway/apron overlap`).toEqual([]);
    }
  });
});
