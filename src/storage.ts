const KEY = 'holding-pattern-save';

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function getBest(airportId: string): number {
  return load()[airportId] ?? 0;
}

/** Returns true if this score is a new best. */
export function setBest(airportId: string, score: number): boolean {
  const data = load();
  if (score > (data[airportId] ?? 0)) {
    data[airportId] = score;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // storage may be unavailable; the run still counts, it just won't persist
    }
    return true;
  }
  return false;
}
