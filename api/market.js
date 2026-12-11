// Vercel serverless function: the only code that talks to the AI (Claude, Groq or Gemini). The API key stays on the server.
// POST /api/market  { mode: "wave" | "boss", level, wave, stats, log, livesLeft, sessionId }

import { cleanName } from './leaderboard.js';
import { deriveTags, director, retrieveTactics, retrieveLog, wavePrompt, bossPrompt, parseJson, validatePlan, validateBossPlan } from '../commander.js';

// Works with whichever AI key you add in Vercel → Settings → Environment Variables (first one found wins):
//   ANTHROPIC_API_KEY (Claude) · GROQ_API_KEY (free, no card) · GEMINI_API_KEY (free tier via Google AI Studio)
const PROVIDER = process.env.ANTHROPIC_API_KEY ? 'claude' : process.env.GROQ_API_KEY ? 'groq' : process.env.GEMINI_API_KEY ? 'gemini' : null;
const MODEL = {
  claude: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  groq: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  gemini: process.env.GEMINI_MODEL || 'gemini-flash-latest',
}[PROVIDER] || 'none';

async function post(url, headers, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${PROVIDER} API ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function callLLM(system, user, maxTokens = 500) {
  if (PROVIDER === 'claude') {
    const d = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      { model: MODEL, max_tokens: maxTokens, temperature: 0.7, system, messages: [{ role: 'user', content: user }] });
    return (d.content || []).map(b => b.text || '').join('');
  }
  if (PROVIDER === 'groq') {   // OpenAI-compatible endpoint; reasoning models need extra token room
    const d = await post('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      { model: MODEL, max_completion_tokens: maxTokens + 1500, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' } });
    return d.choices?.[0]?.message?.content || '';
  }
  if (PROVIDER === 'gemini') {
    const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, { 'x-goog-api-key': process.env.GEMINI_API_KEY },
      { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: maxTokens + 2000, responseMimeType: 'application/json' } });
    return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  }
  throw new Error('no AI key configured');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!PROVIDER) return res.status(503).json({ error: 'no_api_key' });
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
      const plan = validateBossPlan(parseJson(await callLLM(p.system, p.user, 300)), level);
      if (!plan) throw new Error('invalid boss plan');
      logLine(b, { mode: 'boss', provider: PROVIDER, level, tags, ms: Date.now() - t0 });
      return res.json({ ...plan, tags, model: MODEL });
    }
    const dir = director(level, wave, stats, { livesLeft: Number(b.livesLeft) || 3, boost: b.boost });
    const tactics = retrieveTactics(tags, level, log);
    const pastWaves = retrieveLog(log, tags);
    const p = wavePrompt({ level, wave, stats, tags, tactics, pastWaves, dir, startup, decisions });
    const plan = validatePlan(parseJson(await callLLM(p.system, p.user)), level, dir);
    if (!plan) throw new Error('invalid wave plan');
    logLine(b, { mode: 'wave', provider: PROVIDER, level, wave, tags, intensity: plan.intensity, ms: Date.now() - t0 });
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
