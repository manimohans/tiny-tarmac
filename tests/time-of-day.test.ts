import { describe, expect, it } from 'vitest';
import {
  DAY_CYCLE_SECONDS,
  DAY_MINUTES_PER_SECOND,
  formatTimeOfDay,
  randomStartMinute,
  timeOfDayAt,
} from '../src/ui/timeOfDay';

describe('accelerated time of day', () => {
  it('uses an eight-minute full-day cycle', () => {
    expect(DAY_CYCLE_SECONDS).toBe(480);
    expect(DAY_MINUTES_PER_SECOND).toBe(3);
    expect(timeOfDayAt(215, DAY_CYCLE_SECONDS).minute).toBe(215);
  });

  it('chooses a fresh uniform starting minute independently of the simulation seed', () => {
    expect(randomStartMinute(() => 0)).toBe(0);
    expect(randomStartMinute(() => 0.5)).toBe(720);
    expect(randomStartMinute(() => 0.999999)).toBe(1439);
  });

  it('advances and wraps around midnight', () => {
    expect(timeOfDayAt(1439, 1).minute).toBe(2);
    expect(timeOfDayAt(1439, 1).clock).toBe('00:02');
  });

  it('formats aviation-style local time', () => {
    expect(formatTimeOfDay(0)).toBe('00:00');
    expect(formatTimeOfDay(385)).toBe('06:25');
    expect(formatTimeOfDay(1439)).toBe('23:59');
  });

  it('keeps night darker and more illuminated than daylight', () => {
    const night = timeOfDayAt(0, 0);
    const day = timeOfDayAt(720, 0);
    expect(night.phase).toBe('night');
    expect(day.phase).toBe('day');
    expect(night.tintAlpha).toBeGreaterThan(day.tintAlpha);
    expect(night.lightsAlpha).toBeGreaterThan(day.lightsAlpha);
  });
});
