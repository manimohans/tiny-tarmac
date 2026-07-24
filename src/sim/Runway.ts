import { deg, dirOf, type Vec } from './math';
import type { RunwayDef } from './types';

export class Runway {
  readonly def: RunwayDef;
  flipped = false;
  closedUntil = 0;
  reservedBy: string | null = null;

  constructor(def: RunwayDef) {
    this.def = def;
  }

  get id(): string {
    return this.def.id;
  }

  angle(): number {
    return deg(this.def.angleDeg + (this.flipped ? 180 : 0));
  }

  dir(): Vec {
    return dirOf(this.angle());
  }

  threshold(): Vec {
    const d = this.dir();
    return {
      x: this.def.x - (d.x * this.def.length) / 2,
      y: this.def.y - (d.y * this.def.length) / 2,
    };
  }

  rolloutEnd(): Vec {
    const d = this.dir();
    return {
      x: this.def.x + (d.x * this.def.length) / 2,
      y: this.def.y + (d.y * this.def.length) / 2,
    };
  }

  /** Runway number from its compass heading (screen 0° = east = heading 090), plus L/C/R. */
  name(): string {
    if (this.def.nameOverride) {
      return this.flipped ? this.def.nameOverride[1] : this.def.nameOverride[0];
    }
    let hdg = (this.def.angleDeg + (this.flipped ? 180 : 0) + 90) % 360;
    if (hdg < 0) hdg += 360;
    let n = Math.round(hdg / 10);
    if (n === 0) n = 36;
    let suffix = this.def.suffix ?? '';
    if (this.flipped) suffix = suffix === 'L' ? 'R' : suffix === 'R' ? 'L' : suffix;
    return String(n).padStart(2, '0') + suffix;
  }

  isClosed(t: number): boolean {
    return t < this.closedUntil;
  }
}
