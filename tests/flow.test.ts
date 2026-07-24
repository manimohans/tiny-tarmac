import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/Simulation';
import { run, runUntil, testAirport } from './helpers';

describe('full flight cycle', () => {
  it('lands, turns around at a gate, and departs', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'TS1', { x: 100, y: 500 }, { fuel: 300 });

    expect(sim.commandLand(plane.id, 'r1')).toBe(true);
    expect(plane.state).toBe('ON_APPROACH');
    expect(sim.runway('r1').reservedBy).toBe(plane.id);
    expect(sim.gate('g1').reservedBy).toBe(plane.id);

    expect(runUntil(sim, () => plane.state === 'READY')).toBe(true);
    expect(sim.scoring.landings).toBe(1);
    expect(sim.scoring.score).toBe(1);
    expect(sim.runway('r1').reservedBy).toBeNull();

    expect(sim.commandTakeoff(plane.id, 'r1')).toBe(true);
    expect(sim.gate('g1').free).toBe(true);
    expect(runUntil(sim, () => sim.planes.length === 0)).toBe(true);
    expect(sim.scoring.departures).toBe(1);
    expect(sim.scoring.score).toBe(2);
    expect(sim.over).toBeNull();
  });

  it('orbits the airport when it arrives uncommanded', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'TS2', { x: 100, y: 500 }, { fuel: 300 });
    run(sim, 12);
    expect(plane.state).toBe('ORBITING');
    expect(sim.over).toBeNull();
  });
});
