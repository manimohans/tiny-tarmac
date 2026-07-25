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
  /** Parallel-runway suffix: L / C / R. Flips L<->R when the wind reverses. */
  suffix?: string;
  /** Full name override as [normal, wind-flipped], e.g. ['24R', '06L']. */
  nameOverride?: [string, string];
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

export type ScheduledEventType =
  | 'windShift'
  | 'runwayClosure'
  | 'fog'
  | 'emergency'
  | 'snow'
  | 'vip';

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

export type EdgeSide = 'north' | 'south' | 'east' | 'west';

/** Mini-Motorways-style map palette for one city. */
export interface AirportTheme {
  land: number;
  water: number;
  /** Beach/shore rim drawn between land and water. */
  sand: number;
  patch: number;
  patchAlt: number;
  tree: number;
  treeAlt: number;
  /** Roof colors for the little scattered houses. */
  houses: number[];
}

export interface AirportDef {
  id: string;
  name: string;
  code: string;
  tagline: string;
  accent: number;
  theme: AirportTheme;
  /** Screen edges covered by water blobs (sea, bay, lake). */
  waterEdges?: EdgeSide[];
  /** Winding river across the map. */
  river?: { y: number };
  /** Pale letterspaced label for the water body, Mini-Motorways style. */
  waterLabel?: { text: string; x: number; y: number; angleDeg?: number };
  /** Where the city's landmark emblem is drawn on the map. */
  landmark?: { x: number; y: number };
  /** Draw little city blocks (dense urban surroundings). */
  cityBlocks?: boolean;
  /** Snow caps on the terrain mountains. */
  snow?: boolean;
  /** Score needed at THIS airport to unlock the next one. */
  unlockScore: number;
  center: Vec;
  ringRadius: number;
  runways: RunwayDef[];
  gates: GateDef[];
  holds: HoldDef[];
  /** Sector of bearings (screen degrees from center) arrivals never come from. May wrap (from > to). */
  terrain?: { fromDeg: number; toDeg: number };
  spawn: SpawnCfg;
  events: ScheduledEventDef[];
}

export type Tone = 'info' | 'warn' | 'danger' | 'good';

export type GameOverReason =
  | 'midair-collision'
  | 'runway-collision'
  | 'fuel-exhaustion'
  | 'aircraft-lost';

export type GameOverState =
  | {
      cause: 'crash';
      reason: 'midair-collision' | 'runway-collision';
      text: string;
      at: Vec;
    }
  | {
      cause: 'fuel';
      reason: 'fuel-exhaustion';
      text: string;
      at: Vec;
    }
  | {
      cause: 'lost';
      reason: 'aircraft-lost';
      text: string;
      at: Vec;
    };

export type SimEvent =
  | { kind: 'toast'; text: string; tone: Tone }
  | { kind: 'landed'; planeId: string; points: number; at: Vec }
  | { kind: 'departed'; planeId: string; points: number; at: Vec }
  | { kind: 'emergency'; planeId: string }
  | { kind: 'vipflight'; planeId: string }
  | { kind: 'cleared' }
  | { kind: 'cancelled'; code: string }
  | { kind: 'goaround'; code: string; planeId: string }
  | { kind: 'orbiting'; planeId: string }
  | { kind: 'lowfuel'; code: string }
  | ({ kind: 'gameover' } & GameOverState);
