import Phaser from 'phaser';
import { drawBackdrop } from '../render/backdrop';
import { setupCamera } from '../render/dpr';
import {
  COLORS,
  drawDashedCircle,
  drawPlaneShape,
  FONT,
  shadowRoundedRect,
  toCss,
} from '../render/theme';
import { WORLD } from '../sim/constants';
import { clamp, lerp } from '../sim/math';
import { markHowToSeen } from '../storage';
import { sound } from '../ui/Sound';

const CARD_W = 340;
const CARD_H = 386;
const GAP = 28;
const CARD_Y = 186;
const X0 = (WORLD.w - (4 * CARD_W + 3 * GAP)) / 2;
const DIAG_Y = CARD_Y + 118; // vertical center of each card's animated diagram

const ACCENTS = [0x3f8fd6, 0x4f9d69, 0xe07b39, 0x2ea394];

export class HowToScene extends Phaser.Scene {
  private animG!: Phaser.GameObjects.Graphics;

  constructor() {
    super('howto');
  }

  create() {
    setupCamera(this);
    drawBackdrop(this);
    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);
    const g = this.add.graphics().setDepth(1);

    this.add
      .text(WORLD.w / 2, 76, 'HOW TO PLAY', {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(8)
      .setDepth(2);
    this.add
      .text(WORLD.w / 2, 130, "you're the tower. nobody lands — or leaves — without your say-so.", {
        fontFamily: FONT,
        fontSize: '18px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const steps: { title: string; lines: string }[] = [
      {
        title: 'SELECT',
        lines:
          'planes arrive with limited fuel.\nclick one, or cycle with S\n(most urgent first). use the\narrow keys to steer it.\n\nsteer beyond the map edge\nand the shift is over.',
      },
      {
        title: 'LAND',
        lines:
          'clear it to a runway: click the\nrunway, press R, or pick one\nwith 1–4. landings need a\nfree gate.\n\nyou can queue several onto\none runway — spacing them\nout is on you.',
      },
      {
        title: 'HOLD',
        lines:
          'no room yet? stack it in a\nholding pattern: click the\ndashed circle, or press H.\n\nheld planes are safe from\ncollisions — but they keep\nburning fuel.',
      },
      {
        title: 'DEPART',
        lines:
          'landed planes unload, board,\nthen wait for takeoff — select\nthem and give them a runway.\n\nleave one waiting too long\nand the flight cancels.',
      },
    ];

    steps.forEach((s, i) => {
      const x = X0 + i * (CARD_W + GAP);
      shadowRoundedRect(g, x, CARD_Y, CARD_W, CARD_H, 18, COLORS.paper, 12);
      g.fillStyle(ACCENTS[i], 1);
      g.fillCircle(x + 40, CARD_Y + 36, 17);
      this.add
        .text(x + 40, CARD_Y + 36, String(i + 1), {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5)
        .setDepth(2);
      this.add
        .text(x + 68, CARD_Y + 27, s.title, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: ink,
        })
        .setLetterSpacing(2)
        .setDepth(2);
      this.add
        .text(x + 28, CARD_Y + 194, s.lines, {
          fontFamily: FONT,
          fontSize: '14.5px',
          color: soft,
          lineSpacing: 5,
        })
        .setDepth(2);

      // static diagram furniture
      const cx = x + CARD_W / 2;
      if (i === 1) {
        g.save();
        g.translateCanvas(cx + 5, DIAG_Y + 27);
        g.fillStyle(COLORS.ink, 0.13);
        g.fillRoundedRect(-90, -12, 180, 24, 8);
        g.restore();
        g.fillStyle(COLORS.ink, 0.92);
        g.fillRoundedRect(cx - 90, DIAG_Y + 15, 180, 24, 8);
        g.fillStyle(COLORS.paper, 0.9);
        for (let k = 0; k < 4; k++) g.fillRect(cx - 84, DIAG_Y + 19.6 + (14.8 / 3) * k - 1.3, 9, 2.6);
        for (let px = cx - 58; px < cx + 66; px += 24) g.fillRect(px, DIAG_Y + 25.6, 12, 2.8);
      }
      if (i === 2) {
        g.fillStyle(COLORS.paper, 0.55);
        g.fillCircle(cx, DIAG_Y, 46);
        drawDashedCircle(g, cx, DIAG_Y, 34, COLORS.ink, 2.5, 0.8, 9, 8);
      }
      if (i === 3) {
        shadowRoundedRect(g, cx - 62, DIAG_Y + 26, 124, 32, 9, ACCENTS[3], 16, COLORS.paper);
        g.fillStyle(COLORS.paper, 0.85);
        g.fillCircle(cx - 34, DIAG_Y + 2, 13);
        g.lineStyle(2, COLORS.ink, 0.5);
        g.strokeCircle(cx - 34, DIAG_Y + 2, 13);
      }
    });

    this.animG = this.add.graphics().setDepth(3);

    this.add
      .text(
        WORLD.w / 2,
        612,
        'two planes touching, a tank running dry, or steering beyond the map ends the shift.',
        { fontFamily: FONT, fontSize: '17px', fontStyle: '500', color: toCss(COLORS.danger) },
      )
      .setOrigin(0.5)
      .setDepth(2);

    // keycap legend
    const keys: { cap: string; label: string; wide?: boolean }[] = [
      { cap: 'S', label: 'select plane' },
      { cap: '↑↓←→', label: 'steer', wide: true },
      { cap: 'R', label: 'clear to runway' },
      { cap: '1-4', label: 'pick a runway', wide: true },
      { cap: 'H', label: 'hold' },
      { cap: 'F', label: 'speed ×1-4' },
      { cap: 'space', label: 'pause', wide: true },
      { cap: 'M', label: 'mute' },
    ];
    let kx = WORLD.w / 2 - 555;
    for (const k of keys) {
      const kw = k.wide ? 58 : 36;
      g.fillStyle(COLORS.ink, 0.14);
      g.fillRoundedRect(kx + 2, 655 + 3, kw, 34, 8);
      g.fillStyle(COLORS.paper, 1);
      g.fillRoundedRect(kx, 655, kw, 34, 8);
      g.lineStyle(1.5, COLORS.ink, 0.4);
      g.strokeRoundedRect(kx, 655, kw, 34, 8);
      this.add
        .text(kx + kw / 2, 672, k.cap, {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: '700',
          color: ink,
        })
        .setOrigin(0.5)
        .setDepth(2);
      kx += kw + 8;
      if (k.label) {
        const lt = this.add
          .text(kx, 672, k.label, { fontFamily: FONT, fontSize: '13.5px', color: soft })
          .setOrigin(0, 0.5)
          .setDepth(2);
        kx += lt.width + 26;
      }
    }

    const btn = { x: WORLD.w / 2 - 110, y: 728, w: 220, h: 54 };
    g.fillStyle(COLORS.ink, 0.14);
    g.fillRoundedRect(btn.x + 3, btn.y + 4, btn.w, btn.h, 14);
    g.fillStyle(0x2ea394, 1);
    g.fillRoundedRect(btn.x, btn.y, btn.w, btn.h, 14);
    const btnText = this.add
      .text(WORLD.w / 2, btn.y + 27, "LET'S FLY", {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: '700',
        color: toCss(COLORS.paper),
      })
      .setOrigin(0.5)
      .setLetterSpacing(2)
      .setDepth(2);
    this.tweens.add({
      targets: btnText,
      scale: 1.06,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const zone = this.add
      .zone(btn.x, btn.y, btn.w, btn.h)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => {
      markHowToSeen();
      sound.confirm();
      this.scene.start('menu');
    });
    this.input.keyboard!.once('keydown', () => {
      markHowToSeen();
      this.scene.start('menu');
    });
  }

  update(time: number) {
    if (!this.animG) return;
    const t = time / 1000;
    const g = this.animG;
    g.clear();
    const center = (i: number) => X0 + i * (CARD_W + GAP) + CARD_W / 2;

    // 1 · SELECT — a plane orbits, selection ring pulsing around it
    {
      const cx = center(0);
      const a = t * 1.25;
      const px = cx + Math.cos(a) * 34;
      const py = DIAG_Y + Math.sin(a) * 20;
      const heading = Math.atan2(Math.cos(a) * 20, -Math.sin(a) * 34) + 0;
      drawPlaneShape(g, px + 6, py + 7, heading, 14, COLORS.ink, 0.14, 'jet');
      drawPlaneShape(g, px, py, heading, 14, COLORS.ink, 1, 'jet');
      const pulse = 0.6 + 0.3 * Math.sin(t * 6);
      g.lineStyle(2.5, COLORS.ink, pulse);
      g.strokeCircle(px, py, 24);
      g.lineStyle(2.5, COLORS.paper, pulse * 0.8);
      g.strokeCircle(px, py, 27);
    }

    // 2 · LAND — a plane glides in, touches down and rolls out, on loop
    {
      const cx = center(1);
      const p = (t % 4.4) / 4.4;
      const px = cx - 125 + 210 * (1 - (1 - p) * (1 - p));
      const py = DIAG_Y + 27 - 42 * Math.max(0, 1 - p * 1.9);
      drawPlaneShape(g, px + 5, py + 6, 0, 12, COLORS.ink, 0.13, 'jet');
      drawPlaneShape(g, px, py, 0, 12, COLORS.ink, 0.95, 'jet');
      if (p > 0.52 && p < 0.66) {
        const e = (p - 0.52) / 0.14;
        g.fillStyle(COLORS.paper, (1 - e) * 0.7);
        g.fillCircle(cx - 20, DIAG_Y + 27, 7 + e * 18);
      }
    }

    // 3 · HOLD — two planes stacked in the same pattern at different radii
    {
      const cx = center(2);
      for (const [dir, r, phase, size] of [
        [1, 34, 0, 11],
        [-1, 20, 2.1, 9],
      ] as const) {
        const a = dir * t * 1.4 + phase;
        const px = cx + Math.cos(a) * r;
        const py = DIAG_Y + Math.sin(a) * r;
        const heading = a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        drawPlaneShape(g, px + 5, py + 6, heading, size, COLORS.ink, 0.13, 'prop');
        drawPlaneShape(g, px, py, heading, size, COLORS.ink, 0.95, 'prop');
      }
    }

    // 4 · DEPART — turnaround ring fills, then the plane rolls away
    {
      const cx = center(3);
      const gx = cx - 34;
      const gy = DIAG_Y + 2;
      const p = (t % 4.6) / 4.6;
      if (p < 0.5) {
        drawPlaneShape(g, gx, gy, -Math.PI / 2, 11, COLORS.paper, 1, 'jet', {
          color: COLORS.ink,
          width: 1.6,
        });
        g.lineStyle(3.5, ACCENTS[3], 0.95);
        g.beginPath();
        g.arc(gx, gy, 19, -Math.PI / 2, -Math.PI / 2 + (p / 0.5) * Math.PI * 2);
        g.strokePath();
      } else {
        const q = clamp((p - 0.5) / 0.5, 0, 1);
        const px = gx + q * q * 175;
        g.lineStyle(2, COLORS.paper, 0.7 * (1 - q));
        g.lineBetween(gx, gy, lerp(gx, px, 0.7), gy);
        drawPlaneShape(g, px + 5, gy + 6 + q * 5, 0, 11, COLORS.ink, 0.13, 'jet');
        drawPlaneShape(g, px, gy, 0, 11, COLORS.paper, 1, 'jet', {
          color: COLORS.ink,
          width: 1.6,
        });
      }
    }
  }
}
