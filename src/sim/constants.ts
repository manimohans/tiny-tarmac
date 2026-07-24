export const WORLD = { w: 1600, h: 1000 };

export const RESERVE_FUEL = 25; // seconds of fuel left when the warning ring appears
export const DELAY_AFTER = 30; // seconds in READY before a departure counts as delayed
export const CANCEL_AFTER = 75; // seconds in READY before a departure cancels itself
export const APPROACH_DIST = 210; // final-approach fix distance out from the threshold
export const TAXI_TIME = 2.6;
export const ROLL_TIME = 2.3; // landing roll duration
export const WARN_FACTOR = 2.3; // near-miss alert radius, in multiples of hard radius
export const SPAWN_MARGIN = 40; // how far outside the screen planes spawn/despawn

export const CLASS_PARAMS = {
  small: { speed: 95, approach: 72, climb: 105, turn: 2.2, radius: 12, fuel: 85, turnaround: 9 },
  medium: { speed: 85, approach: 68, climb: 95, turn: 1.7, radius: 15, fuel: 95, turnaround: 12 },
  heavy: { speed: 75, approach: 62, climb: 85, turn: 1.25, radius: 19, fuel: 110, turnaround: 16 },
} as const;
