import type Phaser from 'phaser';
import type { AirportDef } from '../sim/types';
import { deg } from '../sim/math';
import { drawEmblem } from './landmarks';
import {
  COLORS,
  drawDashedCircle,
  drawPlaneShape,
  longShadowCircle,
  longShadowRect,
} from './theme';

function seeded(id: string): () => number {
  let state = Array.from(id).reduce((n, ch) => Math.imul(n ^ ch.charCodeAt(0), 2654435761), 17);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519);
    state = Math.imul(state ^ (state >>> 13), 3266489917);
    return ((state ^= state >>> 16) >>> 0) / 4294967296;
  };
}

function edgeWater(
  g: Phaser.GameObjects.Graphics,
  edge: 'north' | 'south' | 'east' | 'west',
  x: number,
  y: number,
  w: number,
  h: number,
  sand: number,
  water: number,
): void {
  const horizontal = edge === 'north' || edge === 'south';
  const breadth = horizontal ? h * 0.26 : w * 0.2;

  g.fillStyle(sand, 1);
  if (edge === 'south') g.fillRect(x, y + h - breadth - 12, w, breadth + 12);
  if (edge === 'north') g.fillRect(x, y, w, breadth + 12);
  if (edge === 'east') g.fillRect(x + w - breadth - 12, y, breadth + 12, h);
  if (edge === 'west') g.fillRect(x, y, breadth + 12, h);

  g.fillStyle(water, 1);
  if (edge === 'south') g.fillRect(x, y + h - breadth, w, breadth);
  if (edge === 'north') g.fillRect(x, y, w, breadth);
  if (edge === 'east') g.fillRect(x + w - breadth, y, breadth, h);
  if (edge === 'west') g.fillRect(x, y, breadth, h);

  g.lineStyle(2, COLORS.paper, 0.42);
  if (edge === 'south') g.lineBetween(x + 18, y + h - breadth + 10, x + w - 18, y + h - breadth + 10);
  if (edge === 'north') g.lineBetween(x + 18, y + breadth - 10, x + w - 18, y + breadth - 10);
  if (edge === 'east') g.lineBetween(x + w - breadth + 10, y + 18, x + w - breadth + 10, y + h - 18);
  if (edge === 'west') g.lineBetween(x + breadth - 10, y + 18, x + breadth - 10, y + h - 18);
}

