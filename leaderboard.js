// Vercel serverless function: the shared leaderboard.
// Storage: Upstash Redis (free) connected from Vercel → Storage. Vercel sets the env vars automatically.
// GET  /api/leaderboard            → top 20
// POST /api/leaderboard { pid, name, score, level, won } → saves the player's best, returns rank + top 20

const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const MAX_SCORE = 250000;          // above anything reachable in a real run: basic anti-cheat
const mem = { z: new Map(), meta: new Map() };   // local-dev fallback (LB_MEMORY=1)

export const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} .&'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Stealth Startup';

async function redis(cmds) {
  const r = await fetch(`${URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  return (await r.json()).map(x => x.result);
}

async function top(n = 20) {
  if (!URL) {
    return [...mem.z.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([pid, score]) => ({ pid, score, ...mem.meta.get(pid) }));
  }
  const [flat] = await redis([['ZREVRANGE', 'rw:lb', 0, n - 1, 'WITHSCORES']]);
  const ids = []; for (let i = 0; i < flat.length; i += 2) ids.push([flat[i], Number(flat[i + 1])]);
  if (!ids.length) return [];
  const [metas] = await redis([['HMGET', 'rw:meta', ...ids.map(x => x[0])]]);
  return ids.map(([pid, score], i) => { let m = {}; try { m = JSON.parse(metas[i] || '{}'); } catch { /* */ } return { pid, score, ...m }; });
}

export default async function handler(req, res) {
  if (!URL && !process.env.LB_MEMORY) return res.status(503).json({ error: 'no_store' });
  try {
    if (req.method === 'GET') return res.json({ top: (await top()).map(strip) });
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    const pid = String(b?.pid || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
    const score = Math.floor(Number(b?.score));
    if (!pid || !Number.isFinite(score) || score < 0 || score > MAX_SCORE) return res.status(400).json({ error: 'bad_entry' });
    const meta = JSON.stringify({ name: cleanName(b.name), level: Math.max(1, Math.min(3, Number(b.level) || 1)), won: !!b.won, at: new Date().toISOString().slice(0, 10) });
    let rank;
    if (!URL) {
      if (score >= (mem.z.get(pid) ?? -1)) { mem.z.set(pid, score); mem.meta.set(pid, JSON.parse(meta)); }
      rank = [...mem.z.values()].filter(v => v > mem.z.get(pid)).length;
    } else {
      const [, best] = await redis([['ZADD', 'rw:lb', 'GT', score, pid], ['ZSCORE', 'rw:lb', pid]]);
      if (score >= Number(best)) await redis([['HSET', 'rw:meta', pid, meta]]);
      else { // keep the name fresh even when this run wasn't a new best
        const [old] = await redis([['HGET', 'rw:meta', pid]]);
        let m = {}; try { m = JSON.parse(old || '{}'); } catch { /* */ }
        await redis([['HSET', 'rw:meta', pid, JSON.stringify({ ...m, name: cleanName(b.name) })]]);
      }
      [rank] = await redis([['ZREVRANK', 'rw:lb', pid]]);
    }
    console.log(JSON.stringify({ t: new Date().toISOString(), mode: 'leaderboard', score, rank }));
    return res.json({ rank: rank + 1, top: (await top()).map(strip), you: pid });
  } catch (e) {
    console.error('[runway] leaderboard', e.message);
    return res.status(502).json({ error: 'store_failed' });
  }
}
// Never send other players' ids in full.
const strip = e => ({ id: e.pid.slice(0, 6), name: e.name || 'Stealth Startup', score: e.score, level: e.level || 1, won: !!e.won, at: e.at || '' });
