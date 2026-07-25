import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { dailyAirport, dailySeed, dateKey, medalTiers, type Medal } from '../meta';
import { drawBackdrop } from '../render/backdrop';
import { setupCamera } from '../render/dpr';
import { drawEmblem } from '../render/landmarks';
import { drawMetalMedal } from '../render/medals';
import { drawAirportPostcard } from '../render/postcard';
import {
  COLORS,
  drawPlaneShape,
  FONT,
  longShadowRect,
  toCss,
} from '../render/theme';
import { WORLD } from '../sim/constants';
import type { AirportDef } from '../sim/types';
import { getBest, hasSeenHowTo } from '../storage';
import { sound } from '../ui/Sound';

const HERO_X = 208;
const HERO_Y = 184;
const HERO_W = 1184;
const HERO_H = 560;
const ART_X = 222;
const ART_Y = 200;
const ART_W = 674;
const ART_H = 530;
const PANEL_X = ART_X + ART_W;
const INFO_X = PANEL_X + 40;

const RAIL_Y = 776;
const CITY_TICKET_W = 110;
const DAILY_TICKET_W = 154;
const TICKET_H = 142;

const DETAIL: Record<string, string> = {
  queenstown: 'alpine strip, New Zealand',
  santorini: 'blue domes, Greece',
  marrakesh: 'gateway to the Atlas, Morocco',
  manchester: 'rain on the Pennines, England',
  chennai: 'gateway to the south, India',
  rio: 'between bay and rock, Brazil',
  sydney: 'harbour approaches, Australia',
  tokyo: 'precision over Tokyo Bay, Japan',
  dubai: 'parallel giants in the desert, UAE',
  losangeles: 'four runways by the Pacific, USA',
};

type Selection = { kind: 'airport'; index: number } | { kind: 'daily' };

interface Crosser {
  x: number;
  y: number;
  speed: number;
  size: number;
  trail: { x: number; y: number }[];
}

export class MenuScene extends Phaser.Scene {
  private crossG!: Phaser.GameObjects.Graphics;
  private crossers: Crosser[] = [];
  private nextCross = 0;
  private selection: Selection = { kind: 'airport', index: 0 };
  private hero?: Phaser.GameObjects.Container;
  private ticketLayer?: Phaser.GameObjects.Container;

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
    this.drawWaterfront();
    this.crossG = this.add.graphics().setDepth(1);
    this.crossers = [{ x: 1240, y: 115, speed: 86, size: 14, trail: [] }];
    this.nextCross = 7;

