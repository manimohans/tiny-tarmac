import { findContacts, type Contact } from './Collision';
import { CLASS_PARAMS, RESERVE_FUEL, WORLD } from './constants';
import { Gate } from './Gate';
import { HoldingStack } from './HoldingStack';
import { dist, type Vec } from './math';
import { Plane } from './Plane';
import { mulberry32, range, type Rng } from './rng';
import { Runway } from './Runway';
import { Scoring } from './Scoring';
import { Spawner } from './Spawner';
import type {
  AirportDef,
  GameOverState,
  PlaneClass,
  ScheduledEventDef,
  SimEvent,
  Tone,
} from './types';

export interface SimOptions {
  seed?: number;
  autoSpawn?: boolean;
}

interface SpawnOpts {
  heading?: number;
  fuel?: number;
}

/** Deny reason the UI should not surface as a toast (wrong plane state, not a rule). */
export const SILENT_DENY = 'unavailable';

export class Simulation {
  readonly airport: AirportDef;
  readonly rng: Rng;
  planes: Plane[] = [];
  runways: Runway[];
  gates: Gate[];
  holds: HoldingStack[];
  scoring = new Scoring();
  t = 0;
  fogUntil = 0;
  over: GameOverState | null = null;

  private spawner: Spawner | null;
  private events: SimEvent[] = [];
  private schedule: { def: ScheduledEventDef; nextAt: number }[];
  private idCounter = 0;
  private snowChain: string[] = [];
  private snowCurrent: string | null = null;
  private snowDuration = 12;

  constructor(airport: AirportDef, opts: SimOptions = {}) {
    this.airport = airport;
    this.rng = mulberry32(opts.seed ?? 1);
    this.spawner = opts.autoSpawn === false ? null : new Spawner(airport.spawn);
    this.runways = airport.runways.map((d) => new Runway(d));
    this.gates = airport.gates.map((d) => new Gate(d));
    this.holds = airport.holds.map((d) => new HoldingStack(d));
    this.schedule = airport.events.map((def) => ({
      def,
      nextAt: def.firstAt + range(this.rng, 0, 20),
    }));
  }

  get fogActive(): boolean {
    return this.t < this.fogUntil;
  }

  update(dt: number): void {
    if (this.over) return;
    this.t += dt;
    this.spawner?.update(this, dt);
    this.runSchedule();
    this.updateSnow();
    for (const p of this.planes) {
      p.update(this, dt);
      if (this.over) return;
    }
    this.planes = this.planes.filter((p) => p.state !== 'GONE');
    const { crashes } = findContacts(this.planes);
    if (crashes.length > 0) {
      const { a, b, layer } = crashes[0];
      const runwayContact = layer === 'ground' || this.contactIsOnRunway(a, b);
      this.endGame({
        cause: 'crash',
        reason: runwayContact ? 'runway-collision' : 'midair-collision',
        text: runwayContact
          ? this.runwayCollisionText(a, b)
          : `${a.code} and ${b.code} collided`,
        at: {
          x: (a.pos.x + b.pos.x) / 2,
          y: (a.pos.y + b.pos.y) / 2,
        },
      });
      return;
    }
    this.scoring.peakTraffic = Math.max(this.scoring.peakTraffic, this.airborneCount());
  }

  // ---------- spawning ----------

  spawnPlane(cls: PlaneClass, code: string, pos: Vec, opts: SpawnOpts = {}): Plane {
    const heading =
      opts.heading ?? Math.atan2(this.airport.center.y - pos.y, this.airport.center.x - pos.x);
    const fuel = opts.fuel ?? CLASS_PARAMS[cls].fuel + range(this.rng, 0, 12);
    const plane = new Plane(`p${this.idCounter++}`, code, cls, { ...pos }, heading, fuel);
    this.planes.push(plane);
    return plane;
  }

  // ---------- player commands ----------

  landDenyReason(plane: Plane, runway: Runway): string | null {
    if (!['INBOUND', 'ORBITING', 'HOLDING'].includes(plane.state)) return SILENT_DENY;
    if (runway.isClosed(this.t)) return `Runway ${runway.name()} is closed`;
    if (!this.gates.some((g) => g.free)) return 'No free gates — hold or depart someone';
    return null; // queueing onto a busy runway is allowed — spacing is the player's job
  }

