// Local test server: serves the game and runs /api/market exactly like Vercel does.
// Usage: ANTHROPIC_API_KEY=sk-... node dev-server.mjs   →  open http://localhost:3000
// LB_MEMORY=1 keeps a leaderboard in memory (no database needed).
// MOCK_CLAUDE=1 node dev-server.mjs fakes Claude's replies (no key needed) to test the full flow.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import handler from './api/market.js';
import lbHandler from './api/leaderboard.js';

if (process.env.MOCK_CLAUDE) {
  process.env.ANTHROPIC_API_KEY ||= 'mock';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (!String(url).includes('api.anthropic.com')) return realFetch(url, opts);
    const { system } = JSON.parse(opts.body);
    const text = system.includes('investor boss')
      ? '{"analysis":"Mock: the founder camps on the ground.","phases":[["cannon","charge"],["stomp","cannon"],["charge","stomp","cannon"]],"taunt":"Mock investor: who is your customer?"}'
      : '{"analysis":"Mock: grounded player.","tactics":["T02"],"intensity":5,"groups":[{"type":"drone","count":3,"side":"air","interval":1200,"at":0},{"type":"grunt","count":3,"side":"right","interval":1200,"at":1500},{"type":"tank","count":9,"side":"left"}],"taunt":"Mock market: never leaving the ground? Check your inbox."}';
    return new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const root = process.cwd();
http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/market') || req.url.startsWith('/api/leaderboard')) {
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = JSON.parse(raw || '{}'); } catch { req.body = {}; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    return (req.url.startsWith('/api/market') ? handler : lbHandler)(req, res);
  }
  const p = decodeURIComponent(req.url.split('?')[0]);
  const path = normalize(join(root, p === '/' ? 'index.html' : p));
  if (!path.startsWith(root) || path.includes('/api/')) { res.statusCode = 404; return res.end(); }
  try { const data = await readFile(path); res.setHeader('content-type', TYPES[extname(path)] || 'application/octet-stream'); res.end(data); }
  catch { res.statusCode = 404; res.end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log(`RUNWAY running at http://localhost:${process.env.PORT || 3000}`));