    this.buildHeader();
    this.renderSelection(false);
    this.buildHowToButton();
    this.bindKeyboard();
  }

  private drawWaterfront(): void {
    const g = this.add.graphics().setDepth(0.6);
    const scallops = [
      [-50, 900, 120],
      [110, 912, 100],
      [280, 890, 126],
      [475, 920, 96],
      [650, 898, 118],
      [835, 916, 105],
      [1010, 895, 124],
      [1190, 915, 104],
      [1370, 896, 120],
      [1550, 910, 116],
    ] as const;

    g.fillStyle(0xe6d8af, 0.96);
    g.fillRect(0, 894, WORLD.w, 106);
    for (const [x, y, r] of scallops) g.fillCircle(x, y, r);

    g.fillStyle(0x80c8cf, 1);
    g.fillRect(0, 926, WORLD.w, 74);
    for (const [x, y, r] of scallops) g.fillCircle(x, y + 24, r - 18);

    g.lineStyle(2, COLORS.paper, 0.4);
    g.beginPath();
    g.moveTo(0, 934);
    for (let x = 0; x <= WORLD.w; x += 80) {
      g.lineTo(x, 934 + Math.sin(x / 95) * 8);
    }
    g.strokePath();
  }

  private buildHeader(): void {
    this.add
      .image(466, 92, 'image3-brand-mark')
      .setDisplaySize(182, 142)
      .setDepth(3);

    this.add
      .text(550, 45, 'TINY TARMAC', {
        fontFamily: FONT,
        fontSize: '62px',
        fontStyle: '700',
        color: toCss(COLORS.ink),
      })
      .setLetterSpacing(13)
      .setDepth(3);

    this.add
      .text(WORLD.w / 2, 143, 'ten little airports · one air-traffic controller (you)', {
        fontFamily: FONT,
        fontSize: '18px',
        color: toCss(COLORS.inkSoft),
      })
      .setOrigin(0.5)
      .setDepth(3);

    const x = 1396;
    const y = 20;
    const w = 180;
    const h = 44;
    const date = this.add.container(0, 0).setDepth(3);
    const g = this.add.graphics();
    g.fillStyle(COLORS.paper, 0.92);
    g.fillRoundedRect(x, y, w, h, 10);
    g.lineStyle(1.5, COLORS.ink, 0.18);
    g.strokeRoundedRect(x, y, w, h, 10);
    date.add(g);
    date.add(this.add.image(x + 24, y + h / 2, 'calendar-icon').setDisplaySize(22, 22));
    date.add(
      this.add
        .text(x + 102, y + h / 2, this.formattedDate(), {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.7),
    );
  }

  private formattedDate(): string {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
      .format(new Date())
      .toUpperCase();
  }

  private renderSelection(animate = true): void {
    this.hero?.destroy(true);
    this.ticketLayer?.destroy(true);
    this.hero = this.buildHero().setDepth(3);
    this.ticketLayer = this.buildTickets().setDepth(4);

    if (animate) {
      this.hero.setAlpha(0).setY(7);
      this.tweens.add({
        targets: this.hero,
        alpha: 1,
        y: 0,
        duration: 220,
        ease: 'Cubic.easeOut',
      });
    }
  }

  private current(): { def: AirportDef; daily: boolean; locked: boolean; best: number } {
    if (this.selection.kind === 'daily') {
      const dKey = dateKey();
      return {
        def: dailyAirport(),
        daily: true,
        locked: false,
        best: getBest(`daily-${dKey}`),
      };
    }

    const index = this.selection.index;
    return {
      def: AIRPORTS[index],
      daily: false,
      locked: this.isLocked(index),
      best: getBest(AIRPORTS[index].id),
    };
  }

  private isLocked(index: number): boolean {
    if (index === 0) return false;
    const previous = AIRPORTS[index - 1];
    return getBest(previous.id) < previous.unlockScore;
  }

  private buildHero(): Phaser.GameObjects.Container {
    const { def, daily, locked, best } = this.current();
    const c = this.add.container(0, 0);
    const frame = this.add.graphics();
    c.add(frame);

    longShadowRect(frame, HERO_X + 6, HERO_Y + 7, HERO_W - 8, HERO_H - 8, 22, 0.18);
    frame.fillStyle(COLORS.paper, 1);
    frame.fillRoundedRect(HERO_X, HERO_Y, HERO_W, HERO_H, 22);
    frame.lineStyle(2, COLORS.ink, 0.13);
    frame.strokeRoundedRect(HERO_X, HERO_Y, HERO_W, HERO_H, 22);

    this.addArtwork(c, def, locked);

    const panel = this.add.graphics();
    panel.fillStyle(COLORS.paper, 1);
    panel.fillRect(PANEL_X, ART_Y, HERO_X + HERO_W - 14 - PANEL_X, ART_H);
    panel.lineStyle(1, COLORS.ink, 0.06);
    panel.lineBetween(PANEL_X, ART_Y + 8, PANEL_X, ART_Y + ART_H - 8);
    c.add(panel);

    c.add(
      this.add
        .image(HERO_X + HERO_W - 116, HERO_Y + 74, 'postal-mark')
        .setDisplaySize(198, 88)
        .setAlpha(0.34),
    );

    const codeX = INFO_X + 30;
    const headerY = HERO_Y + 112;
    const infoG = this.add.graphics();
    infoG.fillStyle(def.accent, locked ? 0.48 : 1);
    infoG.fillCircle(codeX, headerY + 7, 37);
    c.add(infoG);
    c.add(
      this.add
        .text(codeX, headerY + 7, def.code, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.1),
    );

    const titleSize = def.name.length > 13 ? 22 : 27;
    c.add(
      this.add.text(INFO_X + 82, headerY - 13, `${def.name.toUpperCase()} · ${def.code}`, {
        fontFamily: FONT,
        fontSize: `${titleSize}px`,
        fontStyle: '700',
        color: toCss(COLORS.ink),
      }),
    );
    c.add(
      this.add.text(INFO_X + 82, headerY + 23, DETAIL[def.id] ?? def.tagline, {
        fontFamily: FONT,
        fontSize: '13px',
        color: toCss(COLORS.inkSoft),
      }),
    );

    this.dottedLine(infoG, INFO_X, HERO_Y + 195, HERO_X + HERO_W - 42);
    this.addAirportStats(c, infoG, def, HERO_Y + 223);
    infoG.lineStyle(1.5, COLORS.ink, 0.1);
    infoG.lineBetween(INFO_X, HERO_Y + 273, HERO_X + HERO_W - 42, HERO_Y + 273);

    if (locked) {
      this.addLockedPanel(c, infoG, HERO_Y + 296);
    } else {
      this.addScoreAndMedals(c, infoG, def, best, daily, HERO_Y + 294);
    }

    this.addPlayButton(c, infoG, def, daily, locked);
    return c;
  }

  private addArtwork(c: Phaser.GameObjects.Container, def: AirportDef, locked: boolean): void {
    const texture = `hero-${def.id}`;
    if (this.textures.exists(texture)) {
      const image = this.add.image(ART_X, ART_Y, texture).setOrigin(0).setDisplaySize(ART_W, ART_H);
      image.setAlpha(locked ? 0.5 : 1);
      c.add(image);
    } else {
      const fallback = this.add.graphics();
      drawAirportPostcard(fallback, def, ART_X, ART_Y, ART_W, ART_H, locked);
      c.add(fallback);
    }

    if (def.id !== 'queenstown') {
      const titleBg = this.add.graphics();
      titleBg.fillStyle(COLORS.paper, 0.78);
      titleBg.fillRoundedRect(ART_X + 22, ART_Y + 20, 350, 102, 12);
      c.add(titleBg);
      c.add(
        this.add.text(ART_X + 42, ART_Y + 33, 'WELCOME TO', {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: '700',
          color: toCss(COLORS.inkSoft),
        }).setLetterSpacing(3),
      );
      c.add(
        this.add.text(ART_X + 42, ART_Y + 58, def.name.toUpperCase(), {
          fontFamily: FONT,
          fontSize: def.name.length > 13 ? '25px' : '31px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        }).setLetterSpacing(1),
      );
      if (def.waterLabel) {
        c.add(
          this.add.text(ART_X + 42, ART_Y + 99, def.waterLabel.text, {
            fontFamily: FONT,
            fontSize: '10px',
            fontStyle: '700',
            color: toCss(def.accent),
          }).setLetterSpacing(2.4),
        );
      }
    }
  }

  private dottedLine(g: Phaser.GameObjects.Graphics, x1: number, y: number, x2: number): void {
    g.lineStyle(1.5, COLORS.ink, 0.2);
    for (let x = x1; x < x2; x += 12) g.lineBetween(x, y, Math.min(x + 6, x2), y);
  }

  private addAirportStats(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    def: AirportDef,
    y: number,
  ): void {
    g.fillStyle(def.accent, 0.95);
    g.fillRoundedRect(INFO_X, y, 58, 16, 3);
    g.lineStyle(2, COLORS.paper, 0.95);
    g.lineBetween(INFO_X + 8, y + 8, INFO_X + 18, y + 8);
    g.lineBetween(INFO_X + 25, y + 8, INFO_X + 35, y + 8);
    g.lineBetween(INFO_X + 42, y + 8, INFO_X + 51, y + 8);
    c.add(
      this.add.text(
        INFO_X + 72,
        y + 8,
        `${def.runways.length} RUNWAY${def.runways.length === 1 ? '' : 'S'}`,
        {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        },
      ).setOrigin(0, 0.5).setLetterSpacing(1.2),
    );

    const gateX = INFO_X + 230;
    g.lineStyle(3, COLORS.inkSoft, 0.74);
    for (let i = 0; i < 3; i++) {
      const gx = gateX + i * 17;
      g.lineBetween(gx, y + 1, gx, y + 16);
      g.lineBetween(gx - 5, y + 1, gx + 5, y + 1);
      g.fillStyle(def.accent, 0.9);
      g.fillCircle(gx, y + 16, 3);
    }
    c.add(
      this.add.text(
        gateX + 58,
        y + 8,
        `${def.gates.length} GATE${def.gates.length === 1 ? '' : 'S'}`,
        {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        },
      ).setOrigin(0, 0.5).setLetterSpacing(1.2),
    );
  }

  private addLockedPanel(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    y: number,
  ): void {
    const previous =
      this.selection.kind === 'airport' ? AIRPORTS[this.selection.index - 1] : AIRPORTS[0];
    g.fillStyle(COLORS.ink, 0.05);
    g.fillRoundedRect(INFO_X, y, 420, 116, 14);
    c.add(
      this.add.text(INFO_X + 22, y + 20, 'AIRPORT LOCKED', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: '700',
        color: toCss(COLORS.ink),
      }).setLetterSpacing(1.6),
    );
    c.add(
      this.add.text(
        INFO_X + 22,
        y + 53,
        `Handle ${previous.unlockScore} flights at ${previous.name}\nto open this route.`,
        {
          fontFamily: FONT,
          fontSize: '14px',
          color: toCss(COLORS.inkSoft),
          lineSpacing: 6,
        },
      ),
    );
  }

  private addScoreAndMedals(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    def: AirportDef,
    best: number,
    daily: boolean,
    y: number,
  ): void {
    c.add(
      this.add.text(INFO_X, y, daily ? 'DAILY BEST' : 'BEST SCORE', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: '700',
        color: toCss(def.accent),
      }).setLetterSpacing(2.4),
    );
    c.add(
      this.add.text(INFO_X, y + 27, best > 0 ? String(best) : '—', {
        fontFamily: FONT,
        fontSize: '31px',
        fontStyle: '700',
        color: toCss(COLORS.ink),
      }).setLetterSpacing(1.2),
    );

    const tiers = medalTiers(def);
    const medalX = INFO_X + 355;
    const earnedMedal: Exclude<Medal, null> | null =
      best >= tiers.gold
        ? 'gold'
        : best >= tiers.silver
          ? 'silver'
          : best >= tiers.bronze
            ? 'bronze'
            : null;
    if (earnedMedal) {
      drawMetalMedal(g, medalX, y + 25, 28, earnedMedal, def.accent);
    } else {
      c.add(
        this.add
          .image(medalX, y + 31, 'medal-unearned')
          .setDisplaySize(48, 48)
          .setAlpha(0.72),
      );
    }

    g.lineStyle(1.5, COLORS.ink, 0.1);
    g.lineBetween(INFO_X, y + 72, HERO_X + HERO_W - 42, y + 72);

    c.add(
      this.add.text(INFO_X, y + 91, 'MEDAL PROGRESS', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: '700',
        color: toCss(def.accent),
      }).setLetterSpacing(2.4),
    );

    const medals = [
      ['BRONZE', tiers.bronze, 'bronze'],
      ['SILVER', tiers.silver, 'silver'],
      ['GOLD', tiers.gold, 'gold'],
    ] as const;
    const centers = [INFO_X + 74, INFO_X + 205, INFO_X + 336];
    this.dottedLine(g, centers[0] + 23, y + 140, centers[2] - 23);
    medals.forEach(([label, target, medalKind], index) => {
      const reached = best >= target;
      if (reached) {
        drawMetalMedal(g, centers[index], y + 140, 23, medalKind);
      } else {
        c.add(
          this.add
            .image(centers[index], y + 140, 'medal-unearned')
            .setDisplaySize(46, 46)
            .setAlpha(0.82),
        );
      }
      c.add(
        this.add
          .text(centers[index], y + 171, `${label} ${target}`, {
            fontFamily: FONT,
            fontSize: '9px',
            fontStyle: '700',
            color: toCss(COLORS.inkSoft),
          })
          .setOrigin(0.5)
          .setLetterSpacing(0.8),
      );
    });
  }

  private addPlayButton(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    def: AirportDef,
    daily: boolean,
    locked: boolean,
  ): void {
    const x = INFO_X;
    const y = HERO_Y + HERO_H - 76;
    const w = 420;
    const h = 58;
    longShadowRect(g, x + 3, y + 3, w - 6, h - 6, 9, locked ? 0.07 : 0.16);
    g.fillStyle(locked ? COLORS.concrete : def.accent, 1);
    g.fillRoundedRect(x, y, w, h, 13);
    if (!locked) {
      c.add(this.add.image(x + 42, y + h / 2, 'cta-plane').setDisplaySize(30, 27));
    }
    c.add(
      this.add
        .text(
          x + w / 2 + (locked ? 0 : 12),
          y + h / 2,
          locked
            ? 'LOCKED'
            : daily
              ? 'PLAY DAILY SHIFT'
              : `PLAY ${def.name.toUpperCase()}`,
          {
            fontFamily: FONT,
            fontSize: def.name.length > 14 ? '15px' : '18px',
            fontStyle: '700',
            color: toCss(locked ? COLORS.inkSoft : COLORS.paper),
          },
        )
        .setOrigin(0.5)
        .setLetterSpacing(1.7),
    );
    const hit = this.add
      .zone(x, y, w, h)
      .setOrigin(0)
      .setInteractive({ useHandCursor: !locked });
    hit.on('pointerdown', () => this.launchSelection());
    c.add(hit);
  }

  private buildTickets(): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const items = this.ticketItems();
    const positions =
      items[0].kind === 'daily'
        ? [86, 250, 399, 550, 703, 855, 1006, 1158, 1310, 1461]
        : [86, 211, 399, 550, 703, 855, 1006, 1158, 1310, 1461];

    items.forEach((item, itemIndex) => {
      const x = positions[itemIndex];
      const width = item.kind === 'daily' ? DAILY_TICKET_W : CITY_TICKET_W;
      const selected =
        item.kind === this.selection.kind &&
        (item.kind === 'daily' ||
          (this.selection.kind === 'airport' && item.index === this.selection.index));
      const def = item.kind === 'daily' ? dailyAirport() : AIRPORTS[item.index];
      const locked = item.kind === 'airport' && this.isLocked(item.index);
      const g = this.add.graphics();
      c.add(g);

      if (item.kind === 'daily') {
        this.drawDailyTicket(c, g, x, width, def, selected);
      } else {
        this.drawCityTicket(c, g, x, width, def, selected, locked);
      }

      const hit = this.add.zone(x, RAIL_Y, width, TICKET_H).setOrigin(0).setInteractive({
        useHandCursor: true,
      });
      hit.on('pointerdown', () => {
        sound.select();
        this.selection = item;
        this.renderSelection();
      });
      c.add(hit);
    });

    return c;
  }

  private ticketItems(): Selection[] {
    const daily = dailyAirport();
    if (daily.id === AIRPORTS[0].id) {
      return [
        { kind: 'daily' },
        ...AIRPORTS.slice(1).map((_, index) => ({ kind: 'airport', index: index + 1 }) as Selection),
      ];
    }
    return [
      { kind: 'airport', index: 0 },
      { kind: 'daily' },
      ...AIRPORTS.slice(1)
        .map((def, index) => ({ def, index: index + 1 }))
        .filter(({ def }) => def.id !== daily.id)
        .map(({ index }) => ({ kind: 'airport', index }) as Selection),
    ];
  }

  private drawStampBody(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: number,
    shadow = true,
  ): void {
    if (shadow) longShadowRect(g, x + 4, y + 6, w - 8, h - 10, 10, 0.14);
    g.fillStyle(fill, 1);
    g.fillRect(x + 4, y + 4, w - 8, h - 8);
    for (let px = x + 7; px <= x + w - 7; px += 7) {
      g.fillCircle(px, y + 4, 2.8);
      g.fillCircle(px, y + h - 4, 2.8);
    }
    for (let py = y + 7; py <= y + h - 7; py += 7) {
      g.fillCircle(x + 4, py, 2.8);
      g.fillCircle(x + w - 4, py, 2.8);
    }
  }

  private drawDottedFrame(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    color: number,
    alpha: number,
    dash = 4,
    gap = 4,
  ): void {
    g.lineStyle(1.15, color, alpha);
    for (let px = x; px < x + w; px += dash + gap) {
      const end = Math.min(px + dash, x + w);
      g.lineBetween(px, y, end, y);
      g.lineBetween(px, y + h, end, y + h);
    }
    for (let py = y; py < y + h; py += dash + gap) {
      const end = Math.min(py + dash, y + h);
      g.lineBetween(x, py, x, end);
      g.lineBetween(x + w, py, x + w, end);
    }
  }

  private drawCityTicket(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    x: number,
    w: number,
    def: AirportDef,
    selected: boolean,
    locked: boolean,
  ): void {
    const ticketY = selected ? RAIL_Y - 4 : RAIL_Y;
    if (selected) {
      longShadowRect(g, x + 5, ticketY + 7, w - 10, TICKET_H - 10, 11, 0.18);
      g.fillStyle(def.accent, 1);
      g.fillRoundedRect(x - 2, ticketY - 2, w + 4, TICKET_H + 4, 8);
      this.drawStampBody(
        g,
        x + 3,
        ticketY + 3,
        w - 6,
        TICKET_H - 6,
        COLORS.paper,
        false,
      );
      this.drawDottedFrame(
        g,
        x + 12,
        ticketY + 12,
        w - 24,
        TICKET_H - 24,
        def.accent,
        0.72,
        3,
        4,
      );
    } else {
      this.drawStampBody(g, x, ticketY, w, TICKET_H, COLORS.paper);
      g.lineStyle(1, COLORS.ink, 0.08);
      g.strokeRect(x + 4, ticketY + 4, w - 8, TICKET_H - 8);
      this.drawDottedFrame(
        g,
        x + 10,
        ticketY + 10,
        w - 20,
        TICKET_H - 20,
        COLORS.inkSoft,
        locked ? 0.18 : 0.32,
        3,
        4,
      );
    }

    c.add(
      this.add
        .text(x + w / 2, ticketY + 22, def.code, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: '700',
          color: toCss(selected ? def.accent : COLORS.ink),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.5),
    );
    const ticketTexture = `ticket-${def.id}`;
    if (this.textures.exists(ticketTexture)) {
      c.add(
        this.add
          .image(x + w / 2, ticketY + 81, ticketTexture)
          .setDisplaySize(76, 65)
          .setAlpha(locked ? 0.76 : 1),
      );
    } else {
      drawEmblem(g, def.id, x + w / 2, ticketY + 80, 0.7, locked ? 0.68 : 1);
    }

    if (locked) {
      const lx = x + w / 2;
      const ly = ticketY + TICKET_H - 5;
      g.fillStyle(COLORS.ink, 0.84);
      g.fillCircle(lx, ly, 15);
      g.lineStyle(2.2, COLORS.paper, 1);
      g.strokeRoundedRect(lx - 7, ly - 1, 14, 11, 3);
      g.beginPath();
      g.arc(lx, ly - 2, 5, Math.PI, 0, false);
      g.strokePath();
    }
  }

  private drawDailyTicket(
    c: Phaser.GameObjects.Container,
    g: Phaser.GameObjects.Graphics,
    x: number,
    w: number,
    def: AirportDef,
    selected: boolean,
  ): void {
    const gold = 0xc59e2b;
    this.drawStampBody(g, x, RAIL_Y - 7, w, TICKET_H + 14, 0xfff2c9);
    g.lineStyle(selected ? 2.8 : 1.5, gold, selected ? 1 : 0.72);
    g.strokeRect(x + 2, RAIL_Y - 5, w - 4, TICKET_H + 10);
    this.drawDottedFrame(
      g,
      x + 11,
      RAIL_Y + 3,
      w - 22,
      TICKET_H - 6,
      gold,
      0.72,
      4,
      4,
    );
    g.fillStyle(gold, 0.78);
    for (const [dx, dy] of [
      [15, 9],
      [w - 15, 9],
      [15, TICKET_H - 1],
      [w - 15, TICKET_H - 1],
    ]) {
      g.fillCircle(x + dx, RAIL_Y + dy, 2.2);
    }
    c.add(
      this.add
        .text(x + w / 2, RAIL_Y + 10, 'DAILY SHIFT', {
          fontFamily: FONT,
          fontSize: '10px',
          fontStyle: '700',
          color: toCss(gold),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.5),
    );
    c.add(
      this.add
        .text(x + w / 2, RAIL_Y + 38, def.code, {
          fontFamily: FONT,
          fontSize: '29px',
          fontStyle: '700',
          color: toCss(0xa77e17),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.5),
    );
    c.add(
      this.add
        .text(x + w / 2, RAIL_Y + 74, def.name.toUpperCase(), {
          fontFamily: FONT,
          fontSize: def.name.length > 12 ? '10px' : '12px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1),
    );
    c.add(
      this.add
        .text(x + w / 2, RAIL_Y + 109, this.shortDate(), {
          fontFamily: FONT,
          fontSize: '10px',
          fontStyle: '700',
          color: toCss(gold),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.4),
    );
  }

  private shortDate(): string {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
      .format(new Date())
      .toUpperCase();
  }

  private buildHowToButton(): void {
    const x = 665;
    const y = 939;
    const w = 270;
    const h = 50;
    const c = this.add.container(0, 0).setDepth(4);
    const g = this.add.graphics();
    longShadowRect(g, x + 3, y + 3, w - 6, h - 6, 9, 0.16);
    g.fillStyle(COLORS.paper, 0.97);
    g.fillRoundedRect(x, y, w, h, 12);
    g.lineStyle(2, COLORS.ink, 0.68);
    g.strokeRoundedRect(x, y, w, h, 12);
    c.add(g);
    c.add(this.add.image(x + 39, y + h / 2, 'book-icon').setDisplaySize(30, 30));
    c.add(
      this.add
        .text(x + 151, y + h / 2, 'HOW TO PLAY', {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setOrigin(0.5)
        .setLetterSpacing(2),
    );
    const hit = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      sound.select();
      this.scene.start('howto', { from: 'menu' });
    });
    c.add(hit);
  }

  private bindKeyboard(): void {
    const items = this.ticketItems();
    const selectedIndex = () =>
      items.findIndex(
        (item) =>
          item.kind === this.selection.kind &&
          (item.kind === 'daily' ||
            (this.selection.kind === 'airport' && item.index === this.selection.index)),
      );
    const move = (direction: number) => {
      const next = (selectedIndex() + direction + items.length) % items.length;
      this.selection = items[next];
      sound.select();
      this.renderSelection();
    };

    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    const onLeft = () => move(-1);
    const onRight = () => move(1);
    const onEnter = () => this.launchSelection();
    keyboard.on('keydown-LEFT', onLeft);
    keyboard.on('keydown-RIGHT', onRight);
    keyboard.on('keydown-ENTER', onEnter);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown-LEFT', onLeft);
      keyboard.off('keydown-RIGHT', onRight);
      keyboard.off('keydown-ENTER', onEnter);
    });
  }

  private launchSelection(): void {
    const { def, daily, locked } = this.current();
    if (locked) {
      sound.warn();
      return;
    }
    sound.confirm();
    if (daily) {
      const dKey = dateKey();
      this.scene.start('game', { airportId: def.id, seed: dailySeed(), daily: dKey });
      return;
    }
    this.scene.start('game', { airportId: def.id });
  }

  update(_time: number, delta: number) {
    if (!this.crossG) return;
    const dt = delta / 1000;
    this.nextCross -= dt;
    if (this.nextCross <= 0) {
      const fromLeft = Math.random() < 0.5;
      this.crossers.push({
        x: fromLeft ? -80 : WORLD.w + 80,
        y: 60 + Math.random() * 90,
        speed: (fromLeft ? 1 : -1) * (70 + Math.random() * 45),
        size: 11 + Math.random() * 5,
        trail: [],
      });
      this.nextCross = 7 + Math.random() * 5;
    }
    const g = this.crossG;
    g.clear();
    for (const cr of this.crossers) {
      cr.x += cr.speed * dt;
      if (cr.trail.length === 0 || Math.abs(cr.trail[cr.trail.length - 1].x - cr.x) > 16) {
        cr.trail.push({ x: cr.x, y: cr.y });
        if (cr.trail.length > 16) cr.trail.shift();
      }
      for (let i = 0; i < cr.trail.length - 1; i++) {
        g.lineStyle(2.4, COLORS.paper, (i / cr.trail.length) * 0.92);
        g.lineBetween(cr.trail[i].x, cr.trail[i].y, cr.trail[i + 1].x, cr.trail[i + 1].y);
      }
      const heading = cr.speed > 0 ? 0 : Math.PI;
      drawPlaneShape(g, cr.x + 7, cr.y + 8, heading, cr.size, COLORS.ink, 0.1, 'jet');
      drawPlaneShape(g, cr.x, cr.y, heading, cr.size, COLORS.ink, 0.78, 'jet');
    }
    this.crossers = this.crossers.filter((cr) => cr.x > -120 && cr.x < WORLD.w + 120);
  }
}
