import type Phaser from 'phaser';

export const COLORS = {
  bg: 0xf4efe3,
  ink: 0x33302b,
  inkSoft: 0x8a8478,
  paper: 0xfffdf7,
  danger: 0xd6453f,
  warn: 0xe58f2a,
  good: 0x4f9d69,
};

export const FONT = 'Rubik, "Avenir Next", system-ui, sans-serif';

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

const DART_SHAPE: ReadonlyArray<readonly [number, number]> = [
  [1.1, 0],
  [-0.78, -0.66],
  [-0.45, 0],
  [-0.78, 0.66],
];

export function drawDart(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  heading: number,
  size: number,
  color: number,
  alpha = 1,
): void {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const pts = DART_SHAPE.map(([px, py]) => ({
    x: x + (px * cos - py * sin) * size,
    y: y + (px * sin + py * cos) * size,
  }));
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}
