import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { COLORS, drawDart, drawDashedCircle, FONT, toCss } from '../render/theme';
import { RESERVE_FUEL, WORLD } from '../sim/constants';
import type { Plane } from '../sim/Plane';
import type { Runway } from '../sim/Runway';
import { SILENT_DENY, Simulation } from '../sim/Simulation';
import type { AirportDef, SimEvent } from '../sim/types';
import { setBest } from '../storage';
import { Hud } from '../ui/Hud';
import { sound } from '../ui/Sound';

const STEP = 1 / 60;

export class GameScene extends Phaser.Scene {
  private sim!: Simulation;
  private def!: AirportDef;
  private staticG!: Phaser.GameObjects.Graphics;
  private g!: Phaser.GameObjects.Graphics;
  private fogG!: Phaser.GameObjects.Graphics;
  private hud!: Hud;
  private airportId!: string;
  private selectedId: string | null = null;
  private acc = 0;
  private paused = false;
  private overElapsed = 0;
  private denyFlash: { runwayId: string; until: number } | null = null;
  private runwayLabels!: Map<string, Phaser.GameObjects.Text>;
  private planeLabels!: Map<string, Phaser.GameObjects.Text>;

  constructor() {
    super('game');
  }

  init(data: { airportId: string }) {
    this.airportId = data.airportId;
  }

