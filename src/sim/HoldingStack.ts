import type { HoldDef } from './types';

export class HoldingStack {
  readonly def: HoldDef;
  members: string[] = [];

  constructor(def: HoldDef) {
    this.def = def;
  }

  get id(): string {
    return this.def.id;
  }

  get hasRoom(): boolean {
    return this.members.length < this.def.capacity;
  }

  slotOf(planeId: string): number {
    return this.members.indexOf(planeId);
  }

  remove(planeId: string): void {
    this.members = this.members.filter((m) => m !== planeId);
  }
}
