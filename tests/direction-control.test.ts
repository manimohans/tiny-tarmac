import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/Simulation';
import { run, testAirport } from './helpers';

describe('direction controls', () => {
  it('turns a selected airborne plane toward an absolute cardinal heading', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'TURN1', { x: 600, y: 500 }, { fuel: 300, heading: 0 });
    expect(sim.commandHeading(plane.id, -Math.PI / 2)).toBe(true);
    run(sim, 0.5);
    expect(plane.heading).toBeLessThan(0);
    expect(plane.pos.y).toBeLessThan(500);
    expect(plane.manualHeading).toBeCloseTo(-Math.PI / 2);
  });

  it('leaves a hold and returns an approach gate when manually redirected', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const held = sim.spawnPlane('small', 'HOLD1', { x: 400, y: 200 }, { fuel: 300 });
    expect(sim.commandHold(held.id, 'h1')).toBe(true);
    expect(sim.commandHeading(held.id, 0)).toBe(true);
    expect(sim.hold('h1').members).not.toContain(held.id);
    expect(held.state).toBe('INBOUND');

    const approaching = sim.spawnPlane('small', 'APP1', { x: 500, y: 500 }, { fuel: 300 });
    expect(sim.commandLand(approaching.id, 'r1')).toBe(true);
    expect(sim.gate('g1').reservedBy).toBe(approaching.id);
    expect(sim.commandHeading(approaching.id, Math.PI / 2)).toBe(true);
    expect(sim.gate('g1').free).toBe(true);
    expect(approaching.state).toBe('INBOUND');
  });

  it('hands control back to the approach autopilot after a runway clearance', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const plane = sim.spawnPlane('small', 'LAND1', { x: 500, y: 500 }, { fuel: 300 });
    expect(sim.commandHeading(plane.id, Math.PI)).toBe(true);
    expect(sim.commandLand(plane.id, 'r1')).toBe(true);
    expect(plane.manualHeading).toBeNull();
    expect(plane.state).toBe('ON_APPROACH');
  });
});
