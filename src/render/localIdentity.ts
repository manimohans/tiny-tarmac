import type Phaser from 'phaser';
import type { AirportDef } from '../sim/types';
import { drawEmblem } from './landmarks';
import {
  COLORS,
  longShadowCircle,
  longShadowRect,
  shadowRoundedRect,
} from './theme';

export interface IdentityZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ZONES: Record<string, IdentityZone[]> = {
  queenstown: [
    { x: 180, y: 0, w: 940, h: 180 },
    { x: 1040, y: 130, w: 420, h: 250 },
  ],
  santorini: [
    { x: 90, y: 360, w: 290, h: 420 },
    { x: 1220, y: 350, w: 290, h: 430 },
  ],
  marrakesh: [
    { x: 0, y: 0, w: 1600, h: 150 },
    { x: 60, y: 610, w: 430, h: 300 },
  ],
  manchester: [
    { x: 1040, y: 150, w: 420, h: 240 },
    { x: 0, y: 0, w: 1600, h: 185 },
  ],
  chennai: [
    { x: 1110, y: 90, w: 380, h: 300 },
    { x: 1150, y: 620, w: 330, h: 260 },
  ],
  rio: [
    { x: 1160, y: 80, w: 390, h: 350 },
    { x: 1110, y: 650, w: 390, h: 270 },
  ],
  sydney: [
    { x: 1050, y: 670, w: 450, h: 290 },
    { x: 1080, y: 60, w: 360, h: 190 },
  ],
  tokyo: [
    { x: 1100, y: 20, w: 390, h: 260 },
    { x: 1180, y: 830, w: 420, h: 170 },
  ],
  dubai: [
    { x: 50, y: 300, w: 390, h: 320 },
    { x: 1080, y: 570, w: 430, h: 330 },
  ],
  losangeles: [
    { x: 0, y: 250, w: 320, h: 260 },
    { x: 1160, y: 360, w: 400, h: 260 },
  ],
};

export function localIdentityZones(id: string): IdentityZone[] {
  return (ZONES[id] ?? []).map((zone) => ({ ...zone }));
}

function peak(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  snow = false,
): void {
  g.fillStyle(COLORS.ink, 0.08);
  g.fillTriangle(x - w / 2 + 10, y + 10, x + w / 2 + 10, y + 10, x + 10, y - h + 10);
  g.fillStyle(color, 1);
  g.fillTriangle(x - w / 2, y, x + w / 2, y, x, y - h);
  if (snow) {
    g.fillStyle(COLORS.paper, 0.94);
    g.fillTriangle(x - w * 0.14, y - h * 0.72, x + w * 0.15, y - h * 0.72, x, y - h);
  }
}

function drawRidge(
  g: Phaser.GameObjects.Graphics,
  peaks: readonly [number, number, number, number][],
  color: number,
  snow = false,
): void {
  for (const [x, y, w, h] of peaks) peak(g, x, y, w, h, color, snow);
}

function palm(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  s: number,
  leaf: number,
): void {
  g.lineStyle(Math.max(2, 3 * s), 0x8b6b3f, 0.88);
  g.lineBetween(x, y + 15 * s, x + 2 * s, y - 10 * s);
  g.lineStyle(Math.max(2, 3 * s), leaf, 1);
  for (const angle of [-2.7, -2.2, -1.65, -1.1, -0.55, 0]) {
    g.lineBetween(
      x + 2 * s,
      y - 10 * s,
      x + 2 * s + Math.cos(angle) * 18 * s,
      y - 10 * s + Math.sin(angle) * 11 * s,
    );
  }
}

function sailboat(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  s: number,
  accent: number,
): void {
  g.lineStyle(1.8 * s, COLORS.ink, 0.5);
  g.lineBetween(x, y - 13 * s, x, y + 7 * s);
  g.fillStyle(COLORS.paper, 0.95);
  g.fillTriangle(x - 2 * s, y - 12 * s, x - 2 * s, y + 5 * s, x - 12 * s, y + 5 * s);
  g.fillStyle(accent, 0.9);
  g.fillTriangle(x + 2 * s, y - 8 * s, x + 2 * s, y + 5 * s, x + 9 * s, y + 5 * s);
  g.fillStyle(COLORS.inkSoft, 0.68);
  g.fillRoundedRect(x - 12 * s, y + 6 * s, 22 * s, 4 * s, 2 * s);
}

