import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { COLORS, drawDashedCircle, drawDart, FONT, toCss } from '../render/theme';
import { WORLD } from '../sim/constants';
import { getBest } from '../storage';
import { sound } from '../ui/Sound';

const CARD_W = 310;
const CARD_H = 250;
const CARD_GAP = 36;
const CARD_Y = 430;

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

  constructor() {
    super('menu');
  }

  create() {
    this.decoG = this.add.graphics().setDepth(0);
    this.orbiters = [
      { angle: 0.4, r: 360, speed: 0.14, size: 13 },
      { angle: 2.6, r: 430, speed: -0.1, size: 10 },
      { angle: 4.4, r: 300, speed: 0.19, size: 11 },
    ];
    this.hits = [];

    const ink = toCss(COLORS.ink);
    const soft = toCss(COLORS.inkSoft);

    this.add
      .text(WORLD.w / 2, 150, 'HOLDING PATTERN', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: '700',
        color: ink,
      })
      .setOrigin(0.5)
      .setLetterSpacing(10)
      .setDepth(2);
    this.add
      .text(WORLD.w / 2, 214, 'a tiny air-traffic game', {
        fontFamily: FONT,
        fontSize: '20px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const total = AIRPORTS.length * CARD_W + (AIRPORTS.length - 1) * CARD_GAP;
    const x0 = (WORLD.w - total) / 2;
    const cardG = this.add.graphics().setDepth(1);

    AIRPORTS.forEach((def, i) => {
      const x = x0 + i * (CARD_W + CARD_GAP);
      const prev = i > 0 ? AIRPORTS[i - 1] : null;
      const locked = prev !== null && getBest(prev.id) < prev.unlockScore;
      const best = getBest(def.id);
      this.hits.push({ x, y: CARD_Y, airportId: def.id, locked });

      cardG.fillStyle(COLORS.paper, 1);
      cardG.fillRoundedRect(x, CARD_Y, CARD_W, CARD_H, 18);
      cardG.lineStyle(2, COLORS.ink, 0.22);
      cardG.strokeRoundedRect(x, CARD_Y, CARD_W, CARD_H, 18);

      const alpha = locked ? 0.35 : 1;
      cardG.fillStyle(def.accent, alpha);
      cardG.fillCircle(x + 52, CARD_Y + 56, 26);
      this.add
        .text(x + 52, CARD_Y + 56, def.name[0], {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: '700',
          color: toCss(COLORS.paper),
        })
        .setOrigin(0.5)
        .setAlpha(locked ? 0.7 : 1)
        .setDepth(2);

      this.add
        .text(x + 30, CARD_Y + 104, def.name, {
          fontFamily: FONT,
          fontSize: '25px',
          fontStyle: '700',
          color: ink,
        })
        .setAlpha(locked ? 0.45 : 1)
        .setDepth(2);
      this.add
        .text(x + 30, CARD_Y + 138, def.tagline, {
          fontFamily: FONT,
          fontSize: '15px',
          color: soft,
        })
        .setAlpha(locked ? 0.5 : 1)
        .setDepth(2);

      if (locked) {
        this.add
          .text(x + 30, CARD_Y + 190, `reach ${prev!.unlockScore} flights\nat ${prev!.name} to unlock`, {
            fontFamily: FONT,
            fontSize: '15px',
            color: soft,
            lineSpacing: 4,
          })
          .setDepth(2);
      } else {
        const runwayCount = def.runways.length;
        this.add
          .text(
            x + 30,
            CARD_Y + 178,
            `${runwayCount} runway${runwayCount > 1 ? 's' : ''} · ${def.gates.length} gates`,
            { fontFamily: FONT, fontSize: '14px', color: soft },
          )
          .setDepth(2);
        this.add
          .text(x + 30, CARD_Y + 204, best > 0 ? `best  ${best}` : 'not yet played', {
            fontFamily: FONT,
            fontSize: '16px',
            fontStyle: '700',
            color: best > 0 ? toCss(def.accent) : soft,
          })
          .setDepth(2);
      }
    });

    this.add
      .text(
        WORLD.w / 2,
        820,
        'tap a plane, then a runway to clear it to land — or a dashed circle to make it wait',
        { fontFamily: FONT, fontSize: '17px', color: soft },
      )
      .setOrigin(0.5)
      .setDepth(2);
    this.add
      .text(WORLD.w / 2, 852, 'planes that run out of fuel — or into each other — end your shift', {
        fontFamily: FONT,
        fontSize: '17px',
        color: soft,
      })
      .setOrigin(0.5)
      .setDepth(2);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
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
    const dt = delta / 1000;
    this.decoG.clear();
    const cx = WORLD.w / 2;
    const cy = 170;
    drawDashedCircle(this.decoG, cx, cy, 360, COLORS.inkSoft, 1.5, 0.22, 5, 13);
    drawDashedCircle(this.decoG, cx, cy, 430, COLORS.inkSoft, 1.5, 0.16, 5, 15);
    for (const o of this.orbiters) {
      o.angle += o.speed * dt;
      const x = cx + Math.cos(o.angle) * o.r;
      const y = cy + Math.sin(o.angle) * o.r;
      const heading = o.angle + (o.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      drawDart(this.decoG, x, y, heading, o.size, COLORS.ink, 0.5);
    }
  }
}
