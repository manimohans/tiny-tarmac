const KEY = 'tiny-tarmac-save';

interface SaveData {
  best: Record<string, number>;
  seenHowTo?: boolean;
}

function load(): SaveData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
    return { best: raw.best ?? {}, seenHowTo: raw.seenHowTo };
  } catch {
    return { best: {} };
  }
}

function save(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage may be unavailable; the run still counts, it just won't persist
  }
}

export function getBest(airportId: string): number {
  return load().best[airportId] ?? 0;
}

/** Returns true if this score is a new best. */
export function setBest(airportId: string, score: number): boolean {
  const data = load();
  if (score > (data.best[airportId] ?? 0)) {
    data.best[airportId] = score;
    save(data);
    return true;
  }
  return false;
}

export function hasSeenHowTo(): boolean {
  return load().seenHowTo === true;
}

export function markHowToSeen(): void {
  const data = load();
  data.seenHowTo = true;
  save(data);
}