function house(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  body: number,
  roof: number,
): void {
  longShadowRect(g, x, y, w, h, 9, 0.11);
  g.fillStyle(body, 1);
  g.fillRoundedRect(x, y, w, h, 3);
  g.fillStyle(roof, 1);
  g.fillTriangle(x - 2, y + 2, x + w + 2, y + 2, x + w / 2, y - h * 0.45);
  g.fillStyle(COLORS.ink, 0.18);
  g.fillRoundedRect(x + w * 0.42, y + h * 0.52, w * 0.18, h * 0.48, 1.5);
}

function whiteVillage(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  rows: number,
  accent: number,
): void {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < 4 - Math.min(row, 1); col++) {
      const bx = x + col * 31 + row * 12;
      const by = y + row * 30 + (col % 2) * 5;
      longShadowRect(g, bx, by, 24, 20, 8, 0.09);
      g.fillStyle(COLORS.paper, 1);
      g.fillRoundedRect(bx, by, 24, 20, 4);
      if ((row + col) % 3 === 0) {
        g.fillStyle(accent, 1);
        g.fillCircle(bx + 12, by - 1, 8);
      }
      g.fillStyle(accent, 0.76);
      g.fillRoundedRect(bx + 9, by + 10, 6, 8, 1.5);
    }
  }
}

function brickRow(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  count: number,
  brick: number,
): void {
  for (let i = 0; i < count; i++) {
    const bx = x + i * 35;
    longShadowRect(g, bx, y, 29, 25, 8, 0.1);
    g.fillStyle(brick, 1);
    g.fillRoundedRect(bx, y, 29, 25, 3);
    g.fillStyle(COLORS.paper, 0.72);
    g.fillRect(bx + 6, y + 7, 5, 7);
    g.fillRect(bx + 18, y + 7, 5, 7);
    g.fillStyle(COLORS.ink, 0.26);
    g.fillRect(bx + 12, y + 16, 6, 9);
  }
}

function medinaQuarter(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  wall: number,
  accent: number,
): void {
  g.lineStyle(8, wall, 1);
  g.strokeRoundedRect(x, y, 310, 190, 12);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const bx = x + 22 + col * 54 + (row % 2) * 12;
      const by = y + 20 + row * 49;
      longShadowRect(g, bx, by, 38, 31, 9, 0.1);
      g.fillStyle((row + col) % 3 === 0 ? accent : wall, 1);
      g.fillRoundedRect(bx, by, 38, 31, 4);
      g.fillStyle(COLORS.paper, 0.22);
      g.fillRoundedRect(bx + 8, by + 8, 22, 14, 3);
    }
  }
  g.fillStyle(0x6aaea1, 0.95);
  g.fillRoundedRect(x + 116, y + 65, 76, 44, 8);
}

function roadBridge(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  length: number,
): void {
  g.lineStyle(22, COLORS.ink, 0.12);
  g.lineBetween(x + 8, y - length / 2 + 8, x + 8, y + length / 2 + 8);
  g.lineStyle(16, COLORS.road, 1);
  g.lineBetween(x, y - length / 2, x, y + length / 2);
  g.lineStyle(2, COLORS.paper, 0.75);
  for (let py = y - length / 2 + 8; py < y + length / 2; py += 18) {
    g.lineBetween(x, py, x, Math.min(py + 9, y + length / 2));
  }
  g.lineStyle(2, COLORS.ink, 0.46);
  g.lineBetween(x - 10, y - length / 2, x - 10, y + length / 2);
  g.lineBetween(x + 10, y - length / 2, x + 10, y + length / 2);
}

function causeway(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y: number,
  x2: number,
): void {
  g.lineStyle(25, COLORS.ink, 0.12);
  g.lineBetween(x1 + 9, y + 9, x2 + 9, y + 9);
  g.lineStyle(18, COLORS.road, 1);
  g.lineBetween(x1, y, x2, y);
  g.lineStyle(2, COLORS.paper, 0.82);
  for (let x = x1 + 10; x < x2; x += 28) {
    g.lineBetween(x, y, Math.min(x + 14, x2), y);
  }
  g.lineStyle(2, COLORS.ink, 0.44);
  g.lineBetween(x1, y - 11, x2, y - 11);
  g.lineBetween(x1, y + 11, x2, y + 11);
}

function harbourBridge(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  g.lineStyle(7, COLORS.inkSoft, 0.9);
  g.beginPath();
  g.arc(x, y, w / 2, Math.PI, Math.PI * 2, false);
  g.strokePath();
  g.lineStyle(3, COLORS.inkSoft, 0.75);
  g.lineBetween(x - w / 2 - 18, y, x + w / 2 + 18, y);
  for (let i = -3; i <= 3; i++) {
    const bx = x + (i * w) / 8;
    const top = y - Math.sqrt(Math.max(0, (w / 2) ** 2 - (bx - x) ** 2));
    g.lineBetween(bx, top, bx, y);
  }
  g.fillStyle(COLORS.inkSoft, 0.9);
  g.fillRect(x - w / 2 - 19, y - h * 0.7, 14, h * 0.7);
  g.fillRect(x + w / 2 + 5, y - h * 0.7, 14, h * 0.7);
}

