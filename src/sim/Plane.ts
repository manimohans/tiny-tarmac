import {
  APPROACH_DIST,
  CANCEL_AFTER,
  CLASS_PARAMS,
  DELAY_AFTER,
  RESERVE_FUEL,
  ROLL_TIME,
  SPAWN_MARGIN,
  TAXI_TIME,
  WORLD,
} from './constants';
import { clamp, dist, easeInOut, lerp, quadBezier, wrapAngle, type Vec } from './math';
import type { Simulation } from './Simulation';
import type { PlaneClass, PlaneState } from './types';

const COLLIDABLE: PlaneState[] = ['INBOUND', 'ORBITING', 'HOLDING', 'ON_APPROACH', 'OUTBOUND'];
const BURNS_FUEL: PlaneState[] = ['INBOUND', 'ORBITING', 'HOLDING', 'ON_APPROACH'];
const AIR_COMMANDABLE: PlaneState[] = ['INBOUND', 'ORBITING', 'HOLDING', 'ON_APPROACH'];
const ON_GROUND: PlaneState[] = ['LANDING', 'TAXI_IN', 'AT_GATE', 'READY', 'TAXI_OUT', 'TAKEOFF'];

export class Plane {
  readonly id: string;
  readonly code: string;
  readonly cls: PlaneClass;
  pos: Vec;
  heading: number;
  state: PlaneState = 'INBOUND';
  fuel: number;
  readonly maxFuel: number;
  runwayId: string | null = null;
  gateId: string | null = null;
  holdId: string | null = null;
  orbitDir = 1;
  gateTimer = 0;
  readySince = 0;
  warnedLowFuel = false;
  emergency = false;
  vip = false;
  /** Hold this plane just left; keeps it collision-exempt from that stack until clear. */
  exHoldId: string | null = null;
  /** Smoothed turn ratio in [-1, 1]; used by the renderer for banking. */
  bank = 0;
  /** Cardinal heading commanded directly by the player; null means normal ATC automation. */
  manualHeading: number | null = null;
  /** Prevents a newly spawned arrival just outside the map from counting as lost. */
  hasEnteredAirspace: boolean;
  approachPhase: 'fix' | 'final' = 'fix';
  private rollElapsed = 0;
  private taxiT = 0;
  private taxiFrom: Vec = { x: 0, y: 0 };
  private takeoffStart: Vec = { x: 0, y: 0 };

  constructor(id: string, code: string, cls: PlaneClass, pos: Vec, heading: number, fuel: number) {
    this.id = id;
    this.code = code;
    this.cls = cls;
    this.pos = pos;
    this.heading = heading;
    this.fuel = fuel;
    this.maxFuel = fuel;
    this.hasEnteredAirspace = this.isInsideAirspace();
  }

  get p() {
    return CLASS_PARAMS[this.cls];
  }

  get isCollidable(): boolean {
    return COLLIDABLE.includes(this.state);
  }

  get burnsFuel(): boolean {
    return BURNS_FUEL.includes(this.state);
  }

  get isAirCommandable(): boolean {
    return AIR_COMMANDABLE.includes(this.state);
  }

  get isCommandable(): boolean {
    return this.isAirCommandable || this.state === 'READY';
  }

  get onGround(): boolean {
    return ON_GROUND.includes(this.state);
  }

  get lowFuel(): boolean {
    return this.burnsFuel && this.fuel <= RESERVE_FUEL;
  }

  isDelayed(t: number): boolean {
    return this.state === 'READY' && t - this.readySince > DELAY_AFTER;
  }

  chooseOrbitDir(center: Vec): void {
    const cross =
      (this.pos.x - center.x) * Math.sin(this.heading) -
      (this.pos.y - center.y) * Math.cos(this.heading);
    this.orbitDir = cross >= 0 ? 1 : -1;
  }

  beginApproach(runwayId: string, gateId: string): void {
    this.manualHeading = null;
    this.runwayId = runwayId;
    this.gateId = gateId;
    this.holdId = null;
    this.state = 'ON_APPROACH';
    this.approachPhase = 'fix';
  }

  beginHold(holdId: string, center: Vec): void {
    this.manualHeading = null;
    this.holdId = holdId;
    this.runwayId = null;
    this.gateId = null;
    this.state = 'HOLDING';
    this.chooseOrbitDir(center);
  }

  beginTaxiIn(): void {
    this.state = 'TAXI_IN';
    this.taxiFrom = { ...this.pos };
    this.taxiT = 0;
  }

