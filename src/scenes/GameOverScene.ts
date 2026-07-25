import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { MEDAL_COLORS, type Medal } from '../meta';
import { setupCamera } from '../render/dpr';
import { drawMetalMedal } from '../render/medals';
import { COLORS, FONT, toCss } from '../render/theme';
import { WORLD } from '../sim/constants';
import type { GameOverReason } from '../sim/types';
import { sound } from '../ui/Sound';
import { gameOverHeadline } from '../ui/gameOverCopy';

interface GameOverData {
  airportId: string;
  score: number;
  reason: GameOverReason;
  text: string;
  newBest: boolean;
  medal: Medal;
  daily: string | null;
  samples: number[];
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
    setupCamera(this);
    const d = this.data_;
    const accent = AIRPORTS.find((a) => a.id === d.airportId)?.accent ?? COLORS.warn;
    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);
    const cx = WORLD.w / 2;

    const g = this.add.graphics();
    g.fillStyle(COLORS.bg, 1);
    g.fillRect(0, 0, WORLD.w, WORLD.h);
    g.fillStyle(COLORS.ink, 0.1);
    g.fillRoundedRect(cx - 370 + 10, 220 + 12, 740, 580, 26);
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(cx - 370, 220, 740, 580, 26);

    if (d.daily) {
      this.add
        .text(cx, 252, `DAILY SHIFT · ${d.daily}`, {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: '700',
          color: toCss(accent),
        })
        .setOrigin(0.5)
        .setLetterSpacing(3);
    }

    this.add
      .text(cx, 292, gameOverHeadline(d.reason), {
        fontFamily: FONT,
        fontSize: '38px',
        fontStyle: '700',
        color: toCss(COLORS.danger),
      })
      .setOrigin(0.5)
      .setLetterSpacing(5);
    this.add
      .text(cx, 336, d.text, { fontFamily: FONT, fontSize: '18px', color: ink })
      .setOrigin(0.5);

    this.add
      .text(cx, 416, String(d.score), {
        fontFamily: FONT,
        fontSize: '76px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5);
    this.add
      .text(cx, 468, 'FLIGHTS HANDLED', { fontFamily: FONT, fontSize: '13px', color: soft })
      .setOrigin(0.5)
      .setLetterSpacing(4);

    const badges: { text: string; color: number; medal?: Exclude<Medal, null> }[] = [];
    if (d.medal) {
      badges.push({
        text: `${d.medal.toUpperCase()} MEDAL`,
        color: MEDAL_COLORS[d.medal],
        medal: d.medal,
      });
    }
    if (d.newBest) badges.push({ text: 'NEW BEST', color: accent });
    badges.forEach((b, i) => {
      const bx = cx + (i - (badges.length - 1) / 2) * 190;
      if (b.medal) {
        drawMetalMedal(g, bx - 62, 502, 9, b.medal);
      } else {
        g.fillStyle(b.color, 1);
        g.fillCircle(bx - 62, 502, 7);
      }
      const badge = this.add
        .text(bx + 8, 502, b.text, {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: '700',
          color: toCss(b.color),
        })
        .setOrigin(0.5)
        .setLetterSpacing(2);
      if (b.text === 'NEW BEST') {
        this.tweens.add({ targets: badge, alpha: 0.35, duration: 460, yoyo: true, repeat: -1 });
      }
    });

    const m = Math.floor(d.time / 60);
    const s = Math.floor(d.time % 60);
    this.add
      .text(
        cx,
        540,
        `${d.stats.landings} landings · ${d.stats.departures} departures · ` +
          `${d.stats.cancellations} cancelled · ${d.stats.goArounds} go-arounds · ` +
          `${m}:${String(s).padStart(2, '0')} on shift`,
        { fontFamily: FONT, fontSize: '15px', color: soft },
      )
      .setOrigin(0.5);

    // traffic-over-time graph
    if (d.samples.length >= 3) {
      const gx = cx - 260;
      const gy = 572;
      const gw = 520;
      const gh = 92;
      const maxV = Math.max(4, ...d.samples);
      g.lineStyle(1.5, COLORS.ink, 0.15);
      g.lineBetween(gx, gy + gh, gx + gw, gy + gh);
      g.lineStyle(2.5, accent, 0.9);
      g.beginPath();
      d.samples.forEach((v, i) => {
        const px = gx + (gw * i) / (d.samples.length - 1);
        const py = gy + gh - (gh - 8) * (v / maxV);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.strokePath();
      this.add
        .text(cx, 676, 'planes in the air over your shift', {
          fontFamily: FONT,
          fontSize: '11px',
          color: soft,
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.5);
    }

    const btnY = 712;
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
      if (p.worldY >= btnY && p.worldY <= btnY + 52) {
        if (p.worldX >= cx - 190 && p.worldX <= cx - 15) {
          sound.confirm();
          this.scene.start('game', { airportId: d.airportId });
          return;
        }
        if (p.worldX >= cx + 15 && p.worldX <= cx + 190) {
          sound.select();
          this.scene.start('menu');
          return;
        }
      }
    });
  }
}
