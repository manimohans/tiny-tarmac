import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { COLORS, FONT, toCss } from '../render/theme';
import { WORLD } from '../sim/constants';
import { sound } from '../ui/Sound';

interface GameOverData {
  airportId: string;
  score: number;
  cause: 'crash' | 'fuel';
  text: string;
  newBest: boolean;
  time: number;
  stats: { landings: number; departures: number; cancellations: number; goArounds: number };
}

export class GameOverScene extends Phaser.Scene {
  private data_!: GameOverData;

  constructor() {
    super('gameover');
  }

  init(data: GameOverData) {
    this.data_ = data;
  }

  create() {
    const d = this.data_;
    const accent = AIRPORTS.find((a) => a.id === d.airportId)?.accent ?? COLORS.warn;
    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);
    const cx = WORLD.w / 2;

    const g = this.add.graphics();
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(cx - 370, 240, 740, 500, 26);
    g.lineStyle(2.5, COLORS.ink, 0.25);
    g.strokeRoundedRect(cx - 370, 240, 740, 500, 26);

    this.add
      .text(cx, 316, d.cause === 'crash' ? 'MIDAIR COLLISION' : 'FUEL EXHAUSTED', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: '700',
        color: toCss(COLORS.danger),
      })
      .setOrigin(0.5)
      .setLetterSpacing(5);
    this.add
      .text(cx, 368, d.text, { fontFamily: FONT, fontSize: '20px', color: ink })
      .setOrigin(0.5);

    this.add
      .text(cx, 478, String(d.score), {
        fontFamily: FONT,
        fontSize: '96px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5);
    this.add
      .text(cx, 546, 'FLIGHTS HANDLED', { fontFamily: FONT, fontSize: '14px', color: soft })
      .setOrigin(0.5)
      .setLetterSpacing(4);

    if (d.newBest) {
      const badge = this.add
        .text(cx, 584, 'NEW BEST', {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: toCss(accent),
        })
        .setOrigin(0.5)
        .setLetterSpacing(3);
      this.tweens.add({ targets: badge, alpha: 0.35, duration: 460, yoyo: true, repeat: -1 });
    }

    const m = Math.floor(d.time / 60);
    const s = Math.floor(d.time % 60);
    this.add
      .text(
        cx,
        628,
        `${d.stats.landings} landings · ${d.stats.departures} departures · ` +
          `${d.stats.cancellations} cancelled · ${d.stats.goArounds} go-arounds · ` +
          `${m}:${String(s).padStart(2, '0')} on shift`,
        { fontFamily: FONT, fontSize: '16px', color: soft },
      )
      .setOrigin(0.5);

    const btnY = 672;
    g.fillStyle(accent, 1);
    g.fillRoundedRect(cx - 190, btnY, 175, 52, 14);
    this.add
      .text(cx - 102, btnY + 26, 'RETRY', {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: '700',
        color: toCss(COLORS.paper),
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);

    g.lineStyle(2, COLORS.ink, 0.55);
    g.strokeRoundedRect(cx + 15, btnY, 175, 52, 14);
    this.add
      .text(cx + 102, btnY + 26, 'AIRPORTS', {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y >= btnY && p.y <= btnY + 52) {
        if (p.x >= cx - 190 && p.x <= cx - 15) {
          sound.confirm();
          this.scene.start('game', { airportId: d.airportId });
          return;
        }
        if (p.x >= cx + 15 && p.x <= cx + 190) {
          sound.select();
          this.scene.start('menu');
          return;
        }
      }
    });
  }
}
