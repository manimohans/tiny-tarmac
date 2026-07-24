import type Phaser from 'phaser';
import { WORLD } from '../sim/constants';
import { deg, dirOf, type Vec } from '../sim/math';
import { mulberry32, pick, range, type Rng } from '../sim/rng';
import type { AirportDef, EdgeSide } from '../sim/types';
import { drawEmblem } from './landmarks';
import {
  COLORS,
  drawDashedCircle,
  longShadowCircle,
  longShadowRect,
  shadowRoundedRect,
} from './theme';

const W = WORLD.w;
const H = WORLD.h;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function inRect(x: number, y: number, r: Rect, margin = 0): boolean {
  return (
    x >= r.x - margin && x <= r.x + r.w + margin && y >= r.y - margin && y <= r.y + r.h + margin
  );
}

function runwayRects(def: AirportDef): Rect[] {
  return def.runways.map((r) => {
    const d = dirOf(deg(r.angleDeg));
    const hw = 22;
    const xs = [
      r.x - (d.x * r.length) / 2 - d.y * hw,
      r.x - (d.x * r.length) / 2 + d.y * hw,
      r.x + (d.x * r.length) / 2 - d.y * hw,
      r.x + (d.x * r.length) / 2 + d.y * hw,
    ];
    const ys = [
      r.y - (d.y * r.length) / 2 + d.x * hw,
      r.y - (d.y * r.length) / 2 - d.x * hw,
      r.y + (d.y * r.length) / 2 + d.x * hw,
      r.y + (d.y * r.length) / 2 - d.x * hw,
    ];
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return { x: minX, y: minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY };
  });
}

function gatesBounds(def: AirportDef): Rect {
  const xs = def.gates.map((g) => g.x);
  const ys = def.gates.map((g) => g.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { x: minX, y: minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY };
}

function nearWater(def: AirportDef, x: number, y: number, margin: number): boolean {
  for (const side of def.waterEdges ?? []) {
    if (side === 'west' && x < margin) return true;
    if (side === 'east' && x > W - margin) return true;
    if (side === 'north' && y < margin) return true;
    if (side === 'south' && y > H - margin) return true;
  }
  if (def.river && Math.abs(y - def.river.y) < margin * 0.65) return true;
  return false;
}

export function drawScenery(g: Phaser.GameObjects.Graphics, def: AirportDef): void {
  const rng = mulberry32(hash(def.id));
  const clear = runwayRects(def);
  const gb = gatesBounds(def);
  clear.push({ x: gb.x - 70, y: gb.y - 80, w: gb.w + 140, h: gb.h + 230 });

  g.fillStyle(def.theme.land, 1);
  g.fillRect(0, 0, W, H);

  drawPatches(g, def, rng, clear);
  if (def.cityBlocks) drawCityBlocks(g, def, rng, clear);
  if (def.terrain) drawMountains(g, def, rng);
  for (const side of def.waterEdges ?? []) drawWaterEdge(g, def, side, rng);
  if (def.river) drawRiver(g, def, rng);
  drawGrid(g);
  drawHouses(g, def, rng, clear);
  drawTrees(g, def, rng, clear);

  if (def.landmark) {
    g.fillStyle(COLORS.ink, 0.07);
    g.fillCircle(def.landmark.x + 8, def.landmark.y + 34, 52);
    drawEmblem(g, def.id, def.landmark.x, def.landmark.y, 1.6);
  }

  drawDashedCircle(g, def.center.x, def.center.y, def.ringRadius, COLORS.ink, 1.5, 0.2, 4, 14);

  drawAirfield(g, def, rng, gb);
}

function drawPatches(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  rng: Rng,
  clear: Rect[],
): void {
  for (let i = 0; i < 8; i++) {
    const cx = range(rng, 70, W - 70);
    const cy = range(rng, 70, H - 70);
    if (clear.some((r) => inRect(cx, cy, r, 70))) continue;
    if (nearWater(def, cx, cy, 210)) continue;
    const color = rng() < 0.3 ? def.theme.patchAlt : def.theme.patch;
    g.fillStyle(color, 1);
    const blobs = 3 + Math.floor(rng() * 3);
    for (let b = 0; b < blobs; b++) {
      g.fillCircle(cx + range(rng, -75, 75), cy + range(rng, -55, 55), range(rng, 40, 85));
    }
  }
}

function drawCityBlocks(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  rng: Rng,
  clear: Rect[],
): void {
  for (let c = 0; c < 4; c++) {
    const cx = range(rng, 120, W - 220);
    const cy = range(rng, 120, H - 180);
    if (clear.some((r) => inRect(cx, cy, r, 120))) continue;
    if (nearWater(def, cx, cy, 230)) continue;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const bx = cx + col * 40;
        const by = cy + row * 32;
        longShadowRect(g, bx, by, 28, 20, 9);
        g.fillStyle(def.theme.patchAlt, 1);
        g.fillRoundedRect(bx, by, 28, 20, 5);
      }
    }
  }
}