function skyline(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  heights: readonly number[],
  color: number,
  accent: number,
): void {
  heights.forEach((height, index) => {
    const bx = x + index * 24;
    longShadowRect(g, bx, y - height, 18, height, 8, 0.09);
    g.fillStyle(index % 4 === 2 ? accent : color, 0.95);
    g.fillRoundedRect(bx, y - height, 18, height, 3);
    g.fillStyle(COLORS.paper, 0.66);
    for (let wy = y - height + 8; wy < y - 5; wy += 12) {
      g.fillRect(bx + 6, wy, 3, 4);
      g.fillRect(bx + 12, wy, 3, 4);
    }
  });
}

function dune(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, color: number): void {
  g.fillStyle(COLORS.ink, 0.05);
  g.fillEllipse(x + 10, y + 9, w, w * 0.28);
  g.fillStyle(color, 1);
  g.fillEllipse(x, y, w, w * 0.28);
  g.lineStyle(2, COLORS.paper, 0.38);
  g.beginPath();
  g.arc(x - w * 0.08, y - w * 0.01, w * 0.29, 0.12, Math.PI - 0.25, false);
  g.strokePath();
}

function terminalDome(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  color: number,
): void {
  longShadowCircle(g, x, y, 12, 8, 0.11);
  g.fillStyle(color, 1);
  g.fillCircle(x, y, 12);
  g.fillStyle(COLORS.paper, 1);
  g.fillRect(x - 13, y, 26, 12);
}

