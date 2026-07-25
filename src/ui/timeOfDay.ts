export const DAY_CYCLE_SECONDS = 8 * 60;
export const DAY_MINUTES_PER_SECOND = (24 * 60) / DAY_CYCLE_SECONDS;

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface TimeOfDaySnapshot {
  minute: number;
  clock: string;
  phase: DayPhase;
  phaseLabel: string;
  tintColor: number;
  tintAlpha: number;
  lightsAlpha: number;
}

interface LightKeyframe {
  minute: number;
  color: number;
  alpha: number;
  lights: number;
}

const LIGHT_KEYFRAMES: LightKeyframe[] = [
  { minute: 0, color: 0x17213d, alpha: 0.36, lights: 0.92 },
  { minute: 300, color: 0x1f2c4b, alpha: 0.32, lights: 0.88 },
  { minute: 390, color: 0xe49a68, alpha: 0.14, lights: 0.48 },
  { minute: 480, color: 0xfff1d0, alpha: 0, lights: 0 },
  { minute: 1020, color: 0xfff1d0, alpha: 0, lights: 0 },
  { minute: 1140, color: 0xd98367, alpha: 0.14, lights: 0.4 },
  { minute: 1260, color: 0x26304f, alpha: 0.3, lights: 0.82 },
  { minute: 1440, color: 0x17213d, alpha: 0.36, lights: 0.92 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function wrapMinute(minute: number): number {
  return ((minute % 1440) + 1440) % 1440;
}

function lerpColor(from: number, to: number, amount: number): number {
  const channel = (shift: number) => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function phaseFor(minute: number): DayPhase {
  if (minute >= 300 && minute < 480) return 'dawn';
  if (minute >= 480 && minute < 1020) return 'day';
  if (minute >= 1020 && minute < 1200) return 'dusk';
  return 'night';
}

function lightAt(minute: number): Pick<TimeOfDaySnapshot, 'tintColor' | 'tintAlpha' | 'lightsAlpha'> {
  const nextIndex = LIGHT_KEYFRAMES.findIndex((frame) => frame.minute >= minute);
  const to = LIGHT_KEYFRAMES[Math.max(1, nextIndex)];
  const from = LIGHT_KEYFRAMES[Math.max(0, nextIndex - 1)];
  const amount = clamp((minute - from.minute) / Math.max(1, to.minute - from.minute), 0, 1);
  const smooth = amount * amount * (3 - 2 * amount);
  return {
    tintColor: lerpColor(from.color, to.color, smooth),
    tintAlpha: from.alpha + (to.alpha - from.alpha) * smooth,
    lightsAlpha: from.lights + (to.lights - from.lights) * smooth,
  };
}

export function formatTimeOfDay(minute: number): string {
  const wrapped = Math.floor(wrapMinute(minute));
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function randomStartMinute(random: () => number = Math.random): number {
  return clamp(Math.floor(random() * 1440), 0, 1439);
}

export function timeOfDayAt(startMinute: number, elapsedSeconds: number): TimeOfDaySnapshot {
  const minute = wrapMinute(startMinute + elapsedSeconds * DAY_MINUTES_PER_SECOND);
  const phase = phaseFor(minute);
  return {
    minute,
    clock: formatTimeOfDay(minute),
    phase,
    phaseLabel: phase.toUpperCase(),
    ...lightAt(minute),
  };
}
