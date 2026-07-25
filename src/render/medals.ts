import type Phaser from 'phaser';
import { MEDAL_METALS, type Medal } from '../meta';
import { COLORS } from './theme';

type EarnedMedal = Exclude<Medal, null>;

function starPoints(x: number, y: number, outer: number, inner: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? outer : inner;
    points.push({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius });
  }
  return points;
}

export function drawMetalMedal(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  radius: number,
  medal: EarnedMedal,
  ribbonColor?: number,
): void {
  const metal = MEDAL_METALS[medal];

  if (ribbonColor !== undefined) {
    const ribbonTop = y + radius * 0.35;
    const ribbonBottom = y + radius * 1.65;
    g.fillStyle(ribbonColor, 0.96);
    g.fillPoints(
      [
        { x: x - radius * 0.67, y: ribbonTop },
        { x: x - radius * 0.13, y: ribbonTop },
        { x: x - radius * 0.2, y: ribbonBottom },
        { x: x - radius * 0.47, y: ribbonBottom - radius * 0.22 },
        { x: x - radius * 0.72, y: ribbonBottom },
      ],
      true,
    );
    g.fillPoints(
      [
        { x: x + radius * 0.13, y: ribbonTop },
        { x: x + radius * 0.67, y: ribbonTop },
        { x: x + radius * 0.72, y: ribbonBottom },
        { x: x + radius * 0.47, y: ribbonBottom - radius * 0.22 },
        { x: x + radius * 0.2, y: ribbonBottom },
      ],
      true,
    );
    g.lineStyle(Math.max(1, radius * 0.06), COLORS.ink, 0.22);
    g.lineBetween(x - radius * 0.39, ribbonTop, x - radius * 0.43, ribbonBottom - radius * 0.18);
    g.lineBetween(x + radius * 0.39, ribbonTop, x + radius * 0.43, ribbonBottom - radius * 0.18);
  }

  g.fillStyle(COLORS.ink, 0.16);
  g.fillCircle(x + radius * 0.13, y + radius * 0.16, radius * 1.04);
  g.fillStyle(metal.rim, 1);
  g.fillCircle(x, y, radius);
  g.fillStyle(metal.face, 1);
  g.fillCircle(x, y, radius * 0.86);

  g.fillStyle(metal.highlight, 0.5);
  g.fillEllipse(x - radius * 0.17, y - radius * 0.3, radius * 1.05, radius * 0.34);
  g.lineStyle(Math.max(1.2, radius * 0.075), metal.highlight, 0.82);
  g.strokeCircle(x, y, radius * 0.72);

  const star = starPoints(x, y + radius * 0.03, radius * 0.42, radius * 0.2);
  g.fillStyle(COLORS.ink, 0.13);
  g.fillPoints(star.map((point) => ({ x: point.x + radius * 0.07, y: point.y + radius * 0.08 })), true);
  g.fillStyle(metal.star, 1);
  g.fillPoints(star, true);

  const sparkleX = x - radius * 0.43;
  const sparkleY = y - radius * 0.45;
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(sparkleX, sparkleY, Math.max(1.2, radius * 0.075));
  g.lineStyle(Math.max(1, radius * 0.045), 0xffffff, 0.72);
  g.lineBetween(sparkleX - radius * 0.16, sparkleY, sparkleX + radius * 0.16, sparkleY);
  g.lineBetween(sparkleX, sparkleY - radius * 0.16, sparkleX, sparkleY + radius * 0.16);
}
