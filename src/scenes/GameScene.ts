import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';
import { drawScenery } from '../render/scenery';
import {
  COLORS,
  drawDashedCircle,
  drawPlaneShape,
  FONT,
  toCss,
  type PlaneKind,
} from '../render/theme';
import { medalFor, type Medal } from '../meta';
import { setupCamera } from '../render/dpr';
import { APPROACH_DIST, RESERVE_FUEL, WORLD } from '../sim/constants';
import { dist, quadBezier, type Vec } from '../sim/math';
import { mulberry32 } from '../sim/rng';
import type { Plane } from '../sim/Plane';
import type { Runway } from '../sim/Runway';
import { SILENT_DENY, Simulation } from '../sim/Simulation';
import type { AirportDef, PlaneState, SimEvent } from '../sim/types';
import { setBest } from '../storage';
import { Hud } from '../ui/Hud';
import { sound } from '../ui/Sound';
import {
  DAY_CYCLE_SECONDS,
  randomStartMinute,
  timeOfDayAt,
  type TimeOfDaySnapshot,
} from '../ui/timeOfDay';

const STEP = 1 / 60;
const TUTOR_UNTIL = 300; // descriptive labels during the first 5 minutes
const EDGE_WARNING_DISTANCE = 260;

const STATE_DESC: Record<PlaneState, string> = {
  INBOUND: 'inbound',
  ORBITING: 'circling — needs clearance',
  HOLDING: 'holding',
  ON_APPROACH: 'cleared to land',
  LANDING: 'landing',
  TAXI_IN: 'taxiing to gate',
  AT_GATE: 'unloading',
  READY: 'ready for takeoff',
  TAXI_OUT: 'taxiing out',
  TAKEOFF: 'taking off',
  OUTBOUND: 'departing',
  GONE: '',
};

const PILL_BG = 'rgba(255,253,247,0.85)';

export class GameScene extends Phaser.Scene {
  private sim!: Simulation;
  private def!: AirportDef;
  private staticG!: Phaser.GameObjects.Graphics;
  private timeG!: Phaser.GameObjects.Graphics;
  private g!: Phaser.GameObjects.Graphics;
  private fogG!: Phaser.GameObjects.Graphics;
  private hud!: Hud;
  private edgeWarningText!: Phaser.GameObjects.Text;
  private airportId!: string;
  private selectedId: string | null = null;
  private acc = 0;
  private paused = false;
  private overElapsed = 0;
  private denyFlash: { runwayId: string; until: number } | null = null;
  private runwayLabels!: Map<string, Phaser.GameObjects.Text>;
  private planeLabels!: Map<string, Phaser.GameObjects.Text>;
  private captions!: Map<string, { text: string; until: number }>;
  private tutorialTexts!: Phaser.GameObjects.Text[];
  private trails!: Map<string, Vec[]>;
  private puffs!: { x: number; y: number; t0: number }[];
  private samples!: number[];
  private nextSampleAt = 0;
  private startSeed: number | null = null;
  private dailyKey: string | null = null;
  private timeStartMinute = 0;
  private speed = 1;

  constructor() {
    super('game');
  }

  init(data: { airportId: string; seed?: number; daily?: string }) {
    this.airportId = data.airportId;
    this.startSeed = data.seed ?? null;
    this.dailyKey = data.daily ?? null;
  }

