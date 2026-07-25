import { describe, expect, it } from 'vitest';
import { CANCEL_AFTER } from '../src/sim/constants';
import { Simulation } from '../src/sim/Simulation';
import { run, runUntil, testAirport } from './helpers';

describe('failure and penalty conditions', () => {
  it('ends the game when a plane runs out of fuel', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    sim.spawnPlane('small', 'TS1', { x: 500, y: 500 }, { fuel: 3 });
    run(sim, 5);
    expect(sim.over).not.toBeNull();
    expect(sim.over!.cause).toBe('fuel');
    expect(sim.over!.reason).toBe('fuel-exhaustion');
  });

  it('ends the game when a directed plane leaves controlled airspace', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'LOST1', { x: 25, y: 500 }, { fuel: 300, heading: Math.PI });
    expect(sim.commandHeading(plane.id, Math.PI)).toBe(true);
    run(sim, 1);
    expect(sim.over).not.toBeNull();
    expect(sim.over!.cause).toBe('lost');
    expect(sim.over!.reason).toBe('aircraft-lost');
    expect(sim.over!.text).toContain('LOST1');
  });

  it('does not lose a normal arrival while it is entering from beyond the spawn margin', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    sim.spawnPlane('small', 'SAFE1', { x: -40, y: 500 }, { fuel: 300, heading: 0 });
    run(sim, 0.2);
    expect(sim.over).toBeNull();
  });

  it('ends the game on a midair collision', () => {
    // tiny ring so both planes fly straight at the center and meet head-on
    const sim = new Simulation(testAirport({ ringRadius: 5 }), { autoSpawn: false });
    sim.spawnPlane('small', 'TSA', { x: 650, y: 500 }, { fuel: 300, heading: 0 });
    sim.spawnPlane('small', 'TSB', { x: 950, y: 500 }, { fuel: 300, heading: Math.PI });
    run(sim, 5);
    expect(sim.over).not.toBeNull();
    expect(sim.over!.cause).toBe('crash');
    expect(sim.over!.reason).toBe('midair-collision');
  });

  it('does not crash planes stacked in the same holding pattern', () => {
    const sim = new Simulation(
      testAirport({ holds: [{ id: 'h1', x: 400, y: 200, radius: 60, capacity: 3 }] }),
      { autoSpawn: false },
    );
    const a = sim.spawnPlane('small', 'TSA', { x: 380, y: 180 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 420, y: 220 }, { fuel: 300 });
    expect(sim.commandHold(a.id, 'h1')).toBe(true);
    expect(sim.commandHold(b.id, 'h1')).toBe(true);
    run(sim, 15);
    expect(sim.over).toBeNull();
  });

  it('cancels a departure that waits too long', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'TS1', { x: 100, y: 500 }, { fuel: 300 });
    expect(sim.commandLand(plane.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => plane.state === 'READY')).toBe(true);
    run(sim, CANCEL_AFTER + 3);
    expect(sim.planes.length).toBe(0);
    expect(sim.scoring.cancellations).toBe(1);
    expect(sim.gate('g1').free).toBe(true);
    expect(sim.scoring.score).toBe(1); // the landing still counted, the departure did not
    expect(sim.over).toBeNull();
  });
});
