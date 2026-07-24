import type { Vec } from './math';

export type PlaneClass = 'small' | 'medium' | 'heavy';

export type PlaneState =
  | 'INBOUND'
  | 'ORBITING'
  | 'HOLDING'
  | 'ON_APPROACH'
  | 'LANDING'
  | 'TAXI_IN'
  | 'AT_GATE'
  | 'READY'
  | 'TAXI_OUT'
  | 'TAKEOFF'
  | 'OUTBOUND'
  | 'GONE';

export interface RunwayDef {
  id: string;
  x: number;
  y: number;
  /** Screen angle of the landing direction in degrees; 0 = planes land flying east. */
  angleDeg: number;
  length: number;
  /** Crossing runways that cannot be in use at the same time. */
  conflictsWith?: string[];
}

export interface GateDef {
  id: string;
  x: number;
  y: number;
}

export interface HoldDef {
  id: string;
  x: number;
  y: number;
  radius: number;
  capacity: number;
}

export type ScheduledEventType = 'windShift' | 'runwayClosure' | 'fog';

export interface ScheduledEventDef {
  type: ScheduledEventType;
  firstAt: number;
  minGap: number;
  maxGap: number;
  duration: number;
}

export interface SpawnCfg {
  initialInterval: number;
  minInterval: number;
  rampDuration: number;
  /** [probability at t=0, probability at full ramp] */
  mediumMix: [number, number];
  heavyMix: [number, number];
}

export interface AirportDef {
  id: string;
  name: string;
  tagline: string;
  accent: number;
  /** Score needed at THIS airport to unlock the next one. */
  unlockScore: number;
  center: Vec;
  ringRadius: number;
  runways: RunwayDef[];
  gates: GateDef[];
  holds: HoldDef[];
  /** Sector of bearings (screen degrees from center) arrivals never come from. */
  terrain?: { fromDeg: number; toDeg: number };
  spawn: SpawnCfg;
  events: ScheduledEventDef[];
}

export type Tone = 'info' | 'warn' | 'danger' | 'good';

export type SimEvent =
  | { kind: 'toast'; text: string; tone: Tone }
  | { kind: 'landed'; planeId: string }
  | { kind: 'departed'; planeId: string }
  | { kind: 'cleared' }
  | { kind: 'cancelled'; code: string }
  | { kind: 'goaround'; code: string }
  | { kind: 'lowfuel'; code: string }
  | { kind: 'gameover'; cause: 'crash' | 'fuel'; text: string; at: Vec };