  create() {
    setupCamera(this);
    this.def = AIRPORTS.find((a) => a.id === this.airportId)!;
    this.sim = new Simulation(this.def, {
      seed: this.startSeed ?? Date.now() % 2147483647,
    });
    this.selectedId = null;
    this.acc = 0;
    this.paused = false;
    this.overElapsed = 0;
    this.denyFlash = null;
    this.runwayLabels = new Map();
    this.planeLabels = new Map();
    this.captions = new Map();
    this.tutorialTexts = [];
    this.trails = new Map();
    this.puffs = [];
    this.samples = [];
    this.nextSampleAt = 5;
    // seeded runs (daily shift, dev shortcut) get a deterministic time of day
    this.timeStartMinute =
      this.startSeed !== null
        ? randomStartMinute(mulberry32(this.startSeed))
        : randomStartMinute();

    this.staticG = this.add.graphics().setDepth(0);
    this.timeG = this.add.graphics().setDepth(1.5);
    this.g = this.add.graphics().setDepth(2);
    this.fogG = this.add.graphics().setDepth(6);
    drawScenery(this.staticG, this.def);

    if (this.def.waterLabel) {
      const wl = this.def.waterLabel;
      this.add
        .text(wl.x, wl.y, wl.text, {
          fontFamily: FONT,
          fontSize: '21px',
          fontStyle: '500',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setAlpha(0.75)
        .setLetterSpacing(7)
        .setRotation(((wl.angleDeg ?? 0) * Math.PI) / 180)
        .setDepth(1);
    }

    for (const rw of this.sim.runways) {
      const label = this.add
        .text(0, 0, rw.name(), {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: '700',
          color: toCss(COLORS.ink),
          backgroundColor: PILL_BG,
        })
        .setPadding(6, 2, 6, 2)
        .setOrigin(0.5)
        .setDepth(3);
      this.runwayLabels.set(rw.id, label);
    }

    this.speed = 1;
    this.createTutorialLabels();
    this.hud = new Hud(this, this.def, () => this.cycleSpeed());
    this.edgeWarningText = this.add
      .text(WORLD.w / 2, 80, '', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: '700',
        color: toCss(COLORS.danger),
        backgroundColor: 'rgba(255,253,247,0.9)',
      })
      .setPadding(10, 5, 10, 5)
      .setOrigin(0.5, 0)
      .setLetterSpacing(2)
      .setDepth(9)
      .setVisible(false);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__sim = this.sim;
      (window as unknown as Record<string, unknown>).__scene = this;
      (window as unknown as Record<string, unknown>).__timeOfDay = {
        startMinute: this.timeStartMinute,
        cycleSeconds: DAY_CYCLE_SECONDS,
      };
    }

    this.input.once('pointerdown', () => sound.startAmbient());
    this.input.keyboard!.once('keydown', () => sound.startAmbient());
    this.events.once('shutdown', () => sound.stopAmbient());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) =>
      this.onPointerDown(p.worldX, p.worldY),
    );
    const kb = this.input.keyboard!;
    kb.on('keydown-SPACE', () => {
      if (!this.sim.over) this.paused = !this.paused;
    });
    kb.on('keydown-ESC', () => {
      this.selectedId = null;
    });
    kb.on('keydown-M', () => {
      const muted = sound.toggleMute();
      this.hud.toast(muted ? 'sound off' : 'sound on', 'info');
    });
    kb.on('keydown-S', () => this.cycleSelection(1));
    kb.on('keydown-LEFT', () => this.keyDirection(Math.PI, 'WEST'));
    kb.on('keydown-RIGHT', () => this.keyDirection(0, 'EAST'));
    kb.on('keydown-UP', () => this.keyDirection(-Math.PI / 2, 'NORTH'));
    kb.on('keydown-DOWN', () => this.keyDirection(Math.PI / 2, 'SOUTH'));
    kb.on('keydown-F', () => this.cycleSpeed());
    kb.on('keydown-R', () => this.keyRunway(null));
    kb.on('keydown-H', () => this.keyHold());
    (['ONE', 'TWO', 'THREE', 'FOUR'] as const).forEach((key, i) => {
      kb.on(`keydown-${key}`, () => this.keyRunway(i));
    });
  }

  private createTutorialLabels() {
    const pill = (x: number, y: number, text: string) => {
      const t = this.add
        .text(x, y, text, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: '500',
          color: '#6b665e',
          backgroundColor: 'rgba(255,253,247,0.78)',
          align: 'center',
        })
        .setPadding(7, 3, 7, 3)
        .setOrigin(0.5)
        .setDepth(4);
      this.tutorialTexts.push(t);
    };
    const c = this.def.center;
    pill(c.x, c.y - this.def.ringRadius - 22, 'uncleared arrivals circle this ring');
    for (const h of this.def.holds) {
      pill(h.x, h.y + h.radius + 26, 'holding pattern');
    }
    const gxs = this.def.gates.map((gt) => gt.x);
    const gys = this.def.gates.map((gt) => gt.y);
    pill(
      (Math.min(...gxs) + Math.max(...gxs)) / 2,
      Math.max(...gys) + 118,
      'gates — planes unload and board here',
    );
    const r0 = this.sim.runways[0];
    const a = r0.angle();
    pill(
      r0.def.x - Math.sin(a) * 58,
      r0.def.y + Math.cos(a) * 58,
      'runway — select a plane, then click here (or press R)',
    );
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
      this.acc += dtReal * this.speed;
      let guard = 0;
      while (this.acc >= STEP && guard++ < 12) {
        this.sim.update(STEP);
        this.acc -= STEP;
      }
      for (const e of this.sim.drainEvents()) this.handleEvent(e);
      if (this.sim.t >= this.nextSampleAt) {
        this.samples.push(this.sim.airborneCount());
        this.nextSampleAt += 5;
      }
    }
    this.updateTutorialFade();
    this.hud.update(this.sim, this.paused, this.currentTimeOfDay(), this.speed);
    this.draw(time);
  }

  private cycleSpeed() {
    if (this.sim.over) return;
    this.speed = this.speed >= 4 ? 1 : this.speed + 1;
    sound.select();
  }

  private currentTimeOfDay(): TimeOfDaySnapshot {
    return timeOfDayAt(this.timeStartMinute, this.sim.t);
  }

  private updateTutorialFade() {
    if (this.tutorialTexts.length === 0) return;
    const t = this.sim.t;
    if (t <= TUTOR_UNTIL - 12) return;
    const alpha = Math.max(0, (TUTOR_UNTIL - t) / 12);
    if (alpha <= 0) {
      for (const txt of this.tutorialTexts) txt.destroy();
      this.tutorialTexts = [];
      return;
    }
    for (const txt of this.tutorialTexts) txt.setAlpha(alpha);
  }

  private setCaption(planeId: string, text: string) {
    this.captions.set(planeId, { text, until: this.sim.t + 5 });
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
        this.puffs.push({ x: e.at.x, y: e.at.y, t0: this.time.now });
        this.scorePop(e.at, e.points);
        break;
      case 'departed':
        sound.departed();
        this.scorePop({ x: WORLD.w - 64, y: 96 }, e.points);
        break;
      case 'emergency':
        this.setCaption(e.planeId, 'MAYDAY — get it down first');
        sound.lowFuel();
        break;
      case 'vipflight':
        this.setCaption(e.planeId, 'VIP — worth triple');
        break;
      case 'orbiting':
        // don't clobber a fresher caption (e.g. a go-around notice)
        if (!this.captions.has(e.planeId)) {
          this.setCaption(e.planeId, 'circling — give it a runway or a hold');
        }
        break;
      case 'goaround':
        this.setCaption(e.planeId, 'going around — runway unavailable');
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

  private scorePop(at: Vec, points: number) {
    const pop = this.add
      .text(at.x, at.y - 8, `+${points}`, {
        fontFamily: FONT,
        fontSize: points > 1 ? '24px' : '19px',
        fontStyle: '700',
        color: toCss(points > 1 ? COLORS.warn : COLORS.good),
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({
      targets: pop,
      y: at.y - 46,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => pop.destroy(),
    });
  }

  private finish() {
    const s = this.sim.scoring;
    const over = this.sim.over!;
    const newBest = setBest(this.airportId, s.score);
    const dailyBest = this.dailyKey ? setBest(`daily-${this.dailyKey}`, s.score) : false;
    const medal: Medal = medalFor(this.def, s.score);
    this.scene.start('gameover', {
      airportId: this.airportId,
      score: s.score,
      reason: over.reason,
      text: over.text,
      newBest: newBest || dailyBest,
      medal,
      daily: this.dailyKey,
      samples: this.samples,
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

  private commandList(): Plane[] {
    return this.sim.planes
      .filter((p) => p.isCommandable && (p.state === 'READY' || p.hasEnteredAirspace))
      .sort((a, b) => this.urgency(a) - this.urgency(b));
  }

  private urgency(p: Plane): number {
    // fuel-critical arrivals first, then waiting departures; planes already
    // cleared to land come last — they only need attention to abort to a hold
    if (p.state === 'ON_APPROACH') return 500000 + p.fuel;
    if (p.state === 'READY') return 100000 + p.readySince;
    return p.fuel;
  }

  private cycleSelection(dir: number) {
    if (this.sim.over || this.paused) return;
    const list = this.commandList();
    if (list.length === 0) return;
    const idx = list.findIndex((p) => p.id === this.selectedId);
    const next =
      idx === -1
        ? dir > 0
          ? list[0]
          : list[list.length - 1]
        : list[(idx + dir + list.length) % list.length];
    this.selectedId = next.id;
    sound.select();
  }

  private keyDirection(heading: number, label: string) {
    if (this.sim.over || this.paused) return;
    const sel = this.selected();
    if (!sel) {
      this.hud.toast('Select an aircraft first — click it or press S', 'info');
      sound.warn();
      return;
    }
    if (!this.sim.commandHeading(sel.id, heading)) {
      this.hud.toast('Direction commands are for aircraft in flight', 'warn');
      sound.warn();
      return;
    }
    this.setCaption(sel.id, `heading ${label.toLowerCase()}`);
  }

  private keyRunway(index: number | null) {
    if (this.sim.over || this.paused) return;
    const sel = this.selected();
    if (!sel) {
      this.cycleSelection(1);
      return;
    }
    const load = (rw: Runway) =>
      this.sim.planes.filter(
        (p) =>
          p.runwayId === rw.id &&
          ['ON_APPROACH', 'LANDING', 'TAXI_OUT', 'TAKEOFF'].includes(p.state),
      ).length;
    const candidates =
      index !== null
        ? this.sim.runways[index]
          ? [this.sim.runways[index]]
          : []
        : [...this.sim.runways].sort((a, b) => load(a) - load(b));
    let firstReason: string | null = null;
    for (const rw of candidates) {
      const reason =
        sel.state === 'READY'
          ? this.sim.takeoffDenyReason(sel, rw)
          : this.sim.landDenyReason(sel, rw);
      if (reason === null) {
        if (sel.state === 'READY') this.sim.commandTakeoff(sel.id, rw.id);
        else this.sim.commandLand(sel.id, rw.id);
        this.selectedId = null;
        return;
      }
      if (reason !== SILENT_DENY && !firstReason) firstReason = reason;
    }
    if (firstReason) {
      this.hud.toast(firstReason, 'warn');
      sound.warn();
    }
  }

  private keyHold() {
    if (this.sim.over || this.paused) return;
    const sel = this.selected();
    if (!sel) {
      this.cycleSelection(1);
      return;
    }
    const holds = [...this.sim.holds].sort(
      (a, b) =>
        dist(sel.pos, { x: a.def.x, y: a.def.y }) - dist(sel.pos, { x: b.def.x, y: b.def.y }),
    );
    let firstReason: string | null = null;
    for (const h of holds) {
      const reason = this.sim.holdDenyReason(sel, h);
      if (reason === null) {
        this.sim.commandHold(sel.id, h.id);
        this.selectedId = null;
        return;
      }
      if (reason !== SILENT_DENY && !firstReason) firstReason = reason;
    }
    if (firstReason) {
      this.hud.toast(firstReason, 'warn');
      sound.warn();
    }
  }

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
      if (this.distToRunway(rw, x, y) > 42) continue;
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
        return true;
      }
    }
    for (const h of this.sim.holds) {
      if (Math.hypot(h.def.x - x, h.def.y - y) > h.def.radius + 26) continue;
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

  private draw(time: number) {
    const t = time / 1000;
    const g = this.g;
    const sim = this.sim;
    const sel = this.selected();
    g.clear();
    this.drawTimeOfDay();

    for (const h of sim.holds) {
      g.fillStyle(COLORS.paper, 0.3);
      g.fillCircle(h.def.x, h.def.y, h.def.radius + 18);
      drawDashedCircle(g, h.def.x, h.def.y, h.def.radius, COLORS.ink, 2, 0.7, 9, 8);
      for (let i = 0; i < h.def.capacity; i++) {
        const a = -Math.PI / 2 + (i - (h.def.capacity - 1) / 2) * 0.32;
        const px = h.def.x + Math.cos(a) * (h.def.radius + 13);
        const py = h.def.y + Math.sin(a) * (h.def.radius + 13);
        if (i < h.members.length) {
          g.fillStyle(COLORS.ink, 0.7);
          g.fillCircle(px, py, 3.4);
        } else {
          g.lineStyle(1.5, COLORS.ink, 0.45);
          g.strokeCircle(px, py, 3.4);
        }
      }
      if (sel && sim.canHold(sel, h)) {
        const pulse = 0.5 + 0.32 * Math.sin(t * 7);
        drawDashedCircle(g, h.def.x, h.def.y, h.def.radius + 10, this.def.accent, 3.5, pulse, 12, 9);
      }
    }

    for (const rw of sim.runways) this.drawRunway(rw, sel, t);

    for (const gate of sim.gates) {
      g.fillStyle(COLORS.paper, 0.85);
      g.fillCircle(gate.def.x, gate.def.y, 14);
      g.lineStyle(2, COLORS.ink, 0.5);
      g.strokeCircle(gate.def.x, gate.def.y, 14);
      const occupant = gate.reservedBy ? sim.plane(gate.reservedBy) : null;
      if (occupant && occupant.state === 'AT_GATE') {
        const frac = 1 - occupant.gateTimer / occupant.p.turnaround;
        g.lineStyle(3.5, this.def.accent, 0.95);
        g.beginPath();
        g.arc(gate.def.x, gate.def.y, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        g.strokePath();
      }
      if (occupant && occupant.state === 'READY') {
        const isLate = occupant.isDelayed(sim.t);
        const pulse = 0.55 + 0.4 * Math.sin(t * (isLate ? 10 : 5));
        g.lineStyle(3.5, isLate ? COLORS.warn : this.def.accent, pulse);
        g.strokeCircle(gate.def.x, gate.def.y, 21);
      }
    }

    this.drawApproachPaths(sel);
    this.drawTrails();
    for (const p of sim.planes) this.drawPlane(p, sel, t);
    this.drawEdgeWarnings(t);
    this.drawPuffs();

    if (sel) {
      g.lineStyle(2.5, COLORS.ink, 0.9);
      g.strokeCircle(sel.pos.x, sel.pos.y, sel.p.radius + 12);
      g.lineStyle(2.5, COLORS.paper, 0.7);
      g.strokeCircle(sel.pos.x, sel.pos.y, sel.p.radius + 15);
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
      this.fogG.fillStyle(0xe8e4da, 0.48);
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

  private drawEdgeWarnings(t: number): void {
    type Risk = { plane: Plane; distance: number; side: 'left' | 'right' | 'top' | 'bottom' };
    const risks: Risk[] = [];
    for (const plane of this.sim.planes) {
      if (plane.manualHeading === null || !plane.hasEnteredAirspace || plane.state === 'GONE') {
        continue;
      }
      const vx = Math.cos(plane.heading);
      const vy = Math.sin(plane.heading);
      const edges: Omit<Risk, 'plane'>[] = [
        { side: 'left', distance: plane.pos.x },
        { side: 'right', distance: WORLD.w - plane.pos.x },
        { side: 'top', distance: plane.pos.y },
        { side: 'bottom', distance: WORLD.h - plane.pos.y },
      ];
      for (const edge of edges) {
        const outward =
          (edge.side === 'left' && vx < -0.05) ||
          (edge.side === 'right' && vx > 0.05) ||
          (edge.side === 'top' && vy < -0.05) ||
          (edge.side === 'bottom' && vy > 0.05);
        if (outward && edge.distance <= EDGE_WARNING_DISTANCE) {
          risks.push({ plane, ...edge });
        }
      }
    }

    if (risks.length === 0) {
      this.edgeWarningText.setVisible(false);
      return;
    }

    risks.sort((a, b) => a.distance - b.distance);
    const pulse = 0.62 + Math.sin(t * 12) * 0.3;
    for (const risk of risks) {
      const px = Math.max(18, Math.min(WORLD.w - 18, risk.plane.pos.x));
      const py = Math.max(18, Math.min(WORLD.h - 18, risk.plane.pos.y));
      this.g.lineStyle(4, COLORS.danger, pulse);
      this.g.strokeCircle(px, py, risk.plane.p.radius + 15);
      this.g.fillStyle(COLORS.danger, pulse);
      switch (risk.side) {
        case 'left':
          this.g.fillTriangle(5, py, 34, py - 14, 34, py + 14);
          this.g.lineBetween(34, py, px, py);
          break;
        case 'right':
          this.g.fillTriangle(WORLD.w - 5, py, WORLD.w - 34, py - 14, WORLD.w - 34, py + 14);
          this.g.lineBetween(WORLD.w - 34, py, px, py);
          break;
        case 'top':
          this.g.fillTriangle(px, 5, px - 14, 34, px + 14, 34);
          this.g.lineBetween(px, 34, px, py);
          break;
        case 'bottom':
          this.g.fillTriangle(px, WORLD.h - 5, px - 14, WORLD.h - 34, px + 14, WORLD.h - 34);
          this.g.lineBetween(px, WORLD.h - 34, px, py);
          break;
      }
    }

    const urgent = risks[0];
    const lost = this.sim.over?.reason === 'aircraft-lost';
    this.edgeWarningText
      .setText(lost ? `${urgent.plane.code} · AIRCRAFT LOST` : `${urgent.plane.code} · TURN BACK`)
      .setVisible(true);
  }

  private drawTimeOfDay(): void {
    const visual = this.currentTimeOfDay();
    const g = this.timeG;
    g.clear();
    if (visual.tintAlpha > 0.001) {
      g.fillStyle(visual.tintColor, visual.tintAlpha);
      g.fillRect(0, 0, WORLD.w, WORLD.h);
    }
    if (visual.lightsAlpha <= 0.01) return;

    g.fillStyle(0xffe6a3, visual.lightsAlpha * 0.82);
    for (const runway of this.sim.runways) {
      const angle = runway.angle();
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const nx = -dy;
      const ny = dx;
      for (let offset = -runway.def.length / 2 + 18; offset < runway.def.length / 2; offset += 28) {
        for (const side of [-1, 1]) {
          g.fillCircle(
            runway.def.x + dx * offset + nx * 20 * side,
            runway.def.y + dy * offset + ny * 20 * side,
            1.8,
          );
        }
      }
    }

    for (const gate of this.sim.gates) {
      g.fillStyle(0xfff0bd, visual.lightsAlpha * 0.45);
      g.fillCircle(gate.def.x, gate.def.y, 8);
      g.fillStyle(0xffe6a3, visual.lightsAlpha * 0.9);
      g.fillCircle(gate.def.x, gate.def.y, 2.4);
    }
  }

  private approachPathPoints(from: Vec, heading: number, rw: Runway): Vec[] {
    const thr = rw.threshold();
    const d = rw.dir();
    const faf = { x: thr.x - d.x * APPROACH_DIST, y: thr.y - d.y * APPROACH_DIST };
    const lead = Math.min(140, dist(from, faf) * 0.5);
    const ctrl = { x: from.x + Math.cos(heading) * lead, y: from.y + Math.sin(heading) * lead };
    const pts: Vec[] = [];
    const n1 = Math.max(8, Math.floor(dist(from, faf) / 6));
    for (let i = 0; i <= n1; i++) pts.push(quadBezier(from, ctrl, faf, i / n1));
    const n2 = Math.max(4, Math.floor(dist(faf, thr) / 6));
    for (let i = 1; i <= n2; i++) {
      pts.push({ x: faf.x + ((thr.x - faf.x) * i) / n2, y: faf.y + ((thr.y - faf.y) * i) / n2 });
    }
    return pts;
  }

  private dashedPolyline(pts: Vec[], color: number, alpha: number, width = 2.5) {
    this.g.lineStyle(width, color, alpha);
    for (let i = 0; i < pts.length - 1; i++) {
      if (i % 4 < 2) this.g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
  }

  /** Preview the route a clearance would fly, and show routes already committed. */
  private drawApproachPaths(sel: Plane | null) {
    const sim = this.sim;
    for (const p of sim.planes) {
      if (p.state !== 'ON_APPROACH' || !p.runwayId) continue;
      const rw = sim.runway(p.runwayId);
      const pts =
        p.approachPhase === 'fix'
          ? this.approachPathPoints(p.pos, p.heading, rw)
          : [p.pos, rw.threshold()];
      this.dashedPolyline(pts, COLORS.ink, 0.22, 2);
    }
    if (!sel || !sel.isAirCommandable || sel.state === 'ON_APPROACH') return;
    const pointer = this.input.activePointer;
    for (const rw of sim.runways) {
      if (!sim.canLand(sel, rw)) continue;
      const hovered = this.distToRunway(rw, pointer.worldX, pointer.worldY) < 46;
      this.dashedPolyline(
        this.approachPathPoints(sel.pos, sel.heading, rw),
        this.def.accent,
        hovered ? 0.85 : 0.25,
        hovered ? 3 : 2.5,
      );
    }
  }

  private drawTrails() {
    const sim = this.sim;
    for (const p of sim.planes) {
      if (p.state === 'TAKEOFF' || p.state === 'OUTBOUND') {
        let arr = this.trails.get(p.id);
        if (!arr) {
          arr = [];
          this.trails.set(p.id, arr);
        }
        if (arr.length === 0 || dist(arr[arr.length - 1], p.pos) > 12) {
          arr.push({ ...p.pos });
          if (arr.length > 16) arr.shift();
        }
      }
    }
    for (const [id, arr] of this.trails) {
      const p = this.sim.plane(id);
      if (!p || p.state === 'GONE') {
        this.trails.delete(id);
        continue;
      }
      for (let i = 0; i < arr.length - 1; i++) {
        this.g.lineStyle(2.2, COLORS.paper, (i / arr.length) * 0.55);
        this.g.lineBetween(arr[i].x, arr[i].y, arr[i + 1].x, arr[i + 1].y);
      }
    }
  }

  private drawPuffs() {
    const now = this.time.now;
    this.puffs = this.puffs.filter((puff) => now - puff.t0 < 700);
    for (const puff of this.puffs) {
      const e = (now - puff.t0) / 700;
      this.g.fillStyle(COLORS.paper, (1 - e) * 0.6);
      this.g.fillCircle(puff.x, puff.y, 9 + e * 26);
      this.g.lineStyle(2, COLORS.ink, (1 - e) * 0.18);
      this.g.strokeCircle(puff.x, puff.y, 7 + e * 32);
    }
  }

  private drawRunway(rw: Runway, sel: Plane | null, t: number) {
    const g = this.g;
    const sim = this.sim;
    const closed = rw.isClosed(sim.t);
    const len = rw.def.length;
    const w = 28;
    const angle = rw.angle();

    // flat shadow pass
    g.save();
    g.translateCanvas(rw.def.x + 7, rw.def.y + 8);
    g.rotateCanvas(angle);
    g.fillStyle(COLORS.ink, 0.13);
    g.fillRoundedRect(-len / 2, -w / 2, len, w, 10);
    g.restore();

    g.save();
    g.translateCanvas(rw.def.x, rw.def.y);
    g.rotateCanvas(angle);

    g.fillStyle(COLORS.ink, closed ? 0.3 : 0.92);
    g.fillRoundedRect(-len / 2, -w / 2, len, w, 10);

    if (!closed) {
      g.fillStyle(COLORS.paper, 0.9);
      // piano-key threshold stripes
      for (let k = 0; k < 4; k++) {
        const ky = -8 + (16 / 3) * k;
        g.fillRect(-len / 2 + 7, ky - 1.6, 11, 3.2);
      }
      // aiming-point bars
      g.fillRect(-len / 2 + 46, -8, 15, 4.6);
      g.fillRect(-len / 2 + 46, 3.4, 15, 4.6);
      // centerline dashes
      for (let x = -len / 2 + 74; x < len / 2 - 26; x += 27) {
        g.fillRect(x, -1.5, 13, 3);
      }
      // direction chevron
      const cx = len * 0.32;
      g.fillTriangle(cx + 9, 0, cx - 2, -6, cx - 2, 6);
    }

    const valid =
      sel !== null && (sel.state === 'READY' ? sim.canTakeoff(sel, rw) : sim.canLand(sel, rw));
    if (valid) {
      const pulse = 0.5 + 0.32 * Math.sin(t * 7);
      g.lineStyle(3.5, this.def.accent, pulse);
      g.strokeRoundedRect(-len / 2 - 9, -w / 2 - 9, len + 18, w + 18, 14);
    }

    if (this.denyFlash && this.denyFlash.runwayId === rw.id) {
      const left = this.denyFlash.until - this.time.now;
      if (left > 0) {
        g.lineStyle(3, COLORS.danger, (left / 500) * 0.9);
        g.strokeRoundedRect(-len / 2 - 9, -w / 2 - 9, len + 18, w + 18, 14);
      } else {
        this.denyFlash = null;
      }
    }

    g.restore();

    if (closed) {
      g.lineStyle(4, COLORS.danger, 0.85);
      const s = 11;
      g.lineBetween(rw.def.x - s, rw.def.y - s, rw.def.x + s, rw.def.y + s);
      g.lineBetween(rw.def.x - s, rw.def.y + s, rw.def.x + s, rw.def.y - s);
    }

    const label = this.runwayLabels.get(rw.id)!;
    const thr = rw.threshold();
    const d = rw.dir();
    label.setText(rw.name());
    label.setPosition(thr.x - d.x * 34, thr.y - d.y * 34);
    label.setAlpha(closed ? 0.4 : 0.95);
  }

  private drawPlane(p: Plane, sel: Plane | null, t: number) {
    const g = this.g;
    if (p.state === 'GONE') return;
    const kind: PlaneKind = p.cls === 'small' ? 'prop' : 'jet';
    const departing = ['READY', 'TAXI_OUT', 'TAKEOFF', 'OUTBOUND', 'AT_GATE'].includes(p.state);
    const scale = p.onGround ? 0.82 : 1;
    const size = p.p.radius * 1.4 * scale;
    const off = p.onGround ? 4 : 12;
    const squash = 1 - 0.28 * Math.min(1, Math.abs(p.bank));

    drawPlaneShape(
      g,
      p.pos.x + off,
      p.pos.y + off * 1.1,
      p.heading,
      size,
      COLORS.ink,
      0.15,
      kind,
      undefined,
      squash,
    );
    if (departing) {
      drawPlaneShape(
        g,
        p.pos.x,
        p.pos.y,
        p.heading,
        size,
        COLORS.paper,
        1,
        kind,
        { color: COLORS.ink, width: 1.8 },
        squash,
      );
    } else {
      drawPlaneShape(g, p.pos.x, p.pos.y, p.heading, size, COLORS.ink, 1, kind, undefined, squash);
    }

    if (p.emergency && p.burnsFuel) {
      const blink = 0.5 + 0.45 * Math.sin(t * 9);
      g.lineStyle(3, COLORS.danger, blink);
      g.strokeCircle(p.pos.x, p.pos.y, p.p.radius + 13);
    }
    if (p.vip && !p.onGround) {
      g.lineStyle(2.5, 0xd4af37, 0.95);
      g.strokeCircle(p.pos.x, p.pos.y, p.p.radius + 10);
      g.lineStyle(1.5, 0xd4af37, 0.4);
      g.strokeCircle(p.pos.x, p.pos.y, p.p.radius + 14);
    }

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
      const by = p.pos.y + p.p.radius + 18;
      g.fillStyle(COLORS.ink, 0.2);
      g.fillRect(bx, by, bw, 4);
      const fc = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.warn : COLORS.danger;
      g.fillStyle(fc, 0.95);
      g.fillRect(bx, by, bw * frac, 4);
    }
  }

  private syncPlaneLabels(sel: Plane | null) {
    const sim = this.sim;
    const tutorial = sim.t < TUTOR_UNTIL;
    const needed = new Set<string>();
    for (const p of sim.planes) {
      if (p.state === 'GONE') continue;
      let cap = this.captions.get(p.id);
      if (cap && cap.until < sim.t) {
        this.captions.delete(p.id);
        cap = undefined;
      }
      const special =
        cap?.text ??
        (p.emergency && p.burnsFuel
          ? 'MAYDAY — priority'
          : p.vip && p.burnsFuel
            ? 'VIP — worth triple'
            : '');
      const sub =
        special ||
        (tutorial
          ? STATE_DESC[p.state]
          : p.isDelayed(sim.t)
            ? 'delayed'
            : p.lowFuel
              ? 'low fuel'
              : '');
      const show =
        sel === p ||
        cap !== undefined ||
        p.lowFuel ||
        p.isDelayed(sim.t) ||
        special !== '' ||
        (tutorial && sub);
      if (!show) continue;
      needed.add(p.id);
      const content = sub ? `${p.code} · ${sub}` : p.code;
      let label = this.planeLabels.get(p.id);
      if (!label) {
        label = this.add
          .text(0, 0, content, {
            fontFamily: FONT,
            fontSize: '11.5px',
            fontStyle: '500',
            color: toCss(COLORS.ink),
            backgroundColor: PILL_BG,
            align: 'center',
          })
          .setPadding(5, 2, 5, 2)
          .setOrigin(0.5, 0)
          .setDepth(4);
        this.planeLabels.set(p.id, label);
      }
      if (label.text !== content) label.setText(content);
      label.setPosition(p.pos.x, p.pos.y + p.p.radius + (sel === p && p.burnsFuel ? 26 : 14));
    }
    for (const [id, label] of this.planeLabels) {
      if (!needed.has(id)) {
        label.destroy();
        this.planeLabels.delete(id);
      }
    }
  }
}
