/** Client for the global per-city score histograms (see api/scores.ts). */

export interface WorldScores {
  dist: Record<number, number>;
  total: number;
}

// In dev the vite server has no /api functions, so talk to production.
const BASE = import.meta.env.DEV ? 'https://tinytarmac.vercel.app' : '';

async function call(path: string, init?: RequestInit): Promise<WorldScores | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as WorldScores;
    if (!data || typeof data.total !== 'number') return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Record a finished shift and get back the city's worldwide distribution. */
export function submitScore(airportId: string, score: number): Promise<WorldScores | null> {
  return call('/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ airportId, score }),
  });
}

/** How many recorded shifts scored strictly higher / at least as high. */
export function standing(world: WorldScores, score: number): { higher: number; topPct: number } {
  let higher = 0;
  for (const [s, count] of Object.entries(world.dist)) {
    if (Number(s) > score) higher += count;
  }
  const topPct = Math.max(1, Math.min(100, Math.ceil((100 * (higher + 1)) / world.total)));
  return { higher, topPct };
}