export function drawLocalGeography(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
): void {
  switch (def.id) {
    case 'queenstown':
      drawRidge(
        g,
        [
          [270, 150, 180, 92],
          [455, 150, 220, 118],
          [675, 150, 230, 132],
          [890, 150, 205, 106],
        ],
        0xa0a6b7,
        true,
      );
      g.fillStyle(def.theme.sand, 1);
      g.fillCircle(1180, 920, 145);
      g.fillCircle(1360, 910, 130);
      g.fillStyle(def.theme.water, 1);
      g.fillCircle(1210, 947, 112);
      g.fillCircle(1385, 946, 101);
      sailboat(g, 1160, 925, 1, def.accent);
      sailboat(g, 1430, 930, 0.82, def.accent);
      break;
    case 'santorini':
      g.fillStyle(0xd6c7a9, 1);
      for (const [x, y, r] of [
        [130, 460, 94],
        [185, 565, 116],
        [230, 690, 105],
        [1460, 470, 92],
        [1408, 585, 116],
        [1365, 710, 106],
      ] as const) {
        g.fillCircle(x, y, r);
      }
      g.fillStyle(def.theme.land, 1);
      for (const [x, y, r] of [
        [170, 450, 65],
        [225, 565, 82],
        [268, 680, 75],
        [1420, 460, 65],
        [1367, 575, 82],
        [1320, 690, 76],
      ] as const) {
        g.fillCircle(x, y, r);
      }
      sailboat(g, 82, 760, 0.8, def.accent);
      sailboat(g, 1510, 610, 0.8, def.accent);
      break;
    case 'marrakesh':
      drawRidge(
        g,
        [
          [145, 138, 220, 82],
          [360, 138, 250, 106],
          [610, 138, 270, 124],
          [865, 138, 245, 96],
          [1090, 138, 255, 112],
          [1340, 138, 260, 118],
        ],
        0xaaa4ad,
        true,
      );
      break;
    case 'manchester':
      g.fillStyle(0x92ad91, 1);
      for (let x = 1080; x < 1640; x += 85) g.fillCircle(x, 25 + ((x / 85) % 2) * 18, 92);
      roadBridge(g, 510, def.river?.y ?? 115, 150);
      roadBridge(g, 1120, def.river?.y ?? 115, 150);
      g.fillStyle(0xb5563f, 0.94);
      g.fillRoundedRect(860, 92, 42, 18, 6);
      g.fillStyle(COLORS.paper, 0.72);
      g.fillRect(872, 98, 8, 5);
      g.fillRect(885, 98, 8, 5);
      break;
    case 'chennai':
      g.lineStyle(19, COLORS.ink, 0.08);
      g.lineBetween(1431, 120, 1431, 890);
      g.lineStyle(13, COLORS.road, 0.95);
      g.lineBetween(1424, 120, 1424, 890);
      g.lineStyle(2, COLORS.paper, 0.8);
      for (let y = 130; y < 890; y += 28) g.lineBetween(1424, y, 1424, y + 14);
      for (let y = 170; y < 870; y += 74) palm(g, 1388, y, 0.85, def.theme.tree);
      break;
    case 'rio':
      g.fillStyle(COLORS.ink, 0.08);
      g.fillEllipse(1380, 255, 176, 272);
      g.fillEllipse(1500, 350, 138, 218);
      g.fillStyle(0x82967e, 1);
      g.fillEllipse(1365, 240, 170, 266);
      g.fillStyle(0x95a58e, 1);
      g.fillEllipse(1485, 335, 132, 212);
      g.fillStyle(def.theme.sand, 1);
      g.fillCircle(1250, 934, 155);
      g.fillCircle(1450, 920, 140);
      g.fillStyle(def.theme.water, 1);
      g.fillCircle(1285, 966, 125);
      g.fillCircle(1470, 960, 112);
      sailboat(g, 1320, 922, 0.9, def.accent);
      break;
    case 'sydney':
      g.fillStyle(def.theme.sand, 1);
      g.fillEllipse(1280, 903, 430, 160);
      g.fillStyle(def.theme.water, 1);
      g.fillEllipse(1300, 934, 382, 132);
      harbourBridge(g, 1370, 790, 180, 105);
      sailboat(g, 1125, 905, 0.8, def.accent);
      sailboat(g, 1435, 900, 0.72, def.accent);
      break;
    case 'tokyo':
      g.fillStyle(def.theme.sand, 1);
      g.fillRect(1130, 925, 470, 75);
      g.fillCircle(1180, 938, 72);
      g.fillStyle(def.theme.water, 1);
      g.fillRect(1160, 948, 440, 52);
      g.fillCircle(1200, 964, 54);
      causeway(g, 1220, 915, 1600);
      peak(g, 1320, 150, 220, 132, 0x9fa9b7, true);
      break;
    case 'dubai':
      dune(g, 155, 405, 230, 0xe6c987);
      dune(g, 310, 500, 250, 0xdfbf74);
      dune(g, 120, 590, 190, 0xeacb86);
      break;
    case 'losangeles':
      g.fillStyle(def.theme.sand, 1);
      g.fillRoundedRect(40, 300, 205, 82, 34);
      g.fillStyle(0xb78a56, 1);
      g.fillRoundedRect(40, 327, 185, 19, 5);
      g.fillRect(70, 340, 9, 55);
      g.fillRect(180, 340, 9, 55);
      g.fillStyle(COLORS.paper, 0.78);
      for (let x = 55; x < 218; x += 22) g.fillCircle(x, 336, 3);
      break;
    default:
      break;
  }
}

