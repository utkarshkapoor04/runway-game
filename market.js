// Vercel serverless function: the only code that talks to Claude. The API key stays on the server.
// POST /api/market  { mode: "wave" | "boss", level, wave, stats, log, livesLeft, sessionId }

import { cleanName } from './leaderboard.js';
import { deriveTags, director, retrieveTactics, retrieveLog, wavePrompt, bossPrompt, parseJson, validatePlan, validateBossPlan } from '../commander.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

async function callClaude(system, user, maxTokens = 500) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, temperature: 0.7, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error(`Anthropic API ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  return (data.content || []).map(b => b.text || '').join('');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'no_api_key' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const level = [1, 2, 3].includes(Number(b.level)) ? Number(b.level) : 1;
  const wave = [1, 2, 3].includes(Number(b.wave)) ? Number(b.wave) : 1;
  const stats = b.stats && typeof b.stats === 'object' ? b.stats : null;
  const log = Array.isArray(b.log) ? b.log.slice(-12) : [];
  const startup = b.startup ? cleanName(b.startup) : '';
  const decisions = (Array.isArray(b.decisions) ? b.decisions : []).map(String).slice(0, 12);
  const t0 = Date.now();

  try {
    const tags = deriveTags(stats, level);
    if (b.mode === 'boss') {
      const p = bossPrompt({ level, stats, tags, startup, decisions });
      const plan = validateBossPlan(parseJson(await callClaude(p.system, p.user, 300)), level);
      if (!plan) throw new Error('invalid boss plan');
      logLine(b, { mode: 'boss', level, tags, ms: Date.now() - t0 });
      return res.json({ ...plan, tags, model: MODEL });
    }
    const dir = director(level, wave, stats, { livesLeft: Number(b.livesLeft) || 3, boost: b.boost });
    const tactics = retrieveTactics(tags, level, log);
    const pastWaves = retrieveLog(log, tags);
    const p = wavePrompt({ level, wave, stats, tags, tactics, pastWaves, dir, startup, decisions });
    const plan = validatePlan(parseJson(await callClaude(p.system, p.user)), level, dir);
    if (!plan) throw new Error('invalid wave plan');
    logLine(b, { mode: 'wave', level, wave, tags, intensity: plan.intensity, ms: Date.now() - t0 });
    return res.json({ ...plan, tags, director: dir, retrieved: tactics.map(t => `${t.id} ${t.name}`), model: MODEL });
  } catch (e) {
    console.error('[runway] error', e.message);
    return res.status(502).json({ error: 'ai_failed', detail: e.message.slice(0, 200) });
  }
}

// One JSON line per AI call → Vercel dashboard → Logs. This is the usage record for the milestones.
function logLine(b, extra) {
  console.log(JSON.stringify({ t: new Date().toISOString(), session: String(b.sessionId || '').slice(0, 40), ...extra }));
}
