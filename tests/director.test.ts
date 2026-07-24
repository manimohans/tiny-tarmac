import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/Simulation';
import { Spawner } from '../src/sim/Spawner';
import { runUntil, testAirport } from './helpers';

describe('adaptive difficulty director', () => {
  it('spawns at the base rate when the player is cruising', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const sp = new Spawner(sim.airport.spawn);
    expect(sp.pressureMultiplier(sim)).toBeCloseTo(0.85, 2);
  });

  it('backs off when the player is drowning', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    for (let i = 0; i < 5; i++) {
      const p = sim.spawnPlane('small', `TS${i}`, { x: 100 + i * 40, y: 200 }, { fuel: 300 });
      p.state = 'ORBITING';
    }
    sim.gates[0].reservedBy = 'someone';
    const sp = new Spawner(sim.airport.spawn);
    expect(sp.pressureMultiplier(sim)).toBeGreaterThan(1.5);
  });
});

describe('special flights', () => {
  it('scores a VIP landing and departure as triple', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const p = sim.spawnPlane('small', 'VIP1', { x: 100, y: 500 }, { fuel: 300 });
    p.vip = true;
    expect(sim.commandLand(p.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => p.state === 'READY')).toBe(true);
    expect(sim.scoring.score).toBe(3);
    expect(sim.commandTakeoff(p.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => sim.planes.length === 0)).toBe(true);
    expect(sim.scoring.score).toBe(6);
  });

  it('gives an emergency landing a +2 bonus and clears the flag at the gate', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const p = sim.spawnPlane('small', 'MD1', { x: 100, y: 500 }, { fuel: 300 });
    p.emergency = true;
    expect(sim.commandLand(p.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => p.state === 'READY')).toBe(true);
    expect(sim.scoring.score).toBe(3);
    expect(p.emergency).toBe(false);
  });
});
