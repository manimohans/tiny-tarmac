import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { dailyAirport, dailySeed, dateKey, MEDAL_COLORS, medalTiers } from '../meta';
import { drawBackdrop } from '../render/backdrop';
import { setupCamera } from '../render/dpr';
import { drawEmblem } from '../render/landmarks';
import { COLORS, drawPlaneShape, FONT, toCss } from '../render/theme';
import { WORLD } from '../sim/constants';
import { deg } from '../sim/math';
import type { AirportDef } from '../sim/types';
import { getBest, hasSeenHowTo } from '../storage';
import { sound } from '../ui/Sound';

const COLS = 5;
const CARD_W = 284;
const CARD_H = 204;
const GAP_X = 22;
const X0 = (WORLD.w - (COLS * CARD_W + (COLS - 1) * GAP_X)) / 2;
const ROW_Y = [326, 552];

interface Crosser {
  x: number;
  y: number;
  speed: number;
  size: number;
  trail: { x: number; y: number }[];
}

export class MenuScene extends Phaser.Scene {
  private crossG!: Phaser.GameObjects.Graphics;
  private crossers!: Crosser[];
  private nextCross = 0;

  constructor() {
    super('menu');
  }

  create() {
    if (!hasSeenHowTo()) {
      this.scene.start('howto', { from: 'first-run' });
      return;
    }
    setupCamera(this);
    drawBackdrop(this);
    this.crossG = this.add.graphics().setDepth(1);
    this.crossers = [{ x: -80, y: 130, speed: 82, size: 13, trail: [] }];
    this.nextCross = 5;

    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);

