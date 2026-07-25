import { WARN_FACTOR } from './constants';
import { dist } from './math';
import type { Plane } from './Plane';
import type { PlaneState } from './types';

export interface Contact {
  a: Plane;
  b: Plane;
  d: number;
  layer: ContactLayer;
}

export type ContactLayer = 'air' | 'ground';

// HOLDING is deliberately absent: stacked planes sit at assigned altitudes and
// cannot hit anything. Air and ground traffic only collide within their own layer.
const AIR: PlaneState[] = ['INBOUND', 'ORBITING', 'ON_APPROACH', 'OUTBOUND'];
const GROUND_ROLL: PlaneState[] = ['LANDING', 'TAKEOFF'];

function layer(p: Plane): ContactLayer | null {
  if (AIR.includes(p.state)) return 'air';
  if (GROUND_ROLL.includes(p.state)) return 'ground';
  return null;
}

export function findContacts(planes: Plane[]): { crashes: Contact[]; warnings: Contact[] } {
  const active = planes.filter((p) => layer(p) !== null);
  const crashes: Contact[] = [];
  const warnings: Contact[] = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const contactLayer = layer(a);
      if (contactLayer === null || contactLayer !== layer(b)) continue;
      // grace for planes that just left the same stack and are still untangling
      if (a.exHoldId !== null && a.exHoldId === b.exHoldId) continue;
      const d = dist(a.pos, b.pos);
      const hard = a.p.radius + b.p.radius;
      if (d < hard) crashes.push({ a, b, d, layer: contactLayer });
      else if (d < hard * WARN_FACTOR) warnings.push({ a, b, d, layer: contactLayer });
    }
  }
  return { crashes, warnings };
}
