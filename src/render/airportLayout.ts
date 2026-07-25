import { deg, dirOf } from '../sim/math';
import type { AirportDef, RunwayDef } from '../sim/types';

export interface MapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AirfieldLayout {
  gateBounds: MapRect;
  apron: MapRect;
  gatesCy: number;
  runwaysCy: number;
  satellites: boolean;
  buildingBelow: boolean;
}

export function getAirfieldLayout(def: AirportDef): AirfieldLayout {
  const xs = def.gates.map((gate) => gate.x);
  const ys = def.gates.map((gate) => gate.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const gateBounds = {
    x: minX,
    y: minY,
    w: Math.max(...xs) - minX,
    h: Math.max(...ys) - minY,
  };
  const gatesCy = gateBounds.y + gateBounds.h / 2;
  const runwaysCy =
    def.runways.reduce((sum, runway) => sum + runway.y, 0) / Math.max(1, def.runways.length);
  const minRunwayY = Math.min(...def.runways.map((runway) => runway.y));
  const maxRunwayY = Math.max(...def.runways.map((runway) => runway.y));
  const satellites = minRunwayY < gatesCy && maxRunwayY > gatesCy;
  const buildingBelow = satellites || gatesCy >= runwaysCy;
  const apron = {
    x: gateBounds.x - 46,
    y: gateBounds.y - 44 - (buildingBelow ? 0 : 64),
    w: gateBounds.w + 92,
    h: gateBounds.h + (buildingBelow ? 152 : 88),
  };

  return { gateBounds, apron, gatesCy, runwaysCy, satellites, buildingBelow };
}

function segmentIntersectsRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rect: MapRect,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let enter = 0;
  let leave = 1;
  const clips: Array<[number, number]> = [
    [-dx, x0 - rect.x],
    [dx, rect.x + rect.w - x0],
    [-dy, y0 - rect.y],
    [dy, rect.y + rect.h - y0],
  ];

  for (const [p, q] of clips) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const ratio = q / p;
    if (p < 0) enter = Math.max(enter, ratio);
    else leave = Math.min(leave, ratio);
    if (enter > leave) return false;
  }
  return true;
}

/** True when the visible 28px runway body enters the terminal apron plus a safety gutter. */
export function runwayIntersectsApron(
  runway: RunwayDef,
  apron: MapRect,
  clearance = 8,
): boolean {
  const direction = dirOf(deg(runway.angleDeg));
  const halfLength = runway.length / 2;
  const padding = 14 + clearance;
  const expanded = {
    x: apron.x - padding,
    y: apron.y - padding,
    w: apron.w + padding * 2,
    h: apron.h + padding * 2,
  };
  return segmentIntersectsRect(
    runway.x - direction.x * halfLength,
    runway.y - direction.y * halfLength,
    runway.x + direction.x * halfLength,
    runway.y + direction.y * halfLength,
    expanded,
  );
}