  create() {
    this.def = AIRPORTS.find((a) => a.id === this.airportId)!;
    this.sim = new Simulation(this.def, { seed: Date.now() % 2147483647 });
    this.selectedId = null;
    this.acc = 0;
    this.paused = false;
    this.overElapsed = 0;
    this.denyFlash = null;
    this.runwayLabels = new Map();
    this.planeLabels = new Map();

    this.staticG = this.add.graphics().setDepth(0);
    this.g = this.add.graphics().setDepth(2);
    this.fogG = this.add.graphics().setDepth(6);
    this.drawStatic();

    for (const rw of this.sim.runways) {
      const label = this.add
        .text(0, 0, rw.name(), {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
        })
        .setOrigin(0.5)
        .setAlpha(0.85)
        .setDepth(3);
      this.runwayLabels.set(rw.id, label);
    }

    this.hud = new Hud(this, this.def);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__sim = this.sim;
    }

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p.x, p.y));
    this.input.keyboard!.on('keydown-SPACE', () => {
      if (!this.sim.over) this.paused = !this.paused;
    });
    this.input.keyboard!.on('keydown-ESC', () => {
      this.selectedId = null;
    });
    this.input.keyboard!.on('keydown-M', () => {
      const muted = sound.toggleMute();
      this.hud.toast(muted ? 'sound off' : 'sound on', 'info');
    });
  }

  update(time: number, delta: number) {
    const dtReal = Math.min(delta / 1000, 0.05);
    if (this.sim.over) {
      this.overElapsed += dtReal;
      this.draw(time);
      if (this.overElapsed > 1.8) this.finish();
      return;
    }
    if (!this.paused) {
      this.acc += dtReal;
      let guard = 0;
      while (this.acc >= STEP && guard++ < 8) {
        this.sim.update(STEP);
        this.acc -= STEP;
      }
      for (const e of this.sim.drainEvents()) this.handleEvent(e);
    }
    this.hud.update(this.sim, this.paused);
    this.draw(time);
  }

  private handleEvent(e: SimEvent) {
    switch (e.kind) {
      case 'toast':
        this.hud.toast(e.text, e.tone);
        break;
      case 'cleared':
        sound.confirm();
        break;
      case 'landed':
        sound.landed();
        break;
      case 'departed':
        sound.departed();
        break;
      case 'goaround':
        sound.warn();
        break;
      case 'lowfuel':
        sound.lowFuel();
        break;
      case 'cancelled':
        sound.cancel();
        break;
      case 'gameover':
        sound.crash();
        this.selectedId = null;
        break;
    }
  }

  private finish() {
    const s = this.sim.scoring;
    const over = this.sim.over!;
    const newBest = setBest(this.airportId, s.score);
    this.scene.start('gameover', {
      airportId: this.airportId,
      score: s.score,
      cause: over.cause,
      text: over.text,
      newBest,
      time: this.sim.t,
      stats: {
        landings: s.landings,
        departures: s.departures,
        cancellations: s.cancellations,
        goArounds: s.goArounds,
      },
    });
  }

  private selected(): Plane | null {
    if (!this.selectedId) return null;
    const p = this.sim.plane(this.selectedId);
    if (!p || !p.isCommandable) {
      this.selectedId = null;
      return null;
    }
    return p;
  }

  // ---------- input ----------

  private onPointerDown(x: number, y: number) {
    if (this.sim.over || this.paused) return;
    const sel = this.selected();
    if (sel && this.tryCommand(sel, x, y)) return;
    const plane = this.sim.commandablePlaneAt(x, y);
    if (plane && plane.id !== this.selectedId) {
      this.selectedId = plane.id;
      sound.select();
      return;
    }
    this.selectedId = null;
  }

  private tryCommand(sel: Plane, x: number, y: number): boolean {
    for (const rw of this.sim.runways) {
      if (this.distToRunway(rw, x, y) > 40) continue;
      const reason =
        sel.state === 'READY'
          ? this.sim.takeoffDenyReason(sel, rw)
          : this.sim.landDenyReason(sel, rw);
      if (reason === null) {
        const ok =
          sel.state === 'READY'
            ? this.sim.commandTakeoff(sel.id, rw.id)
            : this.sim.commandLand(sel.id, rw.id);
        if (ok) this.selectedId = null;
        return ok;
      }
      if (reason !== SILENT_DENY) {
        this.hud.toast(reason, 'warn');
        sound.warn();
        this.denyFlash = { runwayId: rw.id, until: this.time.now + 500 };
        return true; // click consumed by an invalid target
      }
    }
    for (const h of this.sim.holds) {
      if (Math.hypot(h.def.x - x, h.def.y - y) > h.def.radius + 24) continue;
      const reason = this.sim.holdDenyReason(sel, h);
      if (reason === null) {
        this.sim.commandHold(sel.id, h.id);
        this.selectedId = null;
        return true;
      }
      if (reason !== SILENT_DENY) {
        this.hud.toast(reason, 'warn');
        sound.warn();
        return true;
      }
    }
    return false;
  }

  private distToRunway(rw: Runway, x: number, y: number): number {
    const a = rw.threshold();
    const b = rw.rolloutEnd();
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len2 = abx * abx + aby * aby;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / len2));
    return Math.hypot(x - (a.x + abx * t), y - (a.y + aby * t));
  }

  // ---------- drawing ----------

  private drawStatic() {
    const g = this.staticG;
    g.clear();

    drawDashedCircle(
      g,
      this.def.center.x,
      this.def.center.y,
      this.def.ringRadius,
      COLORS.inkSoft,
      1.5,
      0.28,
      4,
      14,
    );

    if (this.def.terrain) {
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const y = (WORLD.h / n) * i;
        const x = 95 + (i % 3 === 0 ? 55 : i % 3 === 1 ? -25 : 15);
        pts.push({ x, y });
      }
      pts.push({ x: 0, y: WORLD.h });
      g.fillStyle(COLORS.ink, 0.06);
      g.fillPoints(pts, true);
      g.lineStyle(2, COLORS.ink, 0.16);
      for (let i = 1; i < pts.length - 2; i++) {
        g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }
    }

    const xs = this.def.gates.map((gt) => gt.x);
    const ys = this.def.gates.map((gt) => gt.y);
    const pad = 38;
    const bx = Math.min(...xs) - pad;
    const by = Math.min(...ys) - pad;
    const bw = Math.max(...xs) - Math.min(...xs) + pad * 2;
    const bh = Math.max(...ys) - Math.min(...ys) + pad * 2;
    g.fillStyle(COLORS.paper, 0.85);
    g.fillRoundedRect(bx, by, bw, bh, 22);
    g.lineStyle(2, COLORS.ink, 0.3);
    g.strokeRoundedRect(bx, by, bw, bh, 22);
  }

  private draw(time: number) {
    const t = time / 1000;
    const g = this.g;
    const sim = this.sim;
    const sel = this.selected();
    g.clear();

    for (const h of sim.holds) {
      drawDashedCircle(g, h.def.x, h.def.y, h.def.radius, COLORS.inkSoft, 2, 0.75, 9, 8);
      for (let i = 0; i < h.def.capacity; i++) {
        const a = -Math.PI / 2 + (i - (h.def.capacity - 1) / 2) * 0.32;
        const px = h.def.x + Math.cos(a) * (h.def.radius + 15);
        const py = h.def.y + Math.sin(a) * (h.def.radius + 15);
        if (i < h.members.length) {
          g.fillStyle(COLORS.ink, 0.7);
          g.fillCircle(px, py, 3.4);
        } else {
          g.lineStyle(1.5, COLORS.inkSoft, 0.7);
          g.strokeCircle(px, py, 3.4);
        }
      }
      if (sel && sim.canHold(sel, h)) {
        const pulse = 0.45 + 0.3 * Math.sin(t * 7);
        drawDashedCircle(g, h.def.x, h.def.y, h.def.radius + 10, this.def.accent, 3, pulse, 12, 9);
      }
    }

    for (const rw of sim.runways) this.drawRunway(rw, sel, t);

    for (const gate of sim.gates) {
      g.lineStyle(2, COLORS.ink, 0.55);
      g.strokeCircle(gate.def.x, gate.def.y, 15);
      const occupant = gate.reservedBy ? sim.plane(gate.reservedBy) : null;
      if (occupant && occupant.state === 'AT_GATE') {
        const frac = 1 - occupant.gateTimer / occupant.p.turnaround;
        g.lineStyle(3.5, this.def.accent, 0.9);
        g.beginPath();
        g.arc(gate.def.x, gate.def.y, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        g.strokePath();
      }
      if (occupant && occupant.state === 'READY') {
        const isLate = occupant.isDelayed(sim.t);
        const pulse = 0.5 + 0.4 * Math.sin(t * (isLate ? 10 : 5));
        g.lineStyle(3.5, isLate ? COLORS.warn : this.def.accent, pulse);
        g.strokeCircle(gate.def.x, gate.def.y, 21);
      }
    }

    for (const p of sim.planes) this.drawPlane(p, sel, t);

    if (sel) {
      g.lineStyle(2.5, COLORS.ink, 0.9);
      g.strokeCircle(sel.pos.x, sel.pos.y, sel.p.radius + 11);
    }

    if (!sim.over) {
      const { warnings } = sim.contacts();
      for (const w of warnings) {
        const blink = 0.35 + 0.4 * Math.sin(t * 12);
        g.lineStyle(2.5, COLORS.danger, blink);
        g.strokeCircle(w.a.pos.x, w.a.pos.y, w.a.p.radius + 8);
        g.strokeCircle(w.b.pos.x, w.b.pos.y, w.b.p.radius + 8);
        g.lineStyle(1.5, COLORS.danger, blink * 0.7);
        g.lineBetween(w.a.pos.x, w.a.pos.y, w.b.pos.x, w.b.pos.y);
      }
    }

    this.fogG.clear();
    if (sim.fogActive) {
      this.fogG.fillStyle(0xdedbd2, 0.42);
      this.fogG.fillRect(0, 0, WORLD.w, WORLD.h);
    }

    if (sim.over) {
      const e = this.overElapsed;
      if (e < 0.25) {
        this.fogG.fillStyle(COLORS.danger, 0.28 * (1 - e / 0.25));
        this.fogG.fillRect(0, 0, WORLD.w, WORLD.h);
      }
      for (let i = 0; i < 3; i++) {
        const r = Math.max(0, e - i * 0.14) * 260;
        if (r <= 0) continue;
        const alpha = Math.max(0, 0.85 - e * 0.55 - i * 0.12);
        g.lineStyle(4 - i, i === 0 ? COLORS.danger : COLORS.ink, alpha);
        g.strokeCircle(sim.over.at.x, sim.over.at.y, r);
      }
      this.fogG.fillStyle(COLORS.bg, Math.min(0.5, e * 0.35));
      this.fogG.fillRect(0, 0, WORLD.w, WORLD.h);
    }

    this.syncPlaneLabels(sel);
  }

  private drawRunway(rw: Runway, sel: Plane | null, t: number) {
    const g = this.g;
    const sim = this.sim;
    const closed = rw.isClosed(sim.t);
    const len = rw.def.length;
    const w = 26;
    const angle = rw.angle();

    g.save();
    g.translateCanvas(rw.def.x, rw.def.y);
    g.rotateCanvas(angle);

    g.fillStyle(COLORS.ink, closed ? 0.22 : 0.88);
    g.fillRoundedRect(-len / 2, -w / 2, len, w, 9);

    if (!closed) {
      g.fillStyle(COLORS.bg, 0.85);
      for (let x = -len / 2 + 22; x < len / 2 - 26; x += 27) {
        g.fillRect(x, -1.5, 13, 3);
      }
      g.fillRect(-len / 2 + 8, -w / 2 + 5, 4, w - 10);
      const cx = len * 0.3;
      g.fillTriangle(cx + 9, 0, cx - 2, -6, cx - 2, 6);
    }

    const valid =
      sel !== null &&
      (sel.state === 'READY' ? sim.canTakeoff(sel, rw) : sim.canLand(sel, rw));
    if (valid) {
      const pulse = 0.45 + 0.3 * Math.sin(t * 7);
      g.lineStyle(3, this.def.accent, pulse);
      g.strokeRoundedRect(-len / 2 - 9, -w / 2 - 9, len + 18, w + 18, 13);
    }

    if (this.denyFlash && this.denyFlash.runwayId === rw.id) {
      const left = this.denyFlash.until - this.time.now;
      if (left > 0) {
        g.lineStyle(3, COLORS.danger, (left / 500) * 0.9);
        g.strokeRoundedRect(-len / 2 - 9, -w / 2 - 9, len + 18, w + 18, 13);
      } else {
        this.denyFlash = null;
      }
    }

    g.restore();

    if (closed) {
      g.lineStyle(4, COLORS.danger, 0.8);
      const s = 11;
      g.lineBetween(rw.def.x - s, rw.def.y - s, rw.def.x + s, rw.def.y + s);
      g.lineBetween(rw.def.x - s, rw.def.y + s, rw.def.x + s, rw.def.y - s);
    }

    const label = this.runwayLabels.get(rw.id)!;
    const thr = rw.threshold();
    const d = rw.dir();
    label.setText(rw.name());
    label.setPosition(thr.x - d.x * 30, thr.y - d.y * 30);
    label.setAlpha(closed ? 0.35 : 0.85);
  }

  private drawPlane(p: Plane, sel: Plane | null, t: number) {
    const g = this.g;
    if (p.state === 'GONE') return;
    const departing = ['READY', 'TAXI_OUT', 'TAKEOFF', 'OUTBOUND', 'AT_GATE'].includes(p.state);
    const color = departing ? this.def.accent : COLORS.ink;
    const scale = p.onGround ? 0.82 : 1;
    const size = p.p.radius * 1.35 * scale;
    drawDart(g, p.pos.x, p.pos.y, p.heading, size, color, p.onGround ? 0.92 : 1);

    if (p.lowFuel) {
      const frac = Math.max(0, p.fuel / RESERVE_FUEL);
      const blink = p.fuel < 12 ? 0.45 + 0.5 * Math.sin(t * 11) : 0.9;
      g.lineStyle(3.5, COLORS.danger, blink);
      g.beginPath();
      g.arc(p.pos.x, p.pos.y, p.p.radius + 8, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      g.strokePath();
    }

    if (sel === p && p.burnsFuel) {
      const frac = Math.max(0, p.fuel / p.maxFuel);
      const bw = 30;
      const bx = p.pos.x - bw / 2;
      const by = p.pos.y + p.p.radius + 16;
      g.fillStyle(COLORS.ink, 0.15);
      g.fillRect(bx, by, bw, 4);
      const fc = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.warn : COLORS.danger;
      g.fillStyle(fc, 0.95);
      g.fillRect(bx, by, bw * frac, 4);
    }
  }

  private syncPlaneLabels(sel: Plane | null) {
    const needed = new Set<string>();
    for (const p of this.sim.planes) {
      if (p.state === 'GONE') continue;
      const show = sel === p || p.lowFuel || p.isDelayed(this.sim.t);
      if (!show) continue;
      needed.add(p.id);
      let label = this.planeLabels.get(p.id);
      if (!label) {
        label = this.add
          .text(0, 0, p.code, {
            fontFamily: FONT,
            fontSize: '13px',
            fontStyle: '500',
            color: toCss(COLORS.ink),
          })
          .setOrigin(0.5)
          .setAlpha(0.8)
          .setDepth(4);
        this.planeLabels.set(p.id, label);
      }
      label.setPosition(p.pos.x, p.pos.y - p.p.radius - 18);
    }
    for (const [id, label] of this.planeLabels) {
      if (!needed.has(id)) {
        label.destroy();
        this.planeLabels.delete(id);
      }
    }
  }
}
