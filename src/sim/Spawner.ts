import { SPAWN_MARGIN, WORLD } from './constants';
import { clamp, dirOf, dist, lerp, TAU, type Vec } from './math';
import { pick, range } from './rng';
import type { Simulation } from './Simulation';
import type { PlaneClass, SpawnCfg } from './types';

const AIRLINES = ['AA', 'BW', 'DL', 'UA', 'SK', 'JL', 'QF', 'LH', 'AF', 'EK', 'NZ', 'TP'];

export class Spawner {
  private cfg: SpawnCfg;
  private next = 3.5; // first arrival shows up quickly
  private counter = 0;

  constructor(cfg: SpawnCfg) {
    this.cfg = cfg;
  }

  interval(t: number): number {
    return lerp(
      this.cfg.initialInterval,
      this.cfg.minInterval,
      clamp(t / this.cfg.rampDuration, 0, 1),
    );
  }

  update(sim: Simulation, dt: number): void {
    this.next -= dt;
    if (this.next > 0) return;
    if (this.trySpawn(sim)) {
      this.next =
        this.interval(sim.t) * range(sim.rng, 0.8, 1.2) * this.pressureMultiplier(sim);
    } else {
      this.next = 0.9; // edges crowded; retry shortly
    }
  }

  /**
   * Adaptive difficulty director: watch how loaded the player is and breathe —
   * stretch the spawn gap when they're drowning, tighten it when they're cruising.
   */
  pressureMultiplier(sim: Simulation): number {
    const waiting = sim.planes.filter(
      (p) => p.state === 'ORBITING' || p.state === 'HOLDING',
    ).length;
    const lowFuel = sim.planes.filter((p) => p.lowFuel).length;
    const gatesTaken =
      sim.gates.filter((g) => !g.free).length / Math.max(1, sim.gates.length);
    const stress =
      (waiting / (sim.runways.length + 1)) * 0.55 + lowFuel * 0.5 + gatesTaken * 0.45;
    let mult = clamp(0.85 + stress * 0.55, 0.85, 2.4);
    if (lowFuel >= 2) mult = Math.max(mult, 2.0); // mercy: never pile on during a fuel crisis
    return mult;
  }

  private classFor(sim: Simulation): PlaneClass {
    const t = clamp(sim.t / this.cfg.rampDuration, 0, 1);
    const pHeavy = lerp(this.cfg.heavyMix[0], this.cfg.heavyMix[1], t);
    const pMedium = lerp(this.cfg.mediumMix[0], this.cfg.mediumMix[1], t);
    const r = sim.rng();
    if (r < pHeavy) return 'heavy';
    if (r < pHeavy + pMedium) return 'medium';
    return 'small';
  }

  private trySpawn(sim: Simulation): boolean {
    for (let i = 0; i < 10; i++) {
      const pos = this.borderPoint(sim);
      if (!pos) continue;
      if (sim.planes.some((pl) => pl.isCollidable && dist(pl.pos, pos) < 150)) continue;
      const cls = this.classFor(sim);
      const code =
        pick(sim.rng, AIRLINES) +
        (10 + ((this.counter++ * 7 + Math.floor(sim.rng() * 10)) % 90));
      const heading =
        Math.atan2(sim.airport.center.y - pos.y, sim.airport.center.x - pos.x) +
        range(sim.rng, -0.12, 0.12);
      sim.spawnPlane(cls, code, pos, { heading });
      return true;
    }
    return false;
  }

  private borderPoint(sim: Simulation): Vec | null {
    const a = sim.rng() * TAU;
    const terrain = sim.airport.terrain;
    if (terrain) {
      const bearing = ((a * 180) / Math.PI + 360) % 360;
      const blocked =
        terrain.fromDeg <= terrain.toDeg
          ? bearing >= terrain.fromDeg && bearing <= terrain.toDeg
          : bearing >= terrain.fromDeg || bearing <= terrain.toDeg;
      if (blocked) return null;
    }
    const c = sim.airport.center;
    const d = dirOf(a);
    const tx =
      d.x > 0 ? (WORLD.w + SPAWN_MARGIN - c.x) / d.x : d.x < 0 ? (-SPAWN_MARGIN - c.x) / d.x : Infinity;
    const ty =
      d.y > 0 ? (WORLD.h + SPAWN_MARGIN - c.y) / d.y : d.y < 0 ? (-SPAWN_MARGIN - c.y) / d.y : Infinity;
    const t = Math.min(tx, ty);
    return { x: c.x + d.x * t, y: c.y + d.y * t };
  }
}
