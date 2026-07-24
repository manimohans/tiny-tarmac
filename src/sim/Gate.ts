import type { GateDef } from './types';

export class Gate {
  readonly def: GateDef;
  /** Plane that owns this gate: reserved on landing clearance, freed on takeoff clearance. */
  reservedBy: string | null = null;

  constructor(def: GateDef) {
    this.def = def;
  }

  get id(): string {
    return this.def.id;
  }

  get free(): boolean {
    return this.reservedBy === null;
  }
}
