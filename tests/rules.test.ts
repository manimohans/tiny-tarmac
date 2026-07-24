import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/Simulation';
import { testAirport } from './helpers';

describe('clearance rules', () => {
  it('rejects clearance to a runway that is already reserved', () => {
    const sim = new Simulation(
      testAirport({
        gates: [
          { id: 'g1', x: 760, y: 640 },
          { id: 'g2', x: 840, y: 640 },
        ],
      }),
      { autoSpawn: false },
    );
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 100, y: 300 }, { fuel: 300 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    expect(sim.commandLand(b.id, 'r1')).toBe(false);
    expect(b.state).toBe('INBOUND');
  });

  it('rejects landing when no gate is free', () => {
    const sim = new Simulation(
      testAirport({
        runways: [
          { id: 'r1', x: 800, y: 400, angleDeg: 0, length: 300 },
          { id: 'r2', x: 800, y: 600, angleDeg: 0, length: 300 },
        ],
      }),
      { autoSpawn: false },
    );
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 400 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 100, y: 600 }, { fuel: 300 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    expect(sim.commandLand(b.id, 'r2')).toBe(false);
  });

  it('blocks a crossing runway while its pair is reserved', () => {
    const sim = new Simulation(
      testAirport({
        runways: [
          { id: 'r1', x: 800, y: 500, angleDeg: 0, length: 300, conflictsWith: ['r2'] },
          { id: 'r2', x: 800, y: 500, angleDeg: -50, length: 300, conflictsWith: ['r1'] },
        ],
        gates: [
          { id: 'g1', x: 760, y: 700 },
          { id: 'g2', x: 840, y: 700 },
        ],
      }),
      { autoSpawn: false },
    );
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 300, y: 900 }, { fuel: 300 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    expect(sim.commandLand(b.id, 'r2')).toBe(false);
  });

  it('caps holding stacks at capacity', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 100, y: 300 }, { fuel: 300 });
    expect(sim.commandHold(a.id, 'h1')).toBe(true);
    expect(sim.commandHold(b.id, 'h1')).toBe(false);
  });

  it('frees the runway and gate when an approaching plane is sent to hold', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    expect(sim.commandHold(a.id, 'h1')).toBe(true);
    expect(sim.runway('r1').reservedBy).toBeNull();
    expect(sim.gate('g1').free).toBe(true);
    expect(a.state).toBe('HOLDING');
  });
});
