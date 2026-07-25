// Vercel serverless function: global per-city score histograms in Upstash Redis.
// POST { airportId, score } records a finished shift and returns the city's
// distribution; GET ?airport=<id> returns the distribution without recording.

const VALID_AIRPORTS = new Set([
  'queenstown',
  'santorini',
  'marrakesh',
  'manchester',
  'chennai',
  'rio',
  'sydney',
  'tokyo',
  'dubai',
  'losangeles',
]);

const MAX_SCORE = 2000;

interface UpstashResult {
  result?: unknown;
  error?: string;
}

async function redisPipeline(commands: string[][]): Promise<UpstashResult[]> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('storage-not-configured');
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()) as UpstashResult[];
}

function toDistribution(flat: unknown): { dist: Record<number, number>; total: number } {
  const dist: Record<number, number> = {};
  let total = 0;
  if (Array.isArray(flat)) {
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const score = Number(flat[i]);
      const count = Number(flat[i + 1]);
      if (Number.isFinite(score) && Number.isFinite(count) && count > 0) {
        dist[score] = count;
        total += count;
      }
    }
  }
  return { dist, total };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const body = (req.body ?? {}) as { airportId?: unknown; score?: unknown };
      const airportId = String(body.airportId ?? '');
      const score = Number(body.score);
      if (
        !VALID_AIRPORTS.has(airportId) ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > MAX_SCORE
      ) {
        return res.status(400).json({ error: 'invalid submission' });
      }
      const key = `tt:scores:v1:${airportId}`;
      const results = await redisPipeline([
        ['HINCRBY', key, String(score), '1'],
        ['HGETALL', key],
      ]);
      const { dist, total } = toDistribution(results[1]?.result);
      return res.status(200).json({ dist, total });
    }

    if (req.method === 'GET') {
      const airportId = String(req.query?.airport ?? '');
      if (!VALID_AIRPORTS.has(airportId)) {
        return res.status(400).json({ error: 'unknown airport' });
      }
      const results = await redisPipeline([['HGETALL', `tt:scores:v1:${airportId}`]]);
      const { dist, total } = toDistribution(results[0]?.result);
      return res.status(200).json({ dist, total });
    }

    return res.status(405).json({ error: 'method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'error';
    const status = message === 'storage-not-configured' ? 503 : 502;
    return res.status(status).json({ error: message });
  }
}