/** A compact, deterministic airport map used as the visual side of the menu postcard. */
export function drawAirportPostcard(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
  x: number,
  y: number,
  w: number,
  h: number,
  dimmed = false,
): void {
  const alpha = dimmed ? 0.48 : 1;
  const rand = seeded(def.id);
  const sx = w / 1600;
  const sy = h / 1000;
  const px = (worldX: number) => x + worldX * sx;
  const py = (worldY: number) => y + worldY * sy;

  g.fillStyle(def.theme.land, alpha);
  g.fillRect(x, y, w, h);

  g.fillStyle(def.theme.patch, 0.35 * alpha);
  g.fillCircle(x + w * 0.18, y + h * 0.24, h * 0.26);
  g.fillCircle(x + w * 0.82, y + h * 0.78, h * 0.23);
  g.fillStyle(def.theme.patchAlt, 0.28 * alpha);
  g.fillCircle(x + w * 0.62, y + h * 0.12, h * 0.18);

  for (const edge of def.waterEdges ?? []) {
    edgeWater(g, edge, x, y, w, h, def.theme.sand, def.theme.water);
  }

  if (def.river) {
    const ry = py(def.river.y);
    g.lineStyle(18, def.theme.sand, alpha);
    g.beginPath();
    g.moveTo(x, ry);
    g.lineTo(x + w * 0.24, ry + 24);
    g.lineTo(x + w * 0.52, ry - 18);
    g.lineTo(x + w * 0.76, ry + 20);
    g.lineTo(x + w, ry + 10);
    g.strokePath();
    g.lineStyle(11, def.theme.water, alpha);
    g.beginPath();
    g.moveTo(x, ry);
    g.lineTo(x + w * 0.24, ry + 24);
    g.lineTo(x + w * 0.52, ry - 18);
    g.lineTo(x + w * 0.76, ry + 20);
    g.lineTo(x + w, ry + 10);
    g.strokePath();
  }

  g.lineStyle(1, COLORS.ink, 0.045 * alpha);
  for (let gx = x + 32; gx < x + w; gx += 48) g.lineBetween(gx, y, gx, y + h);
  for (let gy = y + 32; gy < y + h; gy += 48) g.lineBetween(x, gy, x + w, gy);

  if (def.snow || def.terrain) {
    const onLeft = def.terrain?.fromDeg === 135;
    const baseX = onLeft ? x + 10 : x + w - 10;
    const direction = onLeft ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const mx = baseX + direction * (38 + i * 52);
      const my = y + 32 + (i % 2) * 34;
      const scale = 0.72 + i * 0.08;
      g.fillStyle(0x8d94a6, 0.78 * alpha);
      g.fillTriangle(mx - 40 * scale, my + 70 * scale, mx, my, mx + 40 * scale, my + 70 * scale);
      if (def.snow) {
        g.fillStyle(COLORS.paper, 0.92 * alpha);
        g.fillTriangle(mx - 11 * scale, my + 20 * scale, mx, my, mx + 12 * scale, my + 21 * scale);
      }
    }
  }

  // Fine scenery: small enough to read as a lively map without competing with the runway.
  for (let i = 0; i < 30; i++) {
    const tx = x + 26 + rand() * (w - 52);
    const ty = y + 24 + rand() * (h - 48);
    const r = 3 + rand() * 4;
    longShadowCircle(g, tx, ty, r, 5, 0.08 * alpha);
    g.fillStyle(rand() > 0.45 ? def.theme.tree : def.theme.treeAlt, 0.9 * alpha);
    g.fillCircle(tx, ty, r);
  }

  for (let i = 0; i < 12; i++) {
    const hx = x + 30 + rand() * (w - 80);
    const houseBand = def.waterEdges?.includes('south') ? 0.12 : 0.3;
    const hy = y + h * 0.56 + rand() * (h * houseBand);
    const roof = def.theme.houses[i % def.theme.houses.length];
    longShadowRect(g, hx, hy, 13, 10, 7, 0.08 * alpha);
    g.fillStyle(COLORS.paper, 0.95 * alpha);
    g.fillRect(hx, hy, 13, 10);
    g.fillStyle(roof, alpha);
    g.fillTriangle(hx - 2, hy + 1, hx + 6.5, hy - 6, hx + 15, hy + 1);
  }

  // A pale road and terminal apron anchor the miniature airport.
  const cx = px(def.center.x);
  const cy = py(def.center.y);
  g.lineStyle(12, COLORS.road, 0.86 * alpha);
  g.beginPath();
  g.moveTo(x + w * 0.08, y + h * 0.86);
  g.lineTo(x + w * 0.28, y + h * 0.74);
  g.lineTo(cx - 40, cy + 76);
  g.lineTo(x + w * 0.7, y + h * 0.78);
  g.lineTo(x + w * 0.9, y + h * 0.82);
  g.strokePath();

  g.fillStyle(COLORS.concrete, alpha);
  g.fillRoundedRect(cx - 86, cy + 46, 172, 52, 12);
  g.fillStyle(COLORS.ink, 0.7 * alpha);
  g.fillRoundedRect(cx - 56, cy + 55, 112, 22, 5);
  g.fillStyle(COLORS.paper, 0.8 * alpha);
  for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 20 - 3, cy + 61, 6, 7);

  for (const hold of def.holds.slice(0, 2)) {
    drawDashedCircle(
      g,
      px(hold.x),
      py(hold.y),
      Math.max(18, hold.radius * Math.min(sx, sy)),
      def.accent,
      2,
      0.72 * alpha,
      7,
      6,
    );
  }

  for (const runway of def.runways) {
    const rw = runway.length * sx * 1.45;
    const rh = Math.max(14, 32 * sy);
    g.save();
    g.translateCanvas(px(runway.x), py(runway.y));
    g.rotateCanvas(deg(runway.angleDeg));
    longShadowRect(g, -rw / 2, -rh / 2, rw, rh, 8, 0.12 * alpha);
    g.fillStyle(COLORS.ink, 0.9 * alpha);
    g.fillRoundedRect(-rw / 2, -rh / 2, rw, rh, 5);
    g.lineStyle(2, COLORS.paper, 0.92 * alpha);
    for (let dash = -rw / 2 + 22; dash < rw / 2 - 12; dash += 34) {
      g.lineBetween(dash, 0, Math.min(dash + 18, rw / 2 - 8), 0);
    }
    g.restore();
  }

  for (const gate of def.gates.slice(0, 5)) {
    g.fillStyle(def.accent, 0.82 * alpha);
    g.fillCircle(px(gate.x), py(gate.y), 3.5);
  }

  if (def.landmark) {
    drawEmblem(g, def.id, px(def.landmark.x), py(def.landmark.y), 0.72, alpha);
  }

  const planeX = x + w * 0.72;
  const planeY = y + h * 0.28;
  drawPlaneShape(g, planeX + 8, planeY + 8, 2.45, 20, COLORS.ink, 0.12 * alpha, 'jet');
  drawPlaneShape(g, planeX, planeY, 2.45, 20, COLORS.paper, alpha, 'jet', {
    color: COLORS.ink,
    width: 1.2,
  });

  if (dimmed) {
    g.fillStyle(COLORS.paper, 0.34);
    g.fillRect(x, y, w, h);
  }
}
