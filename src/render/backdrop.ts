import type Phaser from 'phaser';
import { WORLD } from '../sim/constants';
import { COLORS, longShadowCircle } from './theme';

const W = WORLD.w;
const H = WORLD.h;

/** Soft map-like backdrop shared by the menu and tutorial screens. */
export function drawBackdrop(scene: Phaser.Scene): void {
  const g = scene.add.graphics().setDepth(0);

  g.fillGradientStyle(0xf6f1e5, 0xf6f1e5, 0xeee7d2, 0xeee7d2, 1);
  g.fillRect(0, 0, W, H);

  // soft land patches in the corners
  g.fillStyle(0xe9e1cb, 0.6);
  g.fillCircle(90, 80, 190);
  g.fillCircle(300, -40, 160);
  g.fillCircle(-60, 320, 150);
  g.fillStyle(0xdfe8da, 0.55);
  g.fillCircle(1520, 180, 170);
  g.fillCircle(1650, 380, 190);
  g.fillStyle(0xe9e1cb, 0.5);
  g.fillCircle(120, 960, 170);
  g.fillCircle(340, 1050, 150);

  // a bay in the bottom-right corner
  g.fillStyle(0xeadfba, 0.85);
  g.fillCircle(1560, 940, 190);
  g.fillCircle(1380, 1030, 150);
  g.fillStyle(0xa9cfdd, 0.8);
  g.fillCircle(1600, 980, 165);
  g.fillCircle(1430, 1060, 130);

  // grid paper
  g.lineStyle(1, COLORS.ink, 0.04);
  for (let x = 100; x < W; x += 100) g.lineBetween(x, 0, x, H);
  for (let y = 100; y < H; y += 100) g.lineBetween(0, y, W, y);

  // a few trees
  const trees: [number, number, number][] = [
    [180, 210, 8],
    [205, 228, 6],
    [1490, 300, 8],
    [1515, 285, 6],
    [90, 890, 7],
    [1360, 930, 7],
    [250, 940, 6],
  ];
  for (const [tx, ty, r] of trees) {
    longShadowCircle(g, tx, ty, r, 6, 0.1);
    g.fillStyle(0x6a8f68, 0.85);
    g.fillCircle(tx, ty, r);
  }
}