  beginTaxiOut(runwayId: string): void {
    this.manualHeading = null;
    this.runwayId = runwayId;
    this.gateId = null;
    this.state = 'TAXI_OUT';
    this.taxiFrom = { ...this.pos };
    this.taxiT = 0;
  }

  abortToOrbit(): void {
    this.manualHeading = null;
    this.runwayId = null;
    this.gateId = null;
    this.state = 'INBOUND';
    this.approachPhase = 'fix';
  }

  directTo(heading: number): void {
    this.manualHeading = wrapAngle(heading);
    this.runwayId = null;
    this.gateId = null;
    this.holdId = null;
    this.state = 'INBOUND';
    this.approachPhase = 'fix';
  }

  update(sim: Simulation, dt: number): void {
    if (this.isInsideAirspace()) this.hasEnteredAirspace = true;
    this.bank += (0 - this.bank) * Math.min(1, dt * 2.5);
    if (this.exHoldId) {
      const h = sim.hold(this.exHoldId);
      if (dist(this.pos, { x: h.def.x, y: h.def.y }) > h.def.radius + 90) this.exHoldId = null;
    }
    if (this.burnsFuel) {
      this.fuel -= dt;
      if (!this.warnedLowFuel && this.fuel <= RESERVE_FUEL) {
        this.warnedLowFuel = true;
        sim.notifyLowFuel(this);
      }
      if (this.fuel <= 0) {
        sim.gameOverFuel(this);
        return;
      }
    }

    switch (this.state) {
      case 'INBOUND': {
        if (this.manualHeading !== null) {
          this.steerToHeading(this.manualHeading, this.p.speed, dt);
          break;
        }
        const c = sim.airport.center;
        this.steerToward(this.avoidHolds(sim, c), this.p.speed, dt);
        if (dist(this.pos, c) <= sim.airport.ringRadius) {
          this.state = 'ORBITING';
          this.chooseOrbitDir(c);
          sim.pushEvent({ kind: 'orbiting', planeId: this.id });
        }
        break;
      }
      case 'ORBITING': {
        const target = this.orbitTarget(sim.airport.center, sim.airport.ringRadius);
        this.steerToward(this.avoidHolds(sim, target), this.p.speed, dt);
        break;
      }
      case 'HOLDING': {
        const hold = sim.hold(this.holdId!);
        const slot = Math.max(0, hold.slotOf(this.id));
        const r = Math.max(26, hold.def.radius - slot * 14);
        const c = { x: hold.def.x, y: hold.def.y };
        if (dist(this.pos, c) > hold.def.radius + 60) this.steerToward(c, this.p.speed, dt);
        else this.steerToward(this.orbitTarget(c, r), this.p.speed * 0.85, dt);
        break;
      }
      case 'ON_APPROACH': {
        const rw = sim.runway(this.runwayId!);
        const speed = (sim.fogActive ? 0.62 : 1) * this.p.approach;
        const thr = rw.threshold();
        const d = rw.dir();
        if (this.approachPhase === 'fix') {
          const faf = { x: thr.x - d.x * APPROACH_DIST, y: thr.y - d.y * APPROACH_DIST };
          this.steerToward(faf, speed, dt);
          if (dist(this.pos, faf) < 30) this.approachPhase = 'final';
        } else {
          this.steerToward(thr, speed, dt);
          if (dist(this.pos, thr) < 18) {
            this.state = 'LANDING';
            this.pos = { ...thr };
            this.heading = rw.angle();
            this.rollElapsed = 0;
          }
        }
        break;
      }
      case 'LANDING': {
        this.rollElapsed += dt;
        const v = lerp(this.p.approach, 12, clamp(this.rollElapsed / ROLL_TIME, 0, 1));
        this.advance(v, dt);
        if (this.rollElapsed >= ROLL_TIME) sim.completeLanding(this);
        break;
      }
      case 'TAXI_IN': {
        const gate = sim.gate(this.gateId!);
        this.taxi({ x: gate.def.x, y: gate.def.y }, dt);
        if (this.taxiT >= 1) {
          this.state = 'AT_GATE';
          this.gateTimer = this.p.turnaround;
          this.heading = -Math.PI / 2; // park nose-up at the gate
          this.emergency = false; // it made it down; the outbound leg is routine
        }
        break;
      }
      case 'AT_GATE':
        this.gateTimer -= dt;
        if (this.gateTimer <= 0) {
          this.state = 'READY';
          this.readySince = sim.t;
        }
        break;
      case 'READY':
        if (sim.t - this.readySince > CANCEL_AFTER) sim.cancelDeparture(this);
        break;
      case 'TAXI_OUT': {
        const rw = sim.runway(this.runwayId!);
        this.taxi(rw.threshold(), dt);
        if (this.taxiT >= 1) {
          const thr = rw.threshold();
          this.pos = { ...thr };
          this.heading = rw.angle();
          this.takeoffStart = thr;
          this.rollElapsed = 0;
          this.state = 'TAKEOFF';
        }
        break;
      }
      case 'TAKEOFF': {
        this.rollElapsed += dt;
        const rw = sim.runway(this.runwayId!);
        const v = lerp(26, this.p.climb, clamp(this.rollElapsed / 2.4, 0, 1));
        this.advance(v, dt);
        if (dist(this.pos, this.takeoffStart) >= rw.def.length) {
          this.state = 'OUTBOUND';
        }
        break;
      }
      case 'OUTBOUND': {
        this.advance(this.p.climb, dt);
        const m = SPAWN_MARGIN + 50;
        if (
          this.pos.x < -m ||
          this.pos.x > WORLD.w + m ||
          this.pos.y < -m ||
          this.pos.y > WORLD.h + m
        ) {
          sim.completeDeparture(this);
        }
        break;
      }
      default:
        break;
    }

    if (this.isInsideAirspace()) {
      this.hasEnteredAirspace = true;
    } else if (this.manualHeading !== null && this.hasEnteredAirspace) {
      sim.gameOverLost(this);
    }
  }