function drawMountains(g: Phaser.GameObjects.Graphics, def: AirportDef, rng: Rng): void {
  const t = def.terrain!;
  const mid =
    t.fromDeg <= t.toDeg ? (t.fromDeg + t.toDeg) / 2 : ((t.fromDeg + t.toDeg + 360) / 2) % 360;
  const side: EdgeSide =
    mid >= 135 && mid <= 225
      ? 'west'
      : mid > 45 && mid < 135
        ? 'south'
        : mid >= 225 && mid < 315
          ? 'north'
          : 'east';
  const along = side === 'west' || side === 'east' ? H : W;
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const a = (along / n) * i;
    const depth = range(rng, 55, 140);
    const r = range(rng, 55, 100);
    let cx: number;
    let cy: number;
    if (side === 'west') [cx, cy] = [depth - 25, a];
    else if (side === 'east') [cx, cy] = [W - depth + 25, a];
    else if (side === 'north') [cx, cy] = [a, depth - 25];
    else [cx, cy] = [a, H - depth + 25];
    longShadowCircle(g, cx, cy, r, r * 0.35, 0.1);
    g.fillStyle(def.theme.patchAlt, 1);
    g.fillCircle(cx, cy, r);
    if (def.snow) {
      g.fillStyle(COLORS.paper, 0.95);
      g.fillCircle(cx - r * 0.15, cy - r * 0.3, r * 0.34);
    }
  }
}

function edgeBlob(
  g: Phaser.GameObjects.Graphics,
  side: EdgeSide,
  a: number,
  depth: number,
  r: number,
): void {
  if (side === 'west') g.fillCircle(depth - 15, a, r);
  else if (side === 'east') g.fillCircle(W - depth + 15, a, r);
  else if (side === 'north') g.fillCircle(a, depth - 15, r);
  else g.fillCircle(a, H - depth + 15, r);
}

function drawWaterEdge(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  side: EdgeSide,
  rng: Rng,
): void {
  const along = side === 'west' || side === 'east' ? H : W;
  const n = 9;
  const spots: { a: number; depth: number; r: number }[] = [];
  for (let i = 0; i <= n; i++) {
    spots.push({
      a: (along / n) * i + range(rng, -30, 30),
      depth: range(rng, 40, 115),
      r: range(rng, 42, 88),
    });
  }
  // sand rim first, slightly larger
  g.fillStyle(def.theme.sand, 1);
  if (side === 'west') g.fillRect(0, 0, 80, H);
  else if (side === 'east') g.fillRect(W - 80, 0, 80, H);
  else if (side === 'north') g.fillRect(0, 0, W, 80);
  else g.fillRect(0, H - 80, W, 80);
  for (const s of spots) edgeBlob(g, side, s.a, s.depth, s.r + 20);
  // water on top
  g.fillStyle(def.theme.water, 1);
  if (side === 'west') g.fillRect(0, 0, 58, H);
  else if (side === 'east') g.fillRect(W - 58, 0, 58, H);
  else if (side === 'north') g.fillRect(0, 0, W, 58);
  else g.fillRect(0, H - 58, W, 58);
  for (const s of spots) edgeBlob(g, side, s.a, s.depth, s.r);
}

function drawRiver(g: Phaser.GameObjects.Graphics, def: AirportDef, rng: Rng): void {
  const y0 = def.river!.y;
  const phase = range(rng, 0, Math.PI * 2);
  g.fillStyle(def.theme.sand, 1);
  for (let x = -30; x <= W + 30; x += 22) {
    g.fillCircle(x, y0 + Math.sin(x * 0.006 + phase) * 44, 46);
  }
  g.fillStyle(def.theme.water, 1);
  for (let x = -30; x <= W + 30; x += 22) {
    g.fillCircle(x, y0 + Math.sin(x * 0.006 + phase) * 44, 32);
  }
}

