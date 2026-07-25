import { AIRPORTS } from './config/airports';
import type { AirportDef } from './sim/types';

export interface MedalTiers {
  bronze: number;
  silver: number;
  gold: number;
}

export type Medal = 'bronze' | 'silver' | 'gold' | null;

export const MEDAL_COLORS: Record<Exclude<Medal, null>, number> = {
  bronze: 0xb0713d,
  silver: 0x7f8c99,
  gold: 0xd4af37,
};

export const MEDAL_METALS: Record<
  Exclude<Medal, null>,
  { rim: number; face: number; highlight: number; star: number }
> = {
  bronze: { rim: 0x8f542f, face: 0xcf8a50, highlight: 0xf6c99a, star: 0x8f542f },
  silver: { rim: 0x778491, face: 0xcbd4dd, highlight: 0xf8fbff, star: 0x687582 },
  gold: { rim: 0xa97b19, face: 0xe1b63e, highlight: 0xffe996, star: 0xa47717 },
};

export function medalTiers(def: AirportDef): MedalTiers {
  const base = def.unlockScore || 40; // LAX has no next airport to unlock
  return { bronze: base, silver: Math.round(base * 1.6), gold: Math.round(base * 2.4) };
}

export function medalFor(def: AirportDef, score: number): Medal {
  const t = medalTiers(def);
  if (score >= t.gold) return 'gold';
  if (score >= t.silver) return 'silver';
  if (score >= t.bronze) return 'bronze';
  return null;
}

export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function dayNumber(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

/** Everyone in the world gets the same city and the same traffic on a given day. */
export function dailyAirport(d = new Date()): AirportDef {
  return AIRPORTS[dayNumber(d) % AIRPORTS.length];
}

export function dailySeed(d = new Date()): number {
  return Math.abs(Math.imul(dayNumber(d), 2654435761)) % 2147483647;
}