export function drawLocalArchitecture(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
): void {
  switch (def.id) {
    case 'queenstown':
      house(g, 1120, 285, 32, 25, 0xf3efe6, 0x6d7a4f);
      house(g, 1165, 305, 34, 27, 0xf3efe6, 0x8a4a33);
      house(g, 1214, 288, 31, 24, 0xf3efe6, 0x6d7a4f);
      house(g, 1375, 310, 34, 27, 0xf3efe6, 0x8a4a33);
      break;
    case 'santorini':
      whiteVillage(g, 115, 485, 3, def.accent);
      whiteVillage(g, 1280, 475, 3, def.accent);
      break;
    case 'marrakesh':
      medinaQuarter(g, 95, 650, 0xc8764f, 0xe3a15b);
      for (const [x, y] of [
        [80, 620],
        [430, 670],
        [120, 890],
        [445, 875],
      ] as const) {
        palm(g, x, y, 1, def.theme.tree);
      }
      break;
    case 'manchester':
      brickRow(g, 1090, 230, 8, 0xa85143);
      brickRow(g, 1130, 272, 7, 0xb55b4d);
      g.fillStyle(0x8d4a3d, 1);
      g.fillRect(1110, 170, 18, 70);
      g.fillRect(1340, 190, 15, 50);
      g.fillStyle(COLORS.inkSoft, 0.38);
      g.fillCircle(1118, 157, 16);
      g.fillCircle(1134, 145, 12);
      break;
    case 'chennai':
      drawEmblem(g, 'chennai', 1180, 185, 1.05, 0.9);
      drawEmblem(g, 'chennai', 1320, 255, 0.82, 0.82);
      drawEmblem(g, 'chennai', 1210, 720, 0.72, 0.75);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          house(
            g,
            1235 + col * 46,
            665 + row * 48,
            32,
            25,
            def.theme.houses[(row + col) % def.theme.houses.length],
            0xc55f3e,
          );
        }
      }
      break;
    case 'rio':
      skyline(g, 1170, 820, [44, 63, 52, 78, 40, 66, 48, 72], 0xf3efe6, 0xe6a23c);
      g.lineStyle(2.5, COLORS.ink, 0.45);
      g.lineBetween(1260, 215, 1440, 180);
      g.fillStyle(0xd6453f, 1);
      g.fillRoundedRect(1330, 188, 14, 10, 3);
      g.fillRoundedRect(1400, 174, 14, 10, 3);
      for (const [x, y] of [
        [1150, 855],
        [1230, 870],
        [1450, 840],
      ] as const) {
        palm(g, x, y, 0.85, def.theme.tree);
      }
      break;
    case 'sydney':
      skyline(g, 1120, 225, [35, 58, 42, 75, 54, 90, 48, 66, 40, 59], 0xb4b7b4, def.accent);
      break;
    case 'tokyo':
      skyline(g, 1150, 250, [42, 68, 51, 83, 60, 98, 52, 72, 45, 64], 0xaeb4b7, def.accent);
      g.fillStyle(def.accent, 1);
      g.fillTriangle(1370, 245, 1392, 245, 1381, 168);
      g.fillRect(1377, 202, 8, 56);
      break;
    case 'dubai':
      skyline(g, 1140, 785, [52, 78, 64, 110, 72, 158, 84, 118, 68, 90, 58], 0xb8c0c8, def.accent);
      g.lineStyle(3, def.theme.tree, 0.82);
      for (let x = 1080; x < 1450; x += 58) palm(g, x, 835, 0.9, def.theme.tree);
      break;
    case 'losangeles':
      skyline(g, 1190, 555, [35, 56, 44, 76, 51, 92, 58, 68, 41, 60], 0xb7b4ae, def.accent);
      for (const [x, y] of [
        [270, 320],
        [285, 390],
        [250, 445],
      ] as const) {
        palm(g, x, y, 1, def.theme.tree);
      }
      break;
    default:
      break;
  }
}

export function drawLocalAirportIdentity(
  g: Phaser.GameObjects.Graphics,
  def: AirportDef,
): void {
  switch (def.id) {
    case 'santorini':
      terminalDome(g, 706, 777, def.accent);
      terminalDome(g, 800, 777, def.accent);
      terminalDome(g, 894, 777, def.accent);
      break;
    case 'marrakesh':
      g.lineStyle(5, 0xc75b46, 0.92);
      for (const x of [700, 800, 900]) {
        g.beginPath();
        g.arc(x, 668, 18, Math.PI, Math.PI * 2, false);
        g.strokePath();
      }
      break;
    case 'manchester':
      g.fillStyle(0xa85143, 1);
      for (let x = 640; x <= 960; x += 40) g.fillTriangle(x, 868, x + 36, 868, x + 18, 852);
      break;
    case 'chennai':
      g.fillStyle(0xe07b39, 0.94);
      for (let x = 640; x <= 960; x += 64) g.fillTriangle(x, 868, x + 42, 868, x + 21, 842);
      break;
    case 'sydney':
      g.fillStyle(def.accent, 0.9);
      g.fillRoundedRect(610, 874, 380, 8, 4);
      break;
    case 'tokyo':
      g.fillStyle(def.accent, 0.9);
      g.fillRoundedRect(500, 870, 520, 8, 4);
      for (let x = 520; x < 1010; x += 28) {
        g.fillStyle(COLORS.paper, 0.9);
        g.fillCircle(x, 874, 2.5);
      }
      break;
    case 'dubai':
      shadowRoundedRect(g, 430, 862, 620, 34, 15, 0x55a6a2, 17);
      g.fillStyle(0xd4b12f, 0.95);
      for (let x = 465; x < 1030; x += 70) g.fillCircle(x, 879, 4);
      break;
    case 'losangeles':
      g.lineStyle(8, 0xd8d4c8, 1);
      g.beginPath();
      g.arc(800, 578, 46, Math.PI, Math.PI * 2, false);
      g.strokePath();
      g.lineBetween(754, 578, 730, 605);
      g.lineBetween(846, 578, 870, 605);
      g.fillStyle(def.accent, 1);
      g.fillRoundedRect(782, 559, 36, 15, 7);
      break;
    default:
      break;
  }
}
