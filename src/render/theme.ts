import type Phaser from 'phaser';

export const COLORS = {
  bg: 0xf4efe3, // menu / UI background
  ink: 0x33302b,
  inkSoft: 0x8a8478,
  paper: 0xfffdf7,
  danger: 0xd6453f,
  warn: 0xe58f2a,
  good: 0x4f9d69,
  concrete: 0xe3ddd0,
  road: 0xf6f1e6,
};

export const FONT = 'Rubik, "Avenir Next", system-ui, sans-serif';

export const SHADOW_ALPHA = 0.14;

export function toCss(c: number): string {
  return '#' + c.toString(16).padStart(6, '0');
}

export function drawDashedCircle(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  r: number,
  color: number,
  width = 2,
  alpha = 1,
  dash = 8,
  gap = 7,
): void {
  g.lineStyle(width, color, alpha);
  const circ = Math.PI * 2 * r;
  const n = Math.max(6, Math.floor(circ / (dash + gap)));
  const dashA = (dash / circ) * Math.PI * 2;
  const stepA = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(x, y, r, i * stepA, i * stepA + dashA);
    g.strokePath();
  }
}

/** Mini-Motorways-style flat diagonal shadow: the rect projected along (+len, +len). */
export function longShadowRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  alpha = SHADOW_ALPHA,
): void {
  g.fillStyle(COLORS.ink, alpha);
  g.fillPoints(
    [
      { x, y },
      { x: x + w, y },
      { x: x + w + len, y: y + len },
      { x: x + w + len, y: y + h + len },
      { x: x + len, y: y + h + len },
      { x, y: y + h },
    ],
    true,
  );
}

/** Flat diagonal capsule shadow for a circle. */
export function longShadowCircle(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  r: number,
  len: number,
  alpha = SHADOW_ALPHA,
): void {
  const k = r * 0.7071;
  g.fillStyle(COLORS.ink, alpha);
  g.fillCircle(x + len, y + len, r);
  g.fillPoints(
    [
      { x: x - k, y: y + k },
      { x: x + k, y: y - k },
      { x: x + len + k, y: y + len - k },
      { x: x + len - k, y: y + len + k },
    ],
    true,
  );
  g.fillCircle(x, y, r);
}

/** Rounded rect with long diagonal shadow and optional white outline. */
export function shadowRoundedRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: number,
  len = Math.min(40, Math.max(w, h) * 0.4),
  outline?: number,
): void {
  longShadowRect(g, x + 2, y + 2, w - 4, h - 4, len);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, r);
  if (outline !== undefined) {
    g.lineStyle(3, outline, 1);
    g.strokeRoundedRect(x, y, w, h, r);
  }
}

export type PlaneKind = 'jet' | 'prop';

// Top-down silhouettes, nose pointing +x, symmetric about y = 0, unit ~= plane "size".
const JET: ReadonlyArray<readonly [number, number]> = [
  [1.05, 0],
  [0.88, 0.09],
  [0.42, 0.13],
  [0.3, 0.15],
  [-0.28, 0.92],
  [-0.47, 0.92],
  [-0.14, 0.17],
  [-0.6, 0.12],
  [-0.85, 0.44],
  [-1.0, 0.44],
  [-0.88, 0.1],
  [-1.0, 0.07],
  [-1.0, -0.07],
  [-0.88, -0.1],
  [-1.0, -0.44],
  [-0.85, -0.44],
  [-0.6, -0.12],
  [-0.14, -0.17],
  [-0.47, -0.92],
  [-0.28, -0.92],
  [0.3, -0.15],
  [0.42, -0.13],
  [0.88, -0.09],
];

const PROP: ReadonlyArray<readonly [number, number]> = [
  [0.95, 0],
  [0.8, 0.09],
  [0.35, 0.12],
  [0.24, 0.13],
  [0.1, 0.85],
  [-0.1, 0.85],
  [-0.12, 0.14],
  [-0.6, 0.1],
  [-0.78, 0.36],
  [-0.92, 0.36],
  [-0.84, 0.08],
  [-0.95, 0.05],
  [-0.95, -0.05],
  [-0.84, -0.08],
  [-0.92, -0.36],
  [-0.78, -0.36],
  [-0.6, -0.1],
  [-0.12, -0.14],
  [-0.1, -0.85],
  [0.1, -0.85],
  [0.24, -0.13],
  [0.35, -0.12],
  [0.8, -0.09],
];

export function planeShapePoints(
  x: number,
  y: number,
  heading: number,
  size: number,
  kind: PlaneKind,
  squash = 1,
): { x: number; y: number }[] {
  const shape = kind === 'jet' ? JET : PROP;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  return shape.map(([px, py]) => ({
    x: x + (px * cos - py * squash * sin) * size,
    y: y + (px * sin + py * squash * cos) * size,
  }));
}

export function drawPlaneShape(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  heading: number,
  size: number,
  fill: number,
  alpha: number,
  kind: PlaneKind,
  stroke?: { color: number; width: number },
  squash = 1,
): void {
  const pts = planeShapePoints(x, y, heading, size, kind, squash);
  g.fillStyle(fill, alpha);
  g.fillPoints(pts, true);
  if (stroke) {
    g.lineStyle(stroke.width, stroke.color, alpha);
    g.strokePoints(pts, true, true);
  }
}