  canLand(plane: Plane, runway: Runway): boolean {
    return this.landDenyReason(plane, runway) === null;
  }

  commandLand(planeId: string, runwayId: string): boolean {
    const plane = this.plane(planeId);
    const runway = this.runway(runwayId);
    if (!plane || !this.canLand(plane, runway)) return false;
    this.leaveHold(plane);
    const end = runway.rolloutEnd();
    const gate = this.gates
      .filter((g) => g.free)
      .sort((a, b) => dist(a.def, end) - dist(b.def, end))[0];
    gate.reservedBy = plane.id;
    plane.beginApproach(runwayId, gate.id);
    this.pushEvent({ kind: 'cleared' });
    return true;
  }

  holdDenyReason(plane: Plane, hold: HoldingStack): string | null {
    if (!plane.isAirCommandable) return SILENT_DENY;
    if (plane.holdId === hold.id) return SILENT_DENY;
    if (!hold.hasRoom) return 'Holding pattern is full';
    return null;
  }

  canHold(plane: Plane, hold: HoldingStack): boolean {
    return this.holdDenyReason(plane, hold) === null;
  }

  commandHold(planeId: string, holdId: string): boolean {
    const plane = this.plane(planeId);
    const hold = this.hold(holdId);
    if (!plane || !this.canHold(plane, hold)) return false;
    if (plane.state === 'ON_APPROACH') {
      this.freeGateOf(plane);
    }
    this.leaveHold(plane);
    hold.members.push(plane.id);
    plane.beginHold(holdId, { x: hold.def.x, y: hold.def.y });
    this.pushEvent({ kind: 'cleared' });
    return true;
  }

  takeoffDenyReason(plane: Plane, runway: Runway): string | null {
    if (plane.state !== 'READY') return SILENT_DENY;
    if (runway.isClosed(this.t)) return `Runway ${runway.name()} is closed`;
    return null; // queueing is allowed — the player owns the timing
  }

  canTakeoff(plane: Plane, runway: Runway): boolean {
    return this.takeoffDenyReason(plane, runway) === null;
  }

  commandTakeoff(planeId: string, runwayId: string): boolean {
    const plane = this.plane(planeId);
    const runway = this.runway(runwayId);
    if (!plane || !this.canTakeoff(plane, runway)) return false;
    this.freeGateOf(plane);
    plane.beginTaxiOut(runwayId);
    this.pushEvent({ kind: 'cleared' });
    return true;
  }

  commandHeading(planeId: string, heading: number): boolean {
    const plane = this.plane(planeId);
    if (!plane || !plane.isAirCommandable || !plane.hasEnteredAirspace) return false;
    if (plane.state === 'ON_APPROACH') this.freeGateOf(plane);
    this.leaveHold(plane);
    plane.directTo(heading);
    this.pushEvent({ kind: 'cleared' });
    return true;
  }

  // ---------- callbacks from planes ----------

  completeLanding(plane: Plane): void {
    this.scoring.landings++;
    const points = (plane.vip ? 3 : 1) + (plane.emergency ? 2 : 0);
    this.scoring.score += points;
    plane.beginTaxiIn();
    this.pushEvent({ kind: 'landed', planeId: plane.id, points, at: { ...plane.pos } });
    if (plane.emergency) this.toast(`${plane.code} down safely — emergency handled`, 'good');
  }

  completeDeparture(plane: Plane): void {
    plane.state = 'GONE';
    this.scoring.departures++;
    const points = plane.vip ? 3 : 1;
    this.scoring.score += points;
    this.pushEvent({ kind: 'departed', planeId: plane.id, points, at: { ...plane.pos } });
  }

  cancelDeparture(plane: Plane): void {
    this.freeGateOf(plane);
    plane.state = 'GONE';
    this.scoring.cancellations++;
    this.pushEvent({ kind: 'cancelled', code: plane.code });
    this.toast(`${plane.code} cancelled after a long delay`, 'danger');
  }

  notifyLowFuel(plane: Plane): void {
    this.pushEvent({ kind: 'lowfuel', code: plane.code });
    this.toast(`${plane.code} is low on fuel`, 'danger');
  }

