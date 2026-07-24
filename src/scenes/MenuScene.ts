import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { dailyAirport, dailySeed, dateKey, MEDAL_COLORS, medalTiers } from '../meta';
import { COLORS, drawDashedCircle, drawPlaneShape, FONT, shadowRoundedRect, toCss } from '../render/theme';
import { WORLD } from '../sim/constants';
import { getBest, hasSeenHowTo } from '../storage';
import { sound } from '../ui/Sound';

const COLS = 5;
const CARD_W = 284;
const CARD_H = 190;
const GAP_X = 22;
const X0 = (WORLD.w - (COLS * CARD_W + (COLS - 1) * GAP_X)) / 2;
const ROW_Y = [352, 568];

interface CardHit {
  x: number;
  y: number;
  airportId: string;
  locked: boolean;
}

export class MenuScene extends Phaser.Scene {
  private decoG!: Phaser.GameObjects.Graphics;
  private orbiters!: { angle: number; r: number; speed: number; size: number }[];
  private hits!: CardHit[];
  private howToRect!: { x: number; y: number; w: number; h: number };
  private dailyRect!: { x: number; y: number; w: number; h: number };

  constructor() {
    super('menu');
  }

  create() {
    if (!hasSeenHowTo()) {
      this.scene.start('howto', { from: 'first-run' });
      return;
    }

    this.add.graphics().fillStyle(COLORS.bg, 1).fillRect(0, 0, WORLD.w, WORLD.h).setDepth(0);
    this.decoG = this.add.graphics().setDepth(0);
    this.orbiters = [
      { angle: 0.4, r: 330, speed: 0.14, size: 14 },
      { angle: 2.6, r: 400, speed: -0.1, size: 11 },
      { angle: 4.4, r: 270, speed: 0.19, size: 12 },
    ];
    this.hits = [];

    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);