  private advance(speed: number, dt: number): void {
    this.pos.x += Math.cos(this.heading) * speed * dt;
    this.pos.y += Math.sin(this.heading) * speed * dt;
  }

  private steerToward(target: Vec, speed: number, dt: number): void {
    const want = Math.atan2(target.y - this.pos.y, target.x - this.pos.x);
    this.steerToHeading(want, speed, dt);
  }

  private steerToHeading(want: number, speed: number, dt: number): void {
    const diff = wrapAngle(want - this.heading);
    const maxTurn = this.p.turn * dt;
    const ratio = maxTurn > 1e-6 ? clamp(diff / maxTurn, -1, 1) : 0;
    this.bank += (ratio - this.bank) * Math.min(1, dt * 7);
    this.heading = wrapAngle(this.heading + clamp(diff, -maxTurn, maxTurn));
    this.advance(speed, dt);
  }

  private isInsideAirspace(): boolean {
    return this.pos.x >= 0 && this.pos.x <= WORLD.w && this.pos.y >= 0 && this.pos.y <= WORLD.h;
  }

  private orbitTarget(center: Vec, radius: number): Vec {
    const a = Math.atan2(this.pos.y - center.y, this.pos.x - center.x);
    const ahead = a + this.orbitDir * 0.5;
    return { x: center.x + Math.cos(ahead) * radius, y: center.y + Math.sin(ahead) * radius };
  }

  /** Curve uncommanded traffic around holding stacks instead of through them. */
  private avoidHolds(sim: Simulation, target: Vec): Vec {
    for (const h of sim.holds) {
      const c = { x: h.def.x, y: h.def.y };
      const d = dist(this.pos, c);
      const clearance = h.def.radius + 55;
      if (d < clearance && d > 1) {
        const push = (clearance - d) * 3.5;
        return {
          x: target.x + ((this.pos.x - c.x) / d) * push,
          y: target.y + ((this.pos.y - c.y) / d) * push,
        };
      }
    }
    return target;
  }

  private taxi(to: Vec, dt: number): void {
    this.taxiT = Math.min(1, this.taxiT + dt / TAXI_TIME);
    const mid = { x: (this.taxiFrom.x + to.x) / 2, y: (this.taxiFrom.y + to.y) / 2 };
    const dx = to.x - this.taxiFrom.x;
    const dy = to.y - this.taxiFrom.y;
    const len = Math.hypot(dx, dy) || 1;
    const ctrl = { x: mid.x - (dy / len) * 46, y: mid.y + (dx / len) * 46 };
    const prev = { ...this.pos };
    this.pos = quadBezier(this.taxiFrom, ctrl, to, easeInOut(this.taxiT));
    if (dist(prev, this.pos) > 0.4) {
      this.heading = Math.atan2(this.pos.y - prev.y, this.pos.x - prev.x);
    }
  }
}