  gameOverFuel(plane: Plane): void {
    this.endGame({
      cause: 'fuel',
      reason: 'fuel-exhaustion',
      text: `${plane.code} ran out of fuel`,
      at: { ...plane.pos },
    });
  }

  gameOverLost(plane: Plane): void {
    this.endGame({
      cause: 'lost',
      reason: 'aircraft-lost',
      text: `${plane.code} left controlled airspace`,
      at: {
        x: Math.max(0, Math.min(WORLD.w, plane.pos.x)),
        y: Math.max(0, Math.min(WORLD.h, plane.pos.y)),
      },
    });
  }

  goAround(plane: Plane): void {
    this.freeGateOf(plane);
    plane.abortToOrbit();
    this.scoring.goArounds++;
    this.pushEvent({ kind: 'goaround', code: plane.code, planeId: plane.id });
    this.toast(`${plane.code} going around`, 'warn');
  }

  freeGateOf(plane: Plane): void {
    if (!plane.gateId) return;
    const g = this.gate(plane.gateId);
    if (g.reservedBy === plane.id) g.reservedBy = null;
  }

  // ---------- scheduled events ----------

  private runSchedule(): void {
    for (const s of this.schedule) {
      if (this.t < s.nextAt) continue;
      s.nextAt = this.t + range(this.rng, s.def.minGap, s.def.maxGap);
      this.trigger(s.def);
    }
  }

  private trigger(def: ScheduledEventDef): void {
    switch (def.type) {
      case 'windShift': {
        for (const r of this.runways) r.flipped = !r.flipped;
        for (const p of [...this.planes]) {
          if (p.state === 'ON_APPROACH') this.goAround(p);
        }
        this.toast('Wind shift — landing direction reversed', 'warn');
        break;
      }
      case 'runwayClosure': {
        const candidates = this.runways.filter(
          (r) => !r.isClosed(this.t) && !this.hasGroundUser(r),
        );
        if (candidates.length === 0) break;
        const r = candidates[Math.floor(this.rng() * candidates.length)];
        r.closedUntil = this.t + def.duration;
        for (const p of [...this.planes]) {
          if (p.state === 'ON_APPROACH' && p.runwayId === r.id) this.goAround(p);
        }
        this.toast(`Runway ${r.name()} closed for ${Math.round(def.duration)}s`, 'warn');
        break;
      }
      case 'fog': {
        this.fogUntil = this.t + def.duration;
        this.toast('Fog rolling in — approaches are slow', 'warn');
        break;
      }
      case 'emergency': {
        const candidates = this.planes.filter(
          (p) =>
            ['INBOUND', 'ORBITING', 'HOLDING'].includes(p.state) && !p.emergency && !p.vip,
        );
        if (candidates.length === 0) break;
        const p = candidates[Math.floor(this.rng() * candidates.length)];
        p.emergency = true;
        p.fuel = Math.min(p.fuel, RESERVE_FUEL + 12);
        this.pushEvent({ kind: 'emergency', planeId: p.id });
        this.toast(`MAYDAY — ${p.code} declares an emergency`, 'danger');
        break;
      }
      case 'vip': {
        const inbound = this.planes.filter(
          (p) => p.state === 'INBOUND' && !p.vip && !p.emergency,
        );
        if (inbound.length === 0) break;
        const c = this.airport.center;
        const p = inbound.reduce((a, b) => (dist(a.pos, c) > dist(b.pos, c) ? a : b));
        p.vip = true;
        this.pushEvent({ kind: 'vipflight', planeId: p.id });
        this.toast(`VIP flight ${p.code} inbound — worth triple`, 'info');
        break;
      }
      case 'snow': {
        this.snowChain = this.runways.map((r) => r.id);
        this.snowDuration = def.duration;
        this.toast('Snow moving in — plows will sweep each runway', 'warn');
        break;
      }
    }
  }

