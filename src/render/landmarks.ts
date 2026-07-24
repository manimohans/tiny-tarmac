import type Phaser from 'phaser';
import { COLORS } from './theme';

/**
 * Per-city landmark emblem, drawn procedurally in the Mini-Motorways style.
 * Used small on menu cards and larger on the map itself.
 * Shapes live in a ~90x80 box centered on (x, y); s scales, alpha dims (locked cards).
 */
export function drawEmblem(
  g: Phaser.GameObjects.Graphics,
  id: string,
  x: number,
  y: number,
  s = 1,
  alpha = 1,
): void {
  const f = (color: number, a = 1) => g.fillStyle(color, a * alpha);
  const l = (width: number, color: number, a = 1) => g.lineStyle(width * s, color, a * alpha);
  const px = (dx: number) => x + dx * s;
  const py = (dy: number) => y + dy * s;
  const tri = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
    g.fillTriangle(px(ax), py(ay), px(bx), py(by), px(cx), py(cy));
  const rect = (rx: number, ry: number, w: number, h: number, r = 0) =>
    r > 0
      ? g.fillRoundedRect(px(rx), py(ry), w * s, h * s, r * s)
      : g.fillRect(px(rx), py(ry), w * s, h * s);
  const circ = (cx: number, cy: number, r: number) => g.fillCircle(px(cx), py(cy), r * s);

  switch (id) {
    case 'queenstown': {
      // The Remarkables: three snow-capped peaks
      f(0x8d94a6);
      tri(-40, 22, -8, 22, -24, -14);
      tri(-14, 22, 22, 22, 4, -26);
      tri(12, 22, 42, 22, 27, -6);
      f(COLORS.paper);
      tri(-28, -6, -20, -6, -24, -14);
      tri(-1, -16, 9, -16, 4, -26);
      tri(23, 1, 31, 1, 27, -6);
      break;
    }
    case 'santorini': {
      // white cubes with blue domes on the caldera edge
      f(COLORS.paper);
      rect(-32, -4, 26, 24, 3);
      rect(-2, 2, 24, 18, 3);
      f(0x3f8fd6);
      circ(-19, -6, 10);
      circ(10, 0, 8);
      f(0x3f8fd6, 0.8);
      rect(-22, 6, 6, 9, 1.5);
      rect(7, 9, 5, 8, 1.5);
      break;
    }
    case 'marrakesh': {
      // Koutoubia minaret and a palm
      f(0xc75b46);
      rect(-22, -34, 17, 54, 2);
      rect(-25, -40, 23, 8, 2);
      f(COLORS.paper, 0.9);
      rect(-17, -24, 7, 9, 1.5);
      rect(-17, -8, 7, 9, 1.5);
      l(2.5, 0x6d7a4f);
      g.lineBetween(px(22), py(20), px(22), py(-6));
      for (const [dx, dy] of [
        [-12, -14],
        [12, -14],
        [-10, -4],
        [10, -4],
      ] as const) {
        g.lineBetween(px(22), py(-6), px(22 + dx), py(-6 + dy));
      }
      break;
    }
    case 'manchester': {
      // red-brick mill with chimneys and smoke
      f(0xb5563f);
      rect(-34, 0, 46, 22, 3);
      rect(-28, -24, 8, 26);
      rect(-12, -18, 8, 20);
      f(COLORS.paper, 0.85);
      rect(-27, 6, 6, 6, 1);
      rect(-16, 6, 6, 6, 1);
      rect(-5, 6, 6, 6, 1);
      f(COLORS.inkSoft, 0.7);
      circ(-24, -32, 5);
      circ(-17, -39, 4);
      circ(-8, -26, 4);
      break;
    }
    case 'chennai': {
      // temple gopuram tiers
      f(0xe07b39);
      g.fillPoints(
        [
          { x: px(-27), y: py(24) },
          { x: px(27), y: py(24) },
          { x: px(20), y: py(8) },
          { x: px(-20), y: py(8) },
        ],
        true,
      );
      f(0xc75b46);
      g.fillPoints(
        [
          { x: px(-18), y: py(8) },
          { x: px(18), y: py(8) },
          { x: px(12), y: py(-10) },
          { x: px(-12), y: py(-10) },
        ],
        true,
      );
      f(0xe07b39);
      g.fillPoints(
        [
          { x: px(-10), y: py(-10) },
          { x: px(10), y: py(-10) },
          { x: px(6), y: py(-25) },
          { x: px(-6), y: py(-25) },
        ],
        true,
      );
      f(COLORS.paper);
      rect(-4, -32, 8, 7, 2);
      f(0x8a4a33);
      rect(-4, 14, 8, 10, 2);
      break;
    }
    case 'rio': {
      // Sugarloaf with the cable car
      f(0x9aae90);
      circ(-15, 6, 20);
      rect(-35, 6, 40, 18);
      f(0x8d94a6);
      circ(18, -2, 15);
      rect(3, -2, 30, 26);
      l(1.8, COLORS.ink, 0.55);
      g.lineBetween(px(-15), py(-12), px(18), py(-16));
      f(0xd6453f);
      rect(-2, -17, 7, 5, 1.5);
      break;
    }
    case 'sydney': {
      // Opera House sails
      f(COLORS.inkSoft, 0.55);
      rect(-36, 16, 68, 5, 2);
      f(COLORS.paper);
      tri(-30, 16, -6, 16, -13, -18);
      tri(-12, 16, 12, 16, 3, -26);
      tri(8, 16, 28, 16, 18, -12);
      l(1.5, COLORS.ink, 0.35);
      g.lineBetween(px(-13), py(-18), px(-6), py(16));
      g.lineBetween(px(3), py(-26), px(12), py(16));
      g.lineBetween(px(18), py(-12), px(28), py(16));
      break;
    }
    case 'tokyo': {
      // torii gate
      f(0xd6453f);
      rect(-30, -24, 60, 7, 2);
      rect(-23, -12, 46, 5, 1.5);
      rect(-22, -24, 7, 46);
      rect(15, -24, 7, 46);
      rect(-3, -12, 6, 12);
      break;
    }
    case 'dubai': {
      // Burj Khalifa
      f(0xb8c0c8);
      g.fillPoints(
        [
          { x: px(-14), y: py(30) },
          { x: px(14), y: py(30) },
          { x: px(8), y: py(-6) },
          { x: px(-8), y: py(-6) },
        ],
        true,
      );
      g.fillPoints(
        [
          { x: px(-8), y: py(-6) },
          { x: px(8), y: py(-6) },
          { x: px(4), y: py(-24) },
          { x: px(-4), y: py(-24) },
        ],
        true,
      );
      l(2, 0xb8c0c8);
      g.lineBetween(px(0), py(-24), px(0), py(-42));
      f(COLORS.paper, 0.6);
      rect(-6, 6, 12, 3, 1);
      rect(-5, 14, 10, 3, 1);
      break;
    }
    case 'losangeles': {
      // Santa Monica ferris wheel
      l(2.2, COLORS.ink, 0.75);
      g.strokeCircle(px(0), py(-6), 22 * s);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.lineBetween(px(0), py(-6), px(Math.cos(a) * 22), py(-6 + Math.sin(a) * 22));
      }
      g.lineBetween(px(0), py(-6), px(-14), py(26));
      g.lineBetween(px(0), py(-6), px(14), py(26));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        f([0xd6453f, 0x3a86c8, 0xe6a23c][i % 3]);
        circ(Math.cos(a) * 22, -6 + Math.sin(a) * 22, 4);
      }
      break;
    }
    default:
      break;
  }
}