function drawGrid(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(1, COLORS.ink, 0.045);
  for (let x = 100; x < W; x += 100) g.lineBetween(x, 0, x, H);
  for (let y = 100; y < H; y += 100) g.lineBetween(0, y, W, y);
}

function drawHouses(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  rng: Rng,
  clear: Rect[],
): void {
  let placed = 0;
  for (let i = 0; i < 60 && placed < 9; i++) {
    const x = range(rng, 60, W - 90);
    const y = range(rng, 60, H - 90);
    if (clear.some((r) => inRect(x, y, r, 45))) continue;
    if (nearWater(def, x, y, 165)) continue;
    const count = 2 + Math.floor(rng() * 3);
    for (let hcount = 0; hcount < count; hcount++) {
      const hx = x + hcount * 22 + range(rng, -3, 3);
      const hy = y + (hcount % 2) * 20 + range(rng, -3, 3);
      const color = pick(rng, def.theme.houses);
      longShadowRect(g, hx, hy, 15, 13, 8);
      g.fillStyle(color, 1);
      g.fillRoundedRect(hx, hy, 15, 13, 3.5);
      g.fillStyle(COLORS.ink, 0.14);
      g.fillRoundedRect(hx, hy + 9, 15, 4, 2);
    }
    placed++;
  }
}

function drawTrees(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  rng: Rng,
  clear: Rect[],
): void {
  let placed = 0;
  for (let i = 0; i < 100 && placed < 26; i++) {
    const x = range(rng, 30, W - 40);
    const y = range(rng, 30, H - 40);
    if (clear.some((r) => inRect(x, y, r, 32))) continue;
    if (nearWater(def, x, y, 150)) continue;
    const cluster = rng() < 0.5 ? 3 : 1;
    for (let c = 0; c < cluster; c++) {
      const tx = x + (c === 0 ? 0 : range(rng, -15, 15));
      const ty = y + (c === 0 ? 0 : range(rng, -13, 13));
      const r = range(rng, 5.5, 9.5);
      longShadowCircle(g, tx, ty, r, 6, 0.12);
      g.fillStyle(c === 1 ? def.theme.treeAlt : def.theme.tree, 1);
      g.fillCircle(tx, ty, r);
    }
    placed++;
  }
}

function strokeQuad(
  g: Phaser.GameObjects.Graphics,
  a: Vec,
  b: Vec,
  width: number,
  color: number,
  alpha: number,
): void {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ctrl = { x: mid.x - (dy / len) * 40, y: mid.y + (dx / len) * 40 };
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(a.x, a.y);
  for (let t = 1; t <= 12; t++) {
    const u = t / 12;
    const v = 1 - u;
    g.lineTo(
      v * v * a.x + 2 * v * u * ctrl.x + u * u * b.x,
      v * v * a.y + 2 * v * u * ctrl.y + u * u * b.y,
    );
  }
  g.strokePath();
}

