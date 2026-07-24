import { WARN_FACTOR } from './constants';
import { dist } from './math';
import type { Plane } from './Plane';

export interface Contact {
  a: Plane;
  b: Plane;
  d: number;
}

export function findContacts(planes: Plane[]): { crashes: Contact[]; warnings: Contact[] } {
  const air = planes.filter((p) => p.isCollidable);
  const crashes: Contact[] = [];
  const warnings: Contact[] = [];
  for (let i = 0; i < air.length; i++) {
    for (let j = i + 1; j < air.length; j++) {
      const a = air[i];
      const b = air[j];
      if (a.holdId !== null && a.holdId === b.holdId) continue; // stacked at different altitudes
      const d = dist(a.pos, b.pos);
      const hard = a.p.radius + b.p.radius;
      if (d < hard) crashes.push({ a, b, d });
      else if (d < hard * WARN_FACTOR) warnings.push({ a, b, d });
    }
  }
  return { crashes, warnings };
}
