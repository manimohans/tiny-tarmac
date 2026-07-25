import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/Simulation';
import { run, runUntil, testAirport } from './helpers';

describe('clearance rules', () => {
  it('allows queueing a second plane onto the same runway', () => {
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
    expect(sim.commandLand(b.id, 'r1')).toBe(true);
    expect(a.state).toBe('ON_APPROACH');
    expect(b.state).toBe('ON_APPROACH');
  });

  it('allows clearances across crossing runways — timing is the player’s risk', () => {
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
    expect(sim.commandLand(b.id, 'r2')).toBe(true);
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

  it('caps holding stacks at capacity', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    const b = sim.spawnPlane('small', 'TSB', { x: 100, y: 300 }, { fuel: 300 });
    expect(sim.commandHold(a.id, 'h1')).toBe(true);
    expect(sim.commandHold(b.id, 'h1')).toBe(false);
  });

  it('frees the gate when an approaching plane is sent to hold', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const a = sim.spawnPlane('small', 'TSA', { x: 100, y: 500 }, { fuel: 300 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    expect(sim.gate('g1').free).toBe(false);
    expect(sim.commandHold(a.id, 'h1')).toBe(true);
    expect(sim.gate('g1').free).toBe(true);
    expect(a.state).toBe('HOLDING');
  });
});

describe('holding stack safety', () => {
  it('does not crash a plane leaving a full stack into its former stack-mates', () => {
    const sim = new Simulation(
      testAirport({ holds: [{ id: 'h1', x: 400, y: 250, radius: 60, capacity: 3 }] }),
      { autoSpawn: false },
    );
    const planes = ['A', 'B', 'C'].map((c, i) =>
      sim.spawnPlane('small', `TS${c}`, { x: 380 + i * 18, y: 240 + i * 14 }, { fuel: 300 }),
    );
    for (const p of planes) expect(sim.commandHold(p.id, 'h1')).toBe(true);
    run(sim, 8); // let the stack settle
    expect(sim.commandLand(planes[1].id, 'r1')).toBe(true);
    run(sim, 6); // it climbs out through the stack
    expect(sim.over).toBeNull();
  });

  it('keeps held planes safe from passing traffic (altitude stacking)', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const held = sim.spawnPlane('small', 'TSH', { x: 400, y: 200 }, { fuel: 300 });
    expect(sim.commandHold(held.id, 'h1')).toBe(true);
    // drive another plane straight through the hold's airspace
    sim.spawnPlane('small', 'TSX', { x: 402, y: 198 }, { fuel: 300, heading: 0 });
    run(sim, 3);
    expect(sim.over).toBeNull();
  });
});

describe('runway queueing consequences', () => {
  it('lets two badly spaced landings collide on the runway', () => {
    const sim = new Simulation(
      testAirport({
        ringRadius: 5,
        gates: [
          { id: 'g1', x: 760, y: 640 },
          { id: 'g2', x: 840, y: 640 },
        ],
      }),
      { autoSpawn: false },
    );
    const a = sim.spawnPlane('heavy', 'TSA', { x: 400, y: 500 }, { fuel: 300, heading: 0 });
    expect(sim.commandLand(a.id, 'r1')).toBe(true);
    run(sim, 1.2);
    const b = sim.spawnPlane('heavy', 'TSB', { x: 400, y: 500 }, { fuel: 300, heading: 0 });
    expect(sim.commandLand(b.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => sim.over !== null, 40)).toBe(true);
    expect(sim.over!.cause).toBe('crash');
    expect(sim.over!.reason).toBe('runway-collision');
    expect(sim.over!.text).toBe('TSA and TSB collided on runway 09');
  });

  it('labels a takeoff and landing collision as a runway collision', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const departing = sim.spawnPlane('small', 'DEP', { x: 800, y: 640 }, { fuel: 300 });
    departing.state = 'READY';
    expect(sim.commandTakeoff(departing.id, 'r1')).toBe(true);
    expect(runUntil(sim, () => departing.state === 'TAKEOFF', 20)).toBe(true);

    const arriving = sim.spawnPlane('small', 'ARR', { ...departing.pos }, { fuel: 300 });
    arriving.state = 'LANDING';
    arriving.runwayId = 'r1';
    arriving.heading = sim.runway('r1').angle();

    sim.update(1 / 60);

    expect(sim.over).not.toBeNull();
    expect(sim.over!.cause).toBe('crash');
    expect(sim.over!.reason).toBe('runway-collision');
    expect(sim.over!.text).toBe('DEP and ARR collided on runway 09');
    const event = sim.drainEvents().find((e) => e.kind === 'gameover');
    expect(event).toMatchObject({
      kind: 'gameover',
      cause: 'crash',
      reason: 'runway-collision',
    });
  });

  it('keeps a collision at the departure end labeled as runway after TAKEOFF becomes OUTBOUND', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const runway = sim.runway('r1');
    const end = runway.rolloutEnd();
    const departing = sim.spawnPlane('small', 'DEP2', { ...end }, {
      fuel: 300,
      heading: runway.angle(),
    });
    departing.state = 'OUTBOUND';
    departing.runwayId = 'r1';

    const arriving = sim.spawnPlane('small', 'ARR2', { ...end }, {
      fuel: 300,
      heading: runway.angle() + Math.PI,
    });
    arriving.state = 'ON_APPROACH';
    arriving.runwayId = 'r1';

    sim.update(1 / 60);

    expect(sim.over).not.toBeNull();
    expect(sim.over!.reason).toBe('runway-collision');
    expect(sim.over!.text).toBe('DEP2 and ARR2 collided on runway 09');
  });

  it('still labels the same airborne states as midair when they collide away from a runway', () => {
    const sim = new Simulation(testAirport(), { autoSpawn: false });
    const departing = sim.spawnPlane('small', 'DEP3', { x: 1200, y: 200 }, {
      fuel: 300,
      heading: 0,
    });
    departing.state = 'OUTBOUND';
    departing.runwayId = 'r1';

    const arriving = sim.spawnPlane('small', 'ARR3', { x: 1200, y: 200 }, {
      fuel: 300,
      heading: Math.PI,
    });
    arriving.state = 'ON_APPROACH';
    arriving.runwayId = 'r1';

    sim.update(1 / 60);

    expect(sim.over).not.toBeNull();
    expect(sim.over!.reason).toBe('midair-collision');
  });
});
