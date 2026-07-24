import type { Simulation } from '../src/sim/Simulation';
import type { AirportDef } from '../src/sim/types';

export function testAirport(over: Partial<AirportDef> = {}): AirportDef {
  return {
    id: 'test',
    name: 'Testfield',
    tagline: 'fixtures only',
    accent: 0xffffff,
    unlockScore: 10,
    center: { x: 800, y: 500 },
    ringRadius: 300,
    runways: [{ id: 'r1', x: 800, y: 500, angleDeg: 0, length: 300 }],
    gates: [{ id: 'g1', x: 800, y: 640 }],
    holds: [{ id: 'h1', x: 400, y: 200, radius: 60, capacity: 1 }],
    spawn: {
      initialInterval: 9999,
      minInterval: 9999,
      rampDuration: 100,
      mediumMix: [0, 0],
      heavyMix: [0, 0],
    },
    events: [],
    ...over,
  };
}

const DT = 1 / 60;

export function run(sim: Simulation, seconds: number): void {
  const steps = Math.ceil(seconds / DT);
  for (let i = 0; i < steps; i++) sim.update(DT);
}

export function runUntil(sim: Simulation, pred: () => boolean, maxSeconds = 90): boolean {
  const steps = Math.ceil(maxSeconds / DT);
  for (let i = 0; i < steps; i++) {
    sim.update(DT);
    if (pred()) return true;
  }
  return pred();
}
