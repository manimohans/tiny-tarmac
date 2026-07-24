import Phaser from 'phaser';
import {
  COLORS,
  drawDashedCircle,
  drawPlaneShape,
  FONT,
  shadowRoundedRect,
  toCss,
} from '../render/theme';
import { WORLD } from '../sim/constants';
import { markHowToSeen } from '../storage';
import { sound } from '../ui/Sound';

const CARD_W = 340;
const CARD_H = 400;
const GAP = 28;

export class HowToScene extends Phaser.Scene {
  private btn!: { x: number; y: number; w: number; h: number };

  constructor() {
    super('howto');
  }

  create() {
    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);
    const g = this.add.graphics();
    g.fillStyle(COLORS.bg, 1);
    g.fillRect(0, 0, WORLD.w, WORLD.h);

    this.add
      .text(WORLD.w / 2, 84, 'HOW TO PLAY', {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(8);
    this.add
      .text(WORLD.w / 2, 138, "you're the tower. nobody lands — or leaves — without your say-so.", {
        fontFamily: FONT,
        fontSize: '18px',
        color: soft,
      })
      .setOrigin(0.5);

    const steps: { title: string; lines: string; draw: (cx: number, cy: number) => void }[] = [
      {
        title: '1 · SELECT',
        lines:
          'planes arrive with limited fuel.\nclick one, or cycle with ← →\n(most urgent first).\n\nuncommanded arrivals circle\nthe airfield — and can hit\neach other out there.',
        draw: (cx, cy) => {
          drawPlaneShape(g, cx + 8, cy + 9, -0.5, 16, COLORS.ink, 0.14, 'jet');
          drawPlaneShape(g, cx, cy, -0.5, 16, COLORS.ink, 1, 'jet');
          g.lineStyle(2.5, COLORS.ink, 0.9);
          g.strokeCircle(cx, cy, 30);
          g.lineStyle(2.5, COLORS.paper, 0.8);
          g.strokeCircle(cx, cy, 34);
        },
      },
      {
        title: '2 · LAND',
        lines:
          'clear it to a runway: click the\nrunway, press R, or pick one\nwith 1–4.\n\na landing needs a free gate —\nfull terminal means nobody\nnew gets down.',
        draw: (cx, cy) => {
          g.save();
          g.translateCanvas(cx + 6, cy + 7);
          g.fillStyle(COLORS.ink, 0.14);
          g.fillRoundedRect(-90, -13, 180, 26, 9);
          g.restore();
          g.fillStyle(COLORS.ink, 0.92);
          g.fillRoundedRect(cx - 90, cy - 13, 180, 26, 9);
          g.fillStyle(COLORS.paper, 0.9);
          for (let k = 0; k < 4; k++) g.fillRect(cx - 84, cy - 8 + (16 / 3) * k - 1.4, 9, 2.8);
          for (let x = cx - 56; x < cx + 66; x += 24) g.fillRect(x, cy - 1.5, 12, 3);
        },
      },
      {
        title: '3 · HOLD',
        lines:
          'no room yet? stack it in a\nholding pattern: click the\ndashed circle, or press H.\n\nheld planes are safe from\ncollisions — but they keep\nburning fuel.',
        draw: (cx, cy) => {
          g.fillStyle(COLORS.paper, 0.5);
          g.fillCircle(cx, cy, 44);
          drawDashedCircle(g, cx, cy, 34, COLORS.ink, 2.5, 0.8, 9, 8);
          drawPlaneShape(g, cx + 30, cy - 6, -1.4, 11, COLORS.ink, 1, 'prop');
        },
      },
      {
        title: '4 · DEPART',
        lines:
          'landed planes unload, board,\nthen wait for takeoff — select\nthem and give them a runway.\n\nleave one waiting too long\nand the flight cancels.',
        draw: (cx, cy) => {
          shadowRoundedRect(g, cx - 60, cy + 8, 120, 34, 9, 0x2ea394, 18, COLORS.paper);
          g.fillStyle(COLORS.paper, 0.85);
          g.fillCircle(cx, cy - 12, 13);
          g.lineStyle(2, COLORS.ink, 0.5);
          g.strokeCircle(cx, cy - 12, 13);
          drawPlaneShape(g, cx, cy - 12, -Math.PI / 2, 12, COLORS.paper, 1, 'jet', {
            color: COLORS.ink,
            width: 1.6,
          });
        },
      },
    ];

    const x0 = (WORLD.w - (4 * CARD_W + 3 * GAP)) / 2;
    steps.forEach((s, i) => {
      const x = x0 + i * (CARD_W + GAP);
      const y = 196;
      shadowRoundedRect(g, x, y, CARD_W, CARD_H, 18, COLORS.paper, 12);
      this.add
        .text(x + 26, y + 24, s.title, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: ink,
        })
        .setLetterSpacing(2);
      s.draw(x + CARD_W / 2, y + 116);
      this.add.text(x + 26, y + 196, s.lines, {
        fontFamily: FONT,
        fontSize: '14.5px',
        color: soft,
        lineSpacing: 5,
      });
    });

    this.add
      .text(
        WORLD.w / 2,
        652,
        'two planes touching — or a tank running dry — ends the shift. delays just cost you flights.',
        { fontFamily: FONT, fontSize: '17px', fontStyle: '500', color: toCss(COLORS.danger) },
      )
      .setOrigin(0.5);

    this.add
      .text(
        WORLD.w / 2,
        700,
        '← →  select plane      R  clear to runway      1–4  pick a runway      H  hold      space  pause      m  mute',
        { fontFamily: FONT, fontSize: '15px', color: soft },
      )
      .setOrigin(0.5);

    this.btn = { x: WORLD.w / 2 - 110, y: 760, w: 220, h: 54 };
    g.fillStyle(0x2ea394, 1);
    g.fillRoundedRect(this.btn.x, this.btn.y, this.btn.w, this.btn.h, 14);
    this.add
      .text(WORLD.w / 2, this.btn.y + 27, "LET'S FLY", {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: '700',
        color: toCss(COLORS.paper),
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const b = this.btn;
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        markHowToSeen();
        sound.confirm();
        this.scene.start('menu');
      }
    });
    this.input.keyboard!.once('keydown', () => {
      markHowToSeen();
      this.scene.start('menu');
    });
  }
}