  /** Snow closes runways one at a time; the next closes when the previous reopens. */
  private updateSnow(): void {
    if (this.snowCurrent) {
      if (this.runway(this.snowCurrent).isClosed(this.t)) return;
      this.snowCurrent = null;
    }
    if (this.snowChain.length === 0) return;
    const r = this.runway(this.snowChain[0]);
    if (this.hasGroundUser(r)) return; // wait for the roll/taxi to finish
    this.snowChain.shift();
    r.closedUntil = this.t + this.snowDuration;
    for (const p of [...this.planes]) {
      if (p.state === 'ON_APPROACH' && p.runwayId === r.id) this.goAround(p);
    }
    this.snowCurrent = r.id;
    this.toast(`Runway ${r.name()} closed for plowing`, 'warn');
  }

  private hasGroundUser(r: Runway): boolean {
    return this.planes.some(
      (p) => p.runwayId === r.id && ['LANDING', 'TAXI_OUT', 'TAKEOFF'].includes(p.state),
    );
  }

  private runwayCollisionText(a: Plane, b: Plane): string {
    const runwayIds = [
      ...new Set([a.runwayId, b.runwayId].filter((id): id is string => id !== null)),
    ];
    const runwayNames = runwayIds.map((id) => this.runway(id).name());
    if (runwayNames.length === 1) {
      return `${a.code} and ${b.code} collided on runway ${runwayNames[0]}`;
    }
    if (runwayNames.length > 1) {
      return `${a.code} and ${b.code} collided where runways ${runwayNames.join(' and ')} cross`;
    }
    return `${a.code} and ${b.code} collided on the runway`;
  }

  /**
   * A departure becomes OUTBOUND at the far threshold. Its silhouette can still
   * overlap the runway for a few frames, so state-only air/ground classification
   * would call a visibly on-runway impact "midair".
   */
  private contactIsOnRunway(a: Plane, b: Plane): boolean {
    const runwayIds = [
      ...new Set([a.runwayId, b.runwayId].filter((id): id is string => id !== null)),
    ];
    if (runwayIds.length === 0) return false;
    const associated = [a, b].some((plane) =>
      ['LANDING', 'TAKEOFF', 'OUTBOUND', 'ON_APPROACH'].includes(plane.state),
    );
    if (!associated) return false;

    const point = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
    const clearance = Math.max(a.p.radius, b.p.radius) + 18;
    return runwayIds.some((id) => {
      const runway = this.runway(id);
      const start = runway.threshold();
      const end = runway.rolloutEnd();
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length2 = dx * dx + dy * dy;
      const along = Math.max(
        0,
        Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length2),
      );
      const nearest = { x: start.x + dx * along, y: start.y + dy * along };
      return dist(point, nearest) <= clearance;
    });
  }

  private endGame(over: GameOverState): void {
    if (this.over) return;
    this.over = over;
    this.pushEvent({ kind: 'gameover', ...over });
  }

  // ---------- lookups & queries ----------

  plane(id: string): Plane | null {
    return this.planes.find((p) => p.id === id) ?? null;
  }

  runway(id: string): Runway {
    return this.runways.find((r) => r.id === id)!;
  }

  gate(id: string): Gate {
    return this.gates.find((g) => g.id === id)!;
  }

  hold(id: string): HoldingStack {
    return this.holds.find((h) => h.id === id)!;
  }

  leaveHold(plane: Plane): void {
    if (plane.holdId) {
      this.hold(plane.holdId).remove(plane.id);
      plane.exHoldId = plane.holdId; // stay exempt from the stack until physically clear
      plane.holdId = null;
    }
  }

  commandablePlaneAt(x: number, y: number): Plane | null {
    let best: Plane | null = null;
    let bestD = Infinity;
    for (const p of this.planes) {
      if (!p.isCommandable) continue;
      const d = dist(p.pos, { x, y });
      const hit = Math.max(26, p.p.radius + 14);
      if (d < hit && d < bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  airborneCount(): number {
    return this.planes.filter((p) => p.isCollidable).length;
  }

  contacts(): { crashes: Contact[]; warnings: Contact[] } {
    return findContacts(this.planes);
  }

  // ---------- event queue ----------

  pushEvent(e: SimEvent): void {
    this.events.push(e);
  }

  toast(text: string, tone: Tone = 'info'): void {
    this.pushEvent({ kind: 'toast', text, tone });
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