    this.add
      .text(WORLD.w / 2, 96, 'TINY TARMAC', {
        fontFamily: FONT,
        fontSize: '62px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setDepth(2);
    this.add
      .text(WORLD.w / 2, 156, 'ten little airports · one air-traffic controller (you)', {
        fontFamily: FONT,
        fontSize: '18px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    this.buildDailyBanner();
    AIRPORTS.forEach((def, i) => this.buildCard(def, i));
    this.buildHowToButton();

    this.add
      .text(WORLD.w / 2, 872, 'planes that run out of fuel — or into each other — end your shift', {
        fontFamily: FONT,
        fontSize: '15px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);
  }

  private enter(c: Phaser.GameObjects.Container, delay: number) {
    const targetY = c.y;
    c.setAlpha(0).setY(targetY + 18);
    this.tweens.add({
      targets: c,
      alpha: 1,
      y: targetY,
      duration: 380,
      ease: 'Cubic.easeOut',
      delay,
    });
    c.setData('baseY', targetY);
  }

  private hoverable(c: Phaser.GameObjects.Container, w: number, h: number, onTap: () => void) {
    c.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, w, h),
      Phaser.Geom.Rectangle.Contains,
    );
    c.on('pointerover', () => {
      this.tweens.add({
        targets: c,
        y: (c.getData('baseY') as number) - 5,
        duration: 140,
        ease: 'Cubic.easeOut',
      });
    });
    c.on('pointerout', () => {
      this.tweens.add({
        targets: c,
        y: c.getData('baseY') as number,
        duration: 160,
        ease: 'Cubic.easeOut',
      });
    });
    c.on('pointerdown', onTap);
  }

  private buildDailyBanner() {
    const daily = dailyAirport();
    const dKey = dateKey();
    const dailyBest = getBest(`daily-${dKey}`);
    const w = 620;
    const h = 62;
    const c = this.add.container(WORLD.w / 2 - w / 2, 200).setDepth(3);
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 0.14);
    g.fillPoints(
      [
        { x: 2, y: 2 },
        { x: w, y: 2 },
        { x: w + 12, y: 14 },
        { x: w + 12, y: h + 12 },
        { x: 14, y: h + 12 },
        { x: 2, y: h },
      ],
      true,
    );
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(0, 0, w, h, 14);
    g.fillStyle(daily.theme.land, 1);
    g.fillRoundedRect(0, 0, 12, h, { tl: 14, tr: 0, bl: 14, br: 0 });
    g.fillStyle(daily.accent, 1);
    g.fillCircle(44, 31, 16);
    c.add(g);
    c.add(
      this.add
        .text(44, 31, daily.code, {
          fontFamily: FONT,
          fontSize: '9px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(76, 14, `DAILY SHIFT — ${daily.name}`, {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setLetterSpacing(1.5),
    );
    c.add(
      this.add.text(76, 38, 'same traffic for everyone · all cities open · resets at midnight', {
        fontFamily: FONT,
        fontSize: '12px',
        color: toCss(COLORS.inkSoft),
      }),
    );
    c.add(
      this.add
        .text(w - 24, 31, dailyBest > 0 ? `best ${dailyBest}` : 'play →', {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: '700',
          color: toCss(daily.accent),
        })
        .setOrigin(1, 0.5),
    );
    drawEmblem(g, daily.id, w - 130, 32, 0.4, 0.9);
    this.hoverable(c, w, h, () => {
      sound.confirm();
      this.scene.start('game', { airportId: daily.id, seed: dailySeed(), daily: dKey });
    });
    this.enter(c, 60);
  }

  private buildCard(def: AirportDef, i: number) {
    const x = X0 + (i % COLS) * (CARD_W + GAP_X);
    const y = ROW_Y[Math.floor(i / COLS)];
    const prev = i > 0 ? AIRPORTS[i - 1] : null;
    const locked = prev !== null && getBest(prev.id) < prev.unlockScore;
    const best = getBest(def.id);
    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);

    const c = this.add.container(x, y).setDepth(2);
    const g = this.add.graphics();
    c.add(g);

    // shadow + body
    g.fillStyle(COLORS.ink, 0.13);
    g.fillPoints(
      [
        { x: 2, y: 2 },
        { x: CARD_W, y: 2 },
        { x: CARD_W + 11, y: 13 },
        { x: CARD_W + 11, y: CARD_H + 11 },
        { x: 13, y: CARD_H + 11 },
        { x: 2, y: CARD_H },
      ],
      true,
    );
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(0, 0, CARD_W, CARD_H, 16);

    // themed band with the city's actual runway layout + landmark
    const bandH = 66;
    g.fillStyle(def.theme.land, locked ? 0.4 : 1);
    g.fillRoundedRect(0, 0, CARD_W, bandH, { tl: 16, tr: 16, bl: 0, br: 0 });
    g.lineStyle(1, COLORS.ink, locked ? 0.03 : 0.06);
    for (let gy = 22; gy < bandH; gy += 22) g.lineBetween(0, gy, CARD_W, gy);
    for (let gx = 24; gx < CARD_W; gx += 44) g.lineBetween(gx, 0, gx, bandH);
    const s = 0.115;
    for (const r of def.runways) {
      g.save();
      g.translateCanvas(84 + (r.x - def.center.x) * s, 33 + (r.y - def.center.y) * s);
      g.rotateCanvas(deg(r.angleDeg));
      g.fillStyle(COLORS.ink, locked ? 0.3 : 0.82);
      g.fillRoundedRect((-r.length * s) / 2, -2.4, r.length * s, 4.8, 2);
      g.restore();
    }
    drawEmblem(g, def.id, CARD_W - 52, 32, 0.5, locked ? 0.4 : 1);

    g.fillStyle(def.accent, locked ? 0.45 : 1);
    g.fillCircle(36, bandH, 20);
    c.add(
      this.add
        .text(36, bandH, def.code, {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(64, bandH + 12, def.name, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: ink,
        })
        .setAlpha(locked ? 0.45 : 1),
    );
    c.add(
      this.add
        .text(24, bandH + 44, def.tagline, { fontFamily: FONT, fontSize: '13px', color: soft })
        .setAlpha(locked ? 0.5 : 1),
    );

    if (locked) {
      c.add(
        this.add.text(24, bandH + 74, `reach ${prev!.unlockScore} flights at ${prev!.name}\nto unlock`, {
          fontFamily: FONT,
          fontSize: '13px',
          color: soft,
          lineSpacing: 3,
        }),
      );
    } else {
      c.add(
        this.add.text(
          24,
          bandH + 72,
          `${def.runways.length} runway${def.runways.length > 1 ? 's' : ''} · ${def.gates.length} gates`,
          { fontFamily: FONT, fontSize: '13px', color: soft },
        ),
      );
      c.add(
        this.add.text(24, bandH + 98, best > 0 ? `best  ${best}` : 'not yet played', {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: '700',
          color: best > 0 ? toCss(def.accent) : soft,
        }),
      );
      const tiers = medalTiers(def);
      (['bronze', 'silver', 'gold'] as const).forEach((m, mi) => {
        const mx = CARD_W - 78 + mi * 22;
        const my = bandH + 106;
        if (best >= tiers[m]) {
          g.fillStyle(MEDAL_COLORS[m], 1);
          g.fillCircle(mx, my, 6);
        } else {
          g.lineStyle(1.5, COLORS.inkSoft, 0.55);
          g.strokeCircle(mx, my, 6);
        }
      });
    }

    this.hoverable(c, CARD_W, CARD_H, () => {
      if (locked) {
        sound.warn();
        return;
      }
      sound.confirm();
      this.scene.start('game', { airportId: def.id });
    });
    this.enter(c, 120 + i * 45);
  }

  private buildHowToButton() {
    const w = 210;
    const h = 46;
    const c = this.add.container(WORLD.w / 2 - w / 2, 800).setDepth(2);
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 0.12);
    g.fillRoundedRect(3, 4, w, h, 13);
    g.fillStyle(COLORS.paper, 1);
    g.fillRoundedRect(0, 0, w, h, 13);
    g.lineStyle(2, COLORS.ink, 0.55);
    g.strokeRoundedRect(0, 0, w, h, 13);
    c.add(g);
    c.add(
      this.add
        .text(w / 2, h / 2, 'HOW TO PLAY', {
          fontFamily: FONT,
          fontSize: '16px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setOrigin(0.5)
        .setLetterSpacing(2),
    );
    this.hoverable(c, w, h, () => {
      sound.select();
      this.scene.start('howto', { from: 'menu' });
    });
    this.enter(c, 620);
  }

  update(_time: number, delta: number) {
    if (!this.crossG) return;
    const dt = delta / 1000;
    this.nextCross -= dt;
    if (this.nextCross <= 0) {
      const fromLeft = Math.random() < 0.5;
      this.crossers.push({
        x: fromLeft ? -80 : WORLD.w + 80,
        y: 50 + Math.random() * 120,
        speed: (fromLeft ? 1 : -1) * (70 + Math.random() * 45),
        size: 10 + Math.random() * 5,
        trail: [],
      });
      this.nextCross = 6 + Math.random() * 5;
    }
    const g = this.crossG;
    g.clear();
    for (const cr of this.crossers) {
      cr.x += cr.speed * dt;
      if (cr.trail.length === 0 || Math.abs(cr.trail[cr.trail.length - 1].x - cr.x) > 16) {
        cr.trail.push({ x: cr.x, y: cr.y });
        if (cr.trail.length > 14) cr.trail.shift();
      }
      for (let i = 0; i < cr.trail.length - 1; i++) {
        g.lineStyle(2, COLORS.paper, (i / cr.trail.length) * 0.8);
        g.lineBetween(cr.trail[i].x, cr.trail[i].y, cr.trail[i + 1].x, cr.trail[i + 1].y);
      }
      const heading = cr.speed > 0 ? 0 : Math.PI;
      drawPlaneShape(g, cr.x + 7, cr.y + 8, heading, cr.size, COLORS.ink, 0.12, 'jet');
      drawPlaneShape(g, cr.x, cr.y, heading, cr.size, COLORS.ink, 0.55, 'jet');
    }
    this.crossers = this.crossers.filter((cr) => cr.x > -120 && cr.x < WORLD.w + 120);
  }
}