    this.add
      .text(WORLD.w / 2, 128, 'TINY TARMAC', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setDepth(2);
    this.add
      .text(WORLD.w / 2, 190, 'ten little airports · one air-traffic controller (you)', {
        fontFamily: FONT,
        fontSize: '19px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const cardG = this.add.graphics().setDepth(1);

    // daily shift banner — same city + same traffic for everyone today
    const daily = dailyAirport();
    const dKey = dateKey();
    const dailyBest = getBest(`daily-${dKey}`);
    this.dailyRect = { x: WORLD.w / 2 - 310, y: 232, w: 620, h: 62 };
    const dr = this.dailyRect;
    shadowRoundedRect(cardG, dr.x, dr.y, dr.w, dr.h, 14, COLORS.paper, 9);
    cardG.fillStyle(daily.theme.land, 1);
    cardG.fillRoundedRect(dr.x, dr.y, 12, dr.h, { tl: 14, tr: 0, bl: 14, br: 0 });
    cardG.fillStyle(daily.accent, 1);
    cardG.fillCircle(dr.x + 44, dr.y + 31, 16);
    this.add
      .text(dr.x + 44, dr.y + 31, daily.code, {
        fontFamily: FONT,
        fontSize: '9px',
        fontStyle: '700',
        color: toCss(COLORS.paper),
      })
      .setOrigin(0.5)
      .setDepth(2);
    this.add
      .text(dr.x + 76, dr.y + 14, `DAILY SHIFT — ${daily.name}`, {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: '700',
        color: ink,
      })
      .setLetterSpacing(1.5)
      .setDepth(2);
    this.add
      .text(dr.x + 76, dr.y + 38, 'same traffic for everyone · all cities open · resets at midnight', {
        fontFamily: FONT,
        fontSize: '12px',
        color: soft,
      })
      .setDepth(2);
    this.add
      .text(dr.x + dr.w - 24, dr.y + 31, dailyBest > 0 ? `best ${dailyBest}` : 'play →', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: '700',
        color: toCss(daily.accent),
      })
      .setOrigin(1, 0.5)
      .setDepth(2);

    AIRPORTS.forEach((def, i) => {
      const x = X0 + (i % COLS) * (CARD_W + GAP_X);
      const y = ROW_Y[Math.floor(i / COLS)];
      const prev = i > 0 ? AIRPORTS[i - 1] : null;
      const locked = prev !== null && getBest(prev.id) < prev.unlockScore;
      const best = getBest(def.id);
      this.hits.push({ x, y, airportId: def.id, locked });

      shadowRoundedRect(cardG, x, y, CARD_W, CARD_H, 16, COLORS.paper, 10);
      cardG.fillStyle(def.theme.land, locked ? 0.4 : 1);
      cardG.fillRoundedRect(x, y, CARD_W, 54, { tl: 16, tr: 16, bl: 0, br: 0 });
      cardG.fillStyle(def.theme.water, locked ? 0.35 : 0.9);
      cardG.fillCircle(x + CARD_W - 34, y + 14, 24);
      cardG.fillStyle(def.theme.tree, locked ? 0.35 : 0.9);
      cardG.fillCircle(x + CARD_W - 78, y + 40, 7);
      cardG.fillStyle(def.accent, locked ? 0.45 : 1);
      cardG.fillCircle(x + 36, y + 54, 20);

      this.add
        .text(x + 36, y + 54, def.code, {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5)
        .setDepth(2);
      this.add
        .text(x + 68, y + 66, def.name, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: ink,
        })
        .setAlpha(locked ? 0.45 : 1)
        .setDepth(2);
      this.add
        .text(x + 24, y + 98, def.tagline, { fontFamily: FONT, fontSize: '13px', color: soft })
        .setAlpha(locked ? 0.5 : 1)
        .setDepth(2);

      if (locked) {
        this.add
          .text(x + 24, y + 128, `reach ${prev!.unlockScore} flights at ${prev!.name}\nto unlock`, {
            fontFamily: FONT,
            fontSize: '13px',
            color: soft,
            lineSpacing: 3,
          })
          .setDepth(2);
      } else {
        this.add
          .text(
            x + 24,
            y + 126,
            `${def.runways.length} runway${def.runways.length > 1 ? 's' : ''} · ${def.gates.length} gates`,
            { fontFamily: FONT, fontSize: '13px', color: soft },
          )
          .setDepth(2);
        this.add
          .text(x + 24, y + 152, best > 0 ? `best  ${best}` : 'not yet played', {
            fontFamily: FONT,
            fontSize: '15px',
            fontStyle: '700',
            color: best > 0 ? toCss(def.accent) : soft,
          })
          .setDepth(2);
        const tiers = medalTiers(def);
        (['bronze', 'silver', 'gold'] as const).forEach((m, mi) => {
          const mx = x + CARD_W - 78 + mi * 22;
          const my = y + 158;
          if (best >= tiers[m]) {
            cardG.fillStyle(MEDAL_COLORS[m], 1);
            cardG.fillCircle(mx, my, 6);
          } else {
            cardG.lineStyle(1.5, COLORS.inkSoft, 0.55);
            cardG.strokeCircle(mx, my, 6);
          }
        });
      }
    });

    this.howToRect = { x: WORLD.w / 2 - 105, y: 806, w: 210, h: 46 };
    cardG.lineStyle(2, COLORS.ink, 0.55);
    cardG.strokeRoundedRect(this.howToRect.x, this.howToRect.y, this.howToRect.w, this.howToRect.h, 13);
    this.add
      .text(WORLD.w / 2, 829, 'HOW TO PLAY', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(2)
      .setDepth(2);

    this.add
      .text(WORLD.w / 2, 892, 'planes that run out of fuel — or into each other — end your shift', {
        fontFamily: FONT,
        fontSize: '15px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const hr = this.howToRect;
      if (p.x >= hr.x && p.x <= hr.x + hr.w && p.y >= hr.y && p.y <= hr.y + hr.h) {
        sound.select();
        this.scene.start('howto', { from: 'menu' });
        return;
      }
      const dRect = this.dailyRect;
      if (p.x >= dRect.x && p.x <= dRect.x + dRect.w && p.y >= dRect.y && p.y <= dRect.y + dRect.h) {
        sound.confirm();
        this.scene.start('game', { airportId: daily.id, seed: dailySeed(), daily: dKey });
        return;
      }
      for (const hit of this.hits) {
        if (p.x < hit.x || p.x > hit.x + CARD_W || p.y < hit.y || p.y > hit.y + CARD_H) continue;
        if (hit.locked) {
          sound.warn();
          return;
        }
        sound.confirm();
        this.scene.start('game', { airportId: hit.airportId });
        return;
      }
    });
  }

  update(_time: number, delta: number) {
    if (!this.decoG) return;
    const dt = delta / 1000;
    this.decoG.clear();
    const cx = WORLD.w / 2;
    const cy = 150;
    drawDashedCircle(this.decoG, cx, cy, 330, COLORS.inkSoft, 1.5, 0.2, 5, 13);
    drawDashedCircle(this.decoG, cx, cy, 400, COLORS.inkSoft, 1.5, 0.14, 5, 15);
    for (const o of this.orbiters) {
      o.angle += o.speed * dt;
      const x = cx + Math.cos(o.angle) * o.r;
      const y = cy + Math.sin(o.angle) * o.r;
      const heading = o.angle + (o.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      drawPlaneShape(this.decoG, x + 6, y + 7, heading, o.size, COLORS.ink, 0.12, 'jet');
      drawPlaneShape(this.decoG, x, y, heading, o.size, COLORS.ink, 0.55, 'jet');
    }
  }
}