function drawAirfield(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  rng: Rng,
  gb: Rect,
): void {
  const gatesCy = gb.y + gb.h / 2;
  const runwaysCy = def.runways.reduce((s, r) => s + r.y, 0) / Math.max(1, def.runways.length);
  const minRy = Math.min(...def.runways.map((r) => r.y));
  const maxRy = Math.max(...def.runways.map((r) => r.y));
  const satellites = minRy < gatesCy && maxRy > gatesCy;
  const buildingBelow = satellites || gatesCy >= runwaysCy;

  const apron: Rect = {
    x: gb.x - 46,
    y: gb.y - 44,
    w: gb.w + 92,
    h: gb.h + (buildingBelow ? 152 : 88),
  };
  if (!buildingBelow) apron.y -= 64;

  // taxiway curves from runway ends to the apron
  for (const r of def.runways) {
    const d = dirOf(deg(r.angleDeg));
    const ends: Vec[] = [
      { x: r.x + (d.x * r.length) / 2, y: r.y + (d.y * r.length) / 2 },
      { x: r.x - (d.x * r.length) / 2, y: r.y - (d.y * r.length) / 2 },
    ];
    for (const end of ends) {
      const target = {
        x: Math.max(apron.x + 30, Math.min(apron.x + apron.w - 30, end.x)),
        y: apron.y + (end.y < apron.y ? 6 : apron.h - 6),
      };
      strokeQuad(g, end, target, 9, COLORS.ink, 0.13);
    }
  }

  // apron concrete
  shadowRoundedRect(g, apron.x, apron.y, apron.w, apron.h, 24, COLORS.concrete, 16);

  // road + parking lot
  const parkRight = apron.x + apron.w + 130 < W - 40;
  const px = parkRight ? apron.x + apron.w + 26 : apron.x - 128;
  const py = Math.min(H - 130, gatesCy - 2);
  const roadX = px + 48;
  const southWater = (def.waterEdges ?? []).includes('south');
  const roadEndY = southWater ? 0 : H;
  g.lineStyle(17, COLORS.ink, 0.08);
  g.lineBetween(roadX, py + (southWater ? -20 : 20), roadX, roadEndY);
  g.lineStyle(12, COLORS.road, 1);
  g.lineBetween(roadX, py + (southWater ? -20 : 20), roadX, roadEndY);
  shadowRoundedRect(g, px, py - 30, 96, 60, 10, COLORS.road, 10);
  for (let i = 0; i < 5; i++) {
    const carX = px + 12 + i * 17;
    longShadowRect(g, carX, py - 16, 8, 14, 4);
    g.fillStyle(pick(rng, def.theme.houses), 1);
    g.fillRoundedRect(carX, py - 16, 8, 14, 2.5);
  }

  // terminal building(s)
  if (satellites) {
    for (let i = 1; i < def.gates.length; i += 3) {
      const gate = def.gates[i];
      shadowRoundedRect(g, gate.x - 34, gate.y + 30, 68, 40, 10, def.accent, 22, COLORS.paper);
      g.fillStyle(COLORS.paper, 0.9);
      for (let dcount = 0; dcount < 3; dcount++) {
        g.fillCircle(gate.x - 12 + dcount * 12, gate.y + 50, 2.6);
      }
    }
  } else {
    const bx = gb.x - 14;
    const bw = gb.w + 28;
    const by = buildingBelow ? gb.y + gb.h + 34 : gb.y - 34 - 58;
    shadowRoundedRect(g, bx, by, bw, 58, 12, def.accent, 30, COLORS.paper);
    g.fillStyle(COLORS.paper, 0.92);
    const dots = Math.max(3, Math.floor(bw / 90));
    for (let i = 0; i < dots; i++) {
      g.fillCircle(bx + bw / 2 + (i - (dots - 1) / 2) * 34, by + 29, 3);
    }
    // jet bridges from gates to the building
    g.fillStyle(COLORS.inkSoft, 0.7);
    for (const gate of def.gates) {
      const dy = buildingBelow ? 14 : -26;
      g.fillRect(gate.x - 2.5, gate.y + dy, 5, 13);
    }
  }

  // hangars
  const hx = apron.x - 86;
  if (hx > 16) {
    for (let i = 0; i < 2; i++) {
      const hy = gatesCy - 46 + i * 48;
      shadowRoundedRect(g, hx, hy, 56, 38, 8, COLORS.paper, 16);
      g.fillStyle(def.theme.patchAlt, 0.95);
      g.fillRoundedRect(hx + 6, hy + 10, 44, 22, 5);
    }
  }

  // control tower
  const tx = parkRight ? px + 24 : apron.x + apron.w + 30;
  const ty = apron.y - 12;
  longShadowRect(g, tx + 2, ty - 24, 12, 26, 14);
  g.fillStyle(COLORS.paper, 1);
  g.fillRoundedRect(tx + 2, ty - 24, 12, 26, 4);
  longShadowCircle(g, tx + 8, ty - 28, 11, 10);
  g.fillStyle(def.accent, 1);
  g.fillCircle(tx + 8, ty - 28, 11);
  g.fillStyle(COLORS.paper, 0.95);
  g.fillCircle(tx + 8, ty - 28, 4.5);

  // windsock near the first runway threshold
  const r0 = def.runways[0];
  const d0 = dirOf(deg(r0.angleDeg));
  const thr = { x: r0.x - (d0.x * r0.length) / 2, y: r0.y - (d0.y * r0.length) / 2 };
  const wx = thr.x - d0.y * 52;
  const wy = thr.y + d0.x * 52;
  g.lineStyle(2.5, COLORS.ink, 0.7);
  g.lineBetween(wx, wy, wx, wy - 16);
  g.fillStyle(COLORS.warn, 1);
  g.fillTriangle(wx, wy - 16, wx, wy - 9, wx + 14, wy - 12.5);
}
