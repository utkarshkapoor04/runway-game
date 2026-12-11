// RUNWAY: Fight to Funding. Game engine: movement, shooting, enemies, bosses, decisions, screens.
// The fast action runs here in plain code; THE MARKET (Claude) plans waves and boss tactics between fights.
import { GAME, ENEMIES, LEVELS, BOSSES, BOSS_PATTERNS, TACTICS, DECISIONS, DECISION_FIT } from './content.js';
import { deriveTags, director, retrieveTactics, offlinePlan, offlineBossPlan, validatePlan, validateBossPlan } from './commander.js';
import { buildSprites, drawSprite } from './sprites.js';
import { buildScenes, drawScene, drawFloor, drawPlatform, drawVignette, SCENES } from './scenes.js';

const W = 480, H = 270, ARENA = 960, GROUND = 230, GRAV = 760;
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = pts => { const v = pts * 1000; return v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : `₹${(v / 1e5).toFixed(1)} L`; };

/* ───────── Input ───────── */
const input = { left: false, right: false, up: false, down: false, jump: false, fire: false, dash: false, jumpHit: false, dashHit: false };
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyZ: 'jump', KeyK: 'jump', KeyX: 'fire', KeyJ: 'fire', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'dash', KeyL: 'dash' };
function press(k) { if (k === 'jump' && !input.jump) input.jumpHit = true; if (k === 'dash' && !input.dash) input.dashHit = true; input[k] = true; }
addEventListener('keydown', e => {
  const typing = e.target && e.target.tagName === 'INPUT' && e.target.type === 'text';
  if (!$('overlay').classList.contains('hidden')) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { const b = document.querySelector('#overlay .btn:not(.alt)'); if (b) { e.preventDefault(); b.click(); } return; }
    if (typing) return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (n !== undefined) { const c = document.querySelectorAll('#overlay .choice')[n]; if (c) { c.click(); return; } }
  }
  if (typing) return;
  const k = KEYS[e.code]; if (!k) { if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); return; }
  e.preventDefault(); press(k);
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) input[k] = false; });
document.querySelectorAll('.pad-btn').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); press(k); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { /* */ } };
  const off = e => { e.preventDefault(); input[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
});
const isTouch = matchMedia('(pointer: coarse)').matches;

/* ───────── Run state ───────── */
let G = null;
const Q = new URLSearchParams(location.search);
const cleanName = v => String(v || '').replace(/[^\p{L}\p{N} .&'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const S = { name: store.get('rw_name', ''), pid: store.get('rw_pid', '') || (() => { const id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); store.set('rw_pid', id); return id; })(), god: Q.get('god') === '1', best: store.get('rw_best', 0), brainOn: store.get('rw_brain', false), offline: false, session: Math.random().toString(36).slice(2, 10), paused: false, ready: false };

const WEAPONS = {
  bolt:  { name: 'Idea bolts', cool: 0.15, dmg: 1, heat: 6, speed: 290, pierce: false, w: 5, h: 3 },
  laser: { name: 'Laser focus', cool: 0.27, dmg: 2, heat: 10, speed: 430, pierce: true, w: 12, h: 2 },
};

function newRun() {
  G = { level: clamp(Number(Q.get('level')) || 1, 1, 3), lives: 3, score: 0, log: [], brain: [], lastStats: null, state: 'idle', particles: [], texts: [], ghosts: [], rings: [],
    decisions: [], mods: { dmg: 0, heat: 1, rate: 1, maxHp: 3, speed: 1, dash: 1, cool: 1, mult: 1, emailMult: 1, bugSpeed: 1, weapon: 'bolt', waveShield: false }, stageMult: 1, next: {}, hitStop: 0 };
  stageIntro();
}

function resetArena() {
  Object.assign(G, {
    player: { x: 120, y: GROUND - 22, w: 12, h: 22, vx: 0, vy: 0, face: 1, onGround: true, hp: G.mods.maxHp, inv: 0, cool: 0, spread: 0, shield: 0, anim: 0,
      heat: 0, over: 0, airJumps: 1, sinceShot: 1, dashT: 0, dashCd: 0, coyote: 0, buffer: 0, drop: 0, crouch: false, flash: 0, cut: false, land: 0 },
    enemies: [], bullets: [], ebullets: [], pickups: [], queue: [], boss: null, cam: 0, camLock: null, waveT: 0, shake: 0, ghosts: [], rings: [], stageMult: 1,
  });
}

function newStats() { return { duration: 0, shots: 0, hits: 0, airFrames: 0, frames: 0, jumps: 0, dashes: 0, overheats: 0, distance: 0, xSum: 0, damage: 0, died: false, hitsTakenBy: {}, kills: {} }; }
function finishStats(st) { return { ...st, airTime: st.frames ? st.airFrames / st.frames : 0, avgX: st.frames ? st.xSum / st.frames : 0.5 }; }


/* ───────── Flow: stage → waves → boss → clear ───────── */
const STAGE_ICON = { 1: '🛏️', 2: '🎤', 3: '🏢' };
const BOSS_ICON = { angel: '😇', shark: '🦈', partner: '💼' };
const MAP_PTS = [[11, 68], [37, 30], [63, 68], [89, 30]];

function journeyHTML(cur, from) {
  const pt = i => MAP_PTS[i];
  const path = MAP_PTS.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  const done = MAP_PTS.slice(0, cur).map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  const nodes = [1, 2, 3].map(l => {
    const L = LEVELS[l], st = l < cur ? 'done' : l === cur ? 'current' : 'locked';
    const note = st === 'done' ? `✓ ${money(G.raised?.[l] || 0)} raised` : st === 'current' ? 'YOU ARE HERE' : '🔒 locked';
    return `<div class="node ${st}" style="left:${pt(l - 1)[0]}%;top:${pt(l - 1)[1]}%">
      <div class="dot">${STAGE_ICON[l]}</div>
      <div class="lbl"><b>${L.stage}</b><span>${L.place}</span><em>${note}</em></div></div>`;
  }).join('');
  const final = `<div class="node goal ${cur > 3 ? 'done' : 'locked'}" style="left:${pt(3)[0]}%;top:${pt(3)[1]}%">
      <div class="dot">🦄</div><div class="lbl"><b>Term sheet</b><span>Series A closed</span></div></div>`;
  const m = pt(Math.min(from, 4) - 1);
  return `<div class="map" id="map">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="${path}" class="road"/><path d="${path}" class="road-dash"/>${cur > 1 ? `<path d="${done}" class="road-done"/>` : ''}
    </svg>${nodes}${final}
    <div class="marker" id="marker" style="left:${m[0]}%;top:${m[1]}%">🧑‍💻</div>
  </div>`;
}

function stageIntro() {
  resetArena();
  const L = LEVELS[G.level], B = BOSSES[L.boss];
  G.state = 'intro'; G.wave = 0; G.levelTime = 0; G.levelStart = G.score;
  const from = G.fromLevel || G.level;
  show(`<div class="card wide">
    <div class="sub">🚀 ${esc(S.name || 'STEALTH STARTUP').toUpperCase()} · THE ROAD TO FUNDING · STAGE ${G.level} OF 3</div>
    ${journeyHTML(G.level, from)}
    <div class="stage-panel">
      <div>
        <h2>${STAGE_ICON[G.level]} ${L.stage}: ${L.place}</h2>
        <p><b>Goal:</b> ${L.goal}.</p>
        <div class="steps"><span>Wave 1</span><span>Wave 2</span><span>Wave 3</span><span class="bossstep">${BOSS_ICON[L.boss]} Boss</span></div>
        <p class="muted">Runway ${'🗓️'.repeat(G.lives)} · Valuation ${money(G.score)} · <span class="diff d${G.level}">${L.difficulty}</span></p>
      </div>
      <div class="boss-card">
        <div class="boss-face">${BOSS_ICON[L.boss]}</div>
        <b>${B.name}</b><span>${B.title}</span><em>"${B.lines[0]}"</em>
      </div>
    </div>
    <button class="btn" id="go">Enter the ${L.place} ▸</button>
  </div>`);
  if (from !== G.level) requestAnimationFrame(() => requestAnimationFrame(() => {
    const mk = $('marker'); if (!mk) return; const p = MAP_PTS[G.level - 1];
    mk.classList.add('moving'); mk.style.left = p[0] + '%'; mk.style.top = p[1] + '%';
  }));
  G.fromLevel = G.level;
  $('go').onclick = () => (Q.get('boss') === '1' ? startBoss() : startWave(1));
}

async function startWave(n) {
  G.wave = n; G.state = 'radio';
  hidePad();
  radioCard('THE MARKET is studying your playstyle<span class="dots"></span>', '', '');
  const t0 = performance.now();
  const stats = G.lastStats;
  const tags = deriveTags(stats, G.level);
  const boost = G.pendingBoost || 1; G.pendingBoost = 1;
  const dir = director(G.level, n, stats, { livesLeft: G.lives, boost });
  const tactics = retrieveTactics(tags, G.level, G.log);
  let plan = null, source = 'offline', model = '';
  const res = await callMarket({ mode: 'wave', level: G.level, wave: n, stats, log: G.log, livesLeft: G.lives, boost, decisions: G.decisions });
  if (res && !res.error) { plan = validatePlan(res, G.level, dir); source = 'claude'; model = res.model; }
  if (!plan) plan = offlinePlan({ level: G.level, tags, tactics, dir });
  const ms = Math.round(performance.now() - t0);
  const names = plan.tactics.map(id => TACTICS.find(t => t.id === id)?.name).filter(Boolean);
  G.brain.unshift({ kind: 'wave', level: G.level, wave: n, stats, tags, dir, retrieved: tactics.map(t => `${t.id} ${t.name}`), plan, source, model, ms });
  G.log.push({ n: G.log.length + 1, tactics: plan.tactics, tags, result: null });
  G.plan = plan;
  radioCard(esc(plan.taunt || '…'), `Wave ${n} of 3${names.length ? ` · Tactic: ${esc(names.join(' + '))}` : ''}`,
    tags.map(t => `<span class="chip tag">${esc(t)}</span>`).join('') + (source === 'offline' ? '<span class="chip">offline market</span>' : ''), true);
}

function radioCard(msg, line2, chips, ready) {
  show(`<div class="card radio">
    <div class="who">📈 INCOMING: ${GAME.commander}</div>
    <div class="msg">${msg}</div>
    ${line2 ? `<p class="muted">${line2}</p>` : ''}
    ${chips ? `<div>${chips}</div>` : ''}
    ${ready ? '<button class="btn" id="fight">Fight ▸</button>' : ''}
  </div>`);
  if (ready) { $('fight').onclick = launchWave; typewrite(document.querySelector('.radio .msg')); }
}

function launchWave() {
  hide(); showPad();
  G.queue = [];
  for (const gr of G.plan.groups) for (let i = 0; i < gr.count; i++) G.queue.push({ t: gr.at / 1000 + i * gr.interval / 1000 + 0.6, type: gr.type, side: gr.side, i });
  G.queue.sort((a, b) => a.t - b.t);
  G.waveT = 0; G.stats = newStats(); G.state = 'wave';
  G.active = G.next || {}; G.next = {};
  if (G.mods.waveShield) G.player.shield = 30;
  if (G.active.nextMult) G.texts.push({ x: W / 2, y: 112, s: 'BOATS BURNED: 2× VALUATION, 2× PAIN', t: 2, fixed: true, hint: true });
  G.texts.push({ x: W / 2, y: 90, s: `WAVE ${G.wave}`, t: 1.4, big: true, fixed: true });
  if (G.level === 1 && G.wave === 1 && !G.hinted) {
    G.hinted = true;
    const hints = isTouch ? ['SLIDE THE STICK TO RUN · HOLD FIRE TO SHOOT', 'PUSH THE STICK UP TO AIM AT FLYING EMAILS', 'TAP JUMP TWICE TO DOUBLE JUMP ONTO SHELVES']
      : ['HOLD X OR J TO SHOOT · SPACE TO JUMP', 'HOLD ↑ TO AIM AT FLYING EMAILS', 'PRESS SPACE TWICE TO DOUBLE JUMP ONTO SHELVES'];
    hints.forEach((h, i) => setTimeout(() => G?.texts.push({ x: W / 2, y: 120, s: h, t: 3, hint: true, fixed: true }), 1600 + i * 3200));
  }
}

function waveCleared() {
  const st = finishStats(G.stats);
  G.lastStats = st;
  G.log[G.log.length - 1].result = { damage: st.damage };
  const acc = st.shots ? st.hits / st.shots : 0;
  const accBonus = Math.round(acc * 300), clean = st.damage === 0 ? 500 : 0;
  addScore(accBonus + clean);
  G.enemies = G.enemies.filter(e => e.type !== 'mine'); G.ebullets = [];
  G.texts.push({ x: W / 2, y: 80, s: 'WAVE CLEAR', t: 1.6, big: true, fixed: true });
  G.texts.push({ x: W / 2, y: 104, s: `accuracy +${accBonus}${clean ? '  ·  no damage +500' : ''}`, t: 1.6, fixed: true });
  supplyDrop(st);
  G.state = 'between';
  G.active = {};
  const next = () => { if (G.wave < 3) startWave(G.wave + 1); else startBoss(); };
  setTimeout(() => { if (G.state !== 'between') return; if (G.wave === 1 || G.wave === 3) decide(next); else next(); }, 1900);
}

// HQ support (local rule, not the AI): help a struggling founder.
function supplyDrop(st) {
  let kind = null;
  if (st.died || G.lives <= 1) kind = G.lives < 3 && Math.random() < 0.6 ? 'bridge' : 'mentor';
  else if (st.damage >= 2) kind = 'mentor';
  else if (Math.random() < 0.4) kind = 'chai';
  if (kind) G.pickups.push({ kind, x: clamp(G.player.x + 40 * G.player.face, G.cam + 10, G.cam + W - 20), y: -10, w: 12, h: 12, vy: 0, t: 12 });
}

async function startBoss() {
  G.state = 'radio'; hidePad();
  const L = LEVELS[G.level], B = BOSSES[L.boss];
  radioCard(`${esc(B.name)} is reviewing your pitch<span class="dots"></span>`, '', '');
  const stats = G.lastStats, tags = deriveTags(stats, G.level);
  const t0 = performance.now();
  let plan = null, source = 'offline', model = '';
  const res = await callMarket({ mode: 'boss', level: G.level, stats, decisions: G.decisions });
  if (res && !res.error) { plan = validateBossPlan(res, G.level); source = 'claude'; model = res.model; }
  if (!plan) plan = offlineBossPlan({ level: G.level, tags });
  G.brain.unshift({ kind: 'boss', level: G.level, boss: B.name, tags, plan, source, model, ms: Math.round(performance.now() - t0) });
  show(`<div class="card radio">
    <div class="who">💼 ${esc(B.name)}</div>
    <div class="msg">"${esc(plan.taunt)}"</div>
    <p class="muted">${esc(B.title)}. Phase 1: ${plan.phases[0].map(p => BOSS_PATTERNS[p].name).join(', ')}</p>
    <button class="btn" id="fight">Pitch to win ▸</button></div>`);
  $('fight').onclick = () => {
    hide(); showPad();
    G.camLock = G.cam; G.stats = newStats(); G.state = 'boss';
    const flying = L.boss === 'shark';
    const size = { angel: [38, 50], shark: [70, 36], partner: [46, 62] }[L.boss];
    G.boss = { id: L.boss, x: G.cam + W - 90, y: flying ? 112 : GROUND - size[1], w: size[0], h: size[1], hp: B.hp, maxHp: B.hp, phase: 0, plan, idx: 0,
      cool: 1.5, act: null, at: 0, face: -1, vx: 0, vy: 0, flying, flash: 0, sayT: 2, say: B.lines[0], baseY: 112 };
  };
}

function bossPhaseUp() {
  const b = G.boss;
  b.phase++; b.idx = 0; G.shake = 0.4; G.hitStop = 0.12;
  G.texts.push({ x: W / 2, y: 80, s: `PHASE ${b.phase + 1}`, t: 1.3, big: true, fixed: true });
  G.pickups.push({ kind: 'chai', x: clamp(G.player.x, G.cam + 20, G.cam + W - 40), y: -10, w: 12, h: 12, vy: 0, t: 10 });
  // Ask the boss brain to re-plan with fresh data, without pausing the fight.
  const st = finishStats(G.stats);
  callMarket({ mode: 'boss', level: G.level, stats: st, decisions: G.decisions }).then(res => {
    const p = res && !res.error ? validateBossPlan(res, G.level) : null;
    if (p && G.boss === b) {
      for (let i = b.phase; i < 3; i++) b.plan.phases[i] = p.phases[i];
      b.say = p.taunt; b.sayT = 2.5;
      G.brain.unshift({ kind: 'boss', level: G.level, boss: BOSSES[b.id].name, tags: deriveTags(st, G.level), plan: p, source: 'claude', model: res.model, note: `re-plan at phase ${b.phase + 1}` });
    }
  });
}

function bossDefeated() {
  const b = G.boss;
  for (let i = 0; i < 40; i++) boom(b.x + rand(0, b.w), b.y + rand(0, b.h), i % 2 ? '#ffd166' : '#ff4d6d');
  addScore(2000 * G.level); G.shake = 0.8; G.hitStop = 0.25;
  G.rings.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: 4, t: 0.6, c: '#ffd166' });
  G.texts.push({ x: W / 2, y: 80, s: G.level === 3 ? 'TERM SHEET SIGNED!' : 'INVESTOR WON OVER!', t: 2.2, big: true, fixed: true });
  G.lastStats = finishStats(G.stats);
  G.boss = null; G.ebullets = []; G.enemies = []; G.state = 'between';
  setTimeout(stageClear, 2200);
}

function stageClear() {
  const L = LEVELS[G.level];
  const secs = Math.round(G.levelTime);
  const speed = Math.max(0, (L.parTime * 4 - secs) * 10);
  addScore(speed);
  const gained = G.score - G.levelStart;
  G.raised = { ...(G.raised || {}), [G.level]: gained };
  hidePad();
  const last = G.level === 3;
  if (last) return finale(true);
  show(`<div class="card">
    <div class="sub">${L.stage.toUpperCase()} ROUND CLOSED</div>
    <h2>💸 ${esc(S.name || 'Your startup')} raised its ${L.stage} round!</h2>
    <table class="tbl">
      <tr><td>Stage time</td><td>${secs}s</td></tr>
      <tr><td>Speed bonus</td><td>+${speed}</td></tr>
      <tr><td>Valuation added this stage</td><td>+${money(gained)}</td></tr>
      <tr><td>Total valuation</td><td>${money(G.score)}</td></tr>
    </table>
    ${S.brainOn ? '<button class="btn alt" id="brainEnd">🧠 See how THE MARKET played you</button>' : ''}
    <button class="btn" id="next">Continue the journey 🗺️ ▸</button>
  </div>`);
  $('brainEnd')?.addEventListener('click', openBrain);
  $('next').onclick = () => { G.fromLevel = G.level; G.level++; G.stageMult = 1; stageIntro(); };
}

function gameOver() { G.state = 'over'; hidePad(); setTimeout(() => finale(false), 900); }

function finale(won) {
  G.state = 'over'; hidePad();
  const best = G.score > S.best; if (best) { S.best = G.score; store.set('rw_best', S.best); }
  const name = esc(S.name || 'Your startup');
  show(`<div class="card wide" style="text-align:center">
    <div class="sub">${won ? 'SERIES A CLOSED' : 'OUT OF RUNWAY'}</div>
    <div class="logo" style="font-size:clamp(20px,5vw,30px)">${won ? '🦄 UNICORN TRACK' : '📉 SHUT DOWN'}</div>
    <p>${won ? `${name} beat THE MARKET and every investor. The term sheet is signed.` : `${name} ran out of runway at ${LEVELS[G.level].stage}. Founders fail forward: try again.`}</p>
    <div class="big">${money(G.score)}</div>
    <p class="muted">${best ? 'New personal best!' : `Your best: ${money(S.best)}`}</p>
    <div id="lb" class="lb"><p class="muted">Submitting to the leaderboard<span class="dots"></span></p></div>
    ${S.brainOn ? '<button class="btn alt" id="brainEnd">🧠 See how THE MARKET played you</button>' : ''}
    <button class="btn" id="again">Found a new startup ▸</button>
    <button class="btn alt" id="home">Back to title</button>
  </div>`);
  $('brainEnd')?.addEventListener('click', openBrain);
  $('again').onclick = newRun; $('home').onclick = title;
  const entry = { pid: S.pid, name: S.name || 'Stealth Startup', score: G.score, level: G.level, won };
  leaderboard(entry).then(d => { const el = $('lb'); if (el) el.innerHTML = boardHTML(d); });
}

/* ───────── Leaderboard: shared via /api/leaderboard, or this device only ───────── */
async function leaderboard(entry) {
  try {
    const r = await fetch('/api/leaderboard', entry ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(entry) } : {});
    if (r.ok) { const d = await r.json(); return { ...d, shared: true, mine: S.pid.slice(0, 6) }; }
  } catch { /* fall back to local */ }
  let local = store.get('rw_lb_local', []);
  let runId = null;
  if (entry) {
    runId = Date.now().toString(36);
    local.push({ id: runId, name: cleanName(entry.name) || 'Stealth Startup', score: entry.score, level: entry.level, won: entry.won, at: new Date().toLocaleDateString('en-CA') });
    local = local.sort((a, b) => b.score - a.score).slice(0, 20); store.set('rw_lb_local', local);
  }
  const rank = runId ? local.findIndex(e => e.id === runId) + 1 : 0;
  return { top: local, shared: false, mine: runId, rank };
}

function boardHTML(d) {
  const stageIcon = e => (e.won ? '🦄' : STAGE_ICON[e.level] || '🛏️');
  const rows = (d.top || []).map((e, i) => `<tr class="${e.id === d.mine ? 'me' : ''}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td class="nm">${esc(e.name)}</td><td>${stageIcon(e)}</td><td>${money(e.score)}</td></tr>`).join('');
  return `<div class="lb-head"><b>${d.shared ? '🌍 Global leaderboard' : '📱 Leaderboard (this device)'}</b>${d.rank ? `<span>You placed <b>#${d.rank}</b></span>` : ''}</div>
    ${rows ? `<table class="lbt"><thead><tr><th>#</th><th>Startup</th><th>Reached</th><th>Valuation</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">No runs yet. Be the first founder on the board.</p>'}
    ${d.shared ? '' : '<p class="muted small">Scores sync across players once the game is deployed with a database connected.</p>'}`;
}

/* ───────── AI call (Claude via Vercel function) with offline fallback ───────── */
async function callMarket(body) {
  if (S.offline) return null;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const r = await fetch('/api/market', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, startup: S.name, sessionId: S.session }), signal: ctrl.signal });
    if (r.status === 404 || r.status === 503) { S.offline = true; return null; }
    return await r.json();
  } catch { return null; } finally { clearTimeout(timer); }
}


/* ───────── Founder decisions ───────── */
function addScore(pts) { G.score += Math.round(pts * G.mods.mult * (G.stageMult || 1) * (G.active?.nextMult || 1)); }

function decisionOptions() {
  const tags = deriveTags(G.lastStats, G.level);
  const taken = new Set(G.decisions);
  const ok = id => !(DECISIONS[id].once && taken.has(id)) && !(id === 'bridge' && G.lives >= 5) && !(id === 'growth' && G.mods.maxHp <= 2);
  const fit = [...new Set(tags.flatMap(t => DECISION_FIT[t] || []))].filter(ok);
  const rest = Object.keys(DECISIONS).filter(id => ok(id) && !fit.includes(id)).sort(() => Math.random() - 0.5);
  const pick = [...fit.sort(() => Math.random() - 0.5).slice(0, 2), ...rest].slice(0, 3);
  return { pick, tags };
}

function decide(then) {
  G.state = 'decide'; hidePad();
  const { pick, tags } = decisionOptions();
  show(`<div class="card wide decision">
    <div class="sub">🧭 FOUNDER DECISION · ${LEVELS[G.level].stage.toUpperCase()}</div>
    <h2>What does ${esc(S.name || 'your startup')} do next?</h2>
    <p class="muted">Every choice has a cost. THE MARKET will see what you pick.</p>
    <div class="choices">${pick.map((id, i) => { const d = DECISIONS[id]; return `<button class="choice" data-id="${id}">
      <span class="key">${i + 1}</span><span class="ic">${d.icon}</span><b>${d.name}</b>
      <span class="pro">✅ ${d.pro}</span><span class="con">⚠️ ${d.con}</span></button>`; }).join('')}</div>
  </div>`);
  document.querySelectorAll('.choice').forEach(btn => btn.onclick = () => {
    const id = btn.dataset.id; applyDecision(id);
    G.brain.unshift({ kind: 'decision', id, offered: pick, tags });
    hide(); then();
  });
}

function applyDecision(id) {
  const fx = DECISIONS[id].fx, M = G.mods, P = G.player;
  G.decisions.push(id);
  if (fx.dmg) M.dmg += fx.dmg;
  if (fx.heat) M.heat *= fx.heat;
  if (fx.rate) M.rate *= fx.rate;
  if (fx.maxHp) { M.maxHp = clamp(M.maxHp + fx.maxHp, 2, 5); P.hp = Math.min(Math.max(P.hp + Math.max(0, fx.maxHp), 1), M.maxHp); }
  if (fx.weapon) M.weapon = fx.weapon;
  if (fx.stageMult) G.stageMult = fx.stageMult;
  if (fx.life) G.lives = Math.min(5, G.lives + fx.life);
  if (fx.boost) G.pendingBoost = fx.boost;
  if (fx.heal) { P.hp = M.maxHp; P.heat = 0; P.over = 0; }
  if (fx.score) G.score = Math.max(0, G.score + fx.score);
  if (fx.speed) M.speed *= fx.speed;
  if (fx.dash) M.dash *= fx.dash;
  if (fx.bugSpeed) M.bugSpeed *= fx.bugSpeed;
  if (fx.waveShield) M.waveShield = true;
  if (fx.mult) M.mult *= fx.mult;
  if (fx.cool) M.cool *= fx.cool;
  if (fx.emailMult) M.emailMult = fx.emailMult;
  if (fx.nextMult) G.next = { nextMult: fx.nextMult, nextPain: fx.nextPain };
}


/* ───────── Spawning ───────── */
const SIZE = { grunt: [15, 10], runner: [12, 14], turret: [18, 12], drone: [16, 9], mine: [12, 5], sniper: [12, 14], shielder: [18, 18] };
function spawn(q) {
  const P = G.player, type = q.type, [w, h] = SIZE[type];
  const e = { type, w, h, hp: ENEMIES[type].hp + (G.level === 3 && type !== 'mine' ? 1 : 0), t: rand(0, 1), vx: 0, vy: 0, face: -1, flash: 0, state: 0, anim: rand(0, 1), spawnT: 0.35 };
  const leftX = G.cam - w - 2, rightX = G.cam + W + 2;
  let side = q.side;
  if (side === 'both') side = q.i % 2 ? 'left' : 'right';
  if (side === 'behind') side = P.face > 0 ? 'left' : 'right';
  if (side === 'ahead' && type !== 'mine') side = P.face > 0 ? 'right' : 'left';
  if (type === 'drone') { e.x = clamp(P.x + rand(-140, 140), G.cam + 8, G.cam + W - 24); e.y = -14; e.hoverY = rand(48, 100); }
  else if (type === 'turret' || type === 'sniper') {
    const plats = LEVELS[G.level].platforms.filter(p => p[0] > G.cam - 20 && p[0] + p[2] < G.cam + W + 20 && !G.enemies.some(o => o.plat === p));
    const p = plats.length ? plats[Math.floor(Math.random() * plats.length)] : null;
    if (p) { e.plat = p; e.x = p[0] + p[2] / 2 - w / 2; e.y = p[1] - h; }
    else { e.x = side === 'left' ? G.cam + 6 : G.cam + W - w - 6; e.y = GROUND - h; }
    for (let i = 0; i < 8; i++) G.particles.push({ x: e.x + w / 2, y: e.y + h, vx: rand(-40, 40), vy: rand(-60, -10), t: 0.4, c: '#ffffff88', s: 2 });
  } else if (type === 'mine') {
    const dir = q.side === 'behind' ? -P.face : P.face;
    e.x = clamp(P.x + dir * (70 + q.i * 38), 8, ARENA - 20); e.y = GROUND - h;
  } else { e.x = side === 'left' ? leftX : rightX; e.y = GROUND - h; }
  e.face = e.x < P.x ? 1 : -1;
  G.enemies.push(e);
}

/* ───────── Main loop ───────── */
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  if (G && !S.paused && ['wave', 'boss', 'between'].includes(G.state)) {
    if (G.hitStop > 0) G.hitStop -= dt; else update(dt);
  }
  render(now / 1000);
  input.jumpHit = false; input.dashHit = false;
  requestAnimationFrame(frame);
}

function update(dt) {
  const P = G.player, st = G.stats, M = G.mods;
  G.levelTime += dt;
  if (G.state === 'wave') {
    G.waveT += dt;
    while (G.queue.length && G.queue[0].t <= G.waveT) spawn(G.queue.shift());
    if (!G.queue.length && !G.enemies.some(e => e.type !== 'mine') && G.waveT > 1) waveCleared();
  }
  /* ── Player movement: run, crouch, jump (coyote + buffer + variable height), dash, drop-through ── */
  const prevX = P.x;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const wantCrouch = input.down && P.onGround && P.dashT <= 0;
  if (wantCrouch !== P.crouch) { const bottom = P.y + P.h; P.crouch = wantCrouch; P.h = P.crouch ? 14 : 22; P.y = bottom - P.h; }
  if (dir) P.face = dir;
  P.coyote = P.onGround ? 0.1 : P.coyote - dt;
  P.buffer = input.jumpHit ? 0.12 : P.buffer - dt;
  P.dashCd -= dt;
  if (input.dashHit && P.dashCd <= 0) {
    P.dashT = 0.17; P.dashCd = 0.85 * M.dash; P.inv = Math.max(P.inv, 0.22); P.vy = 0;
    if (P.crouch) { P.crouch = false; P.y -= 8; P.h = 22; }
    if (st) st.dashes++;
    for (let i = 0; i < 6; i++) G.particles.push({ x: P.x + 6, y: P.y + P.h, vx: -P.face * rand(20, 80), vy: rand(-30, 0), t: 0.3, c: '#d9cfc1', s: 2 });
  }
  if (P.dashT > 0) {
    P.dashT -= dt; P.vx = P.face * 340 * M.speed; P.vy = 0;
    if (Math.floor(P.dashT * 60) % 2 === 0) G.ghosts.push({ x: P.x, y: P.y, face: P.face, t: 0.18, crouch: false });
  } else {
    P.vx = P.crouch ? 0 : dir * 96 * M.speed;
    if (P.buffer > 0 && (P.onGround || P.coyote > 0)) {
      if (input.down && P.onGround && P.y + P.h < GROUND - 1) { P.drop = 0.25; P.onGround = false; P.buffer = 0; }
      else { P.vy = -360; P.onGround = false; P.coyote = 0; P.buffer = 0; P.cut = false; if (st) st.jumps++;
        for (let i = 0; i < 5; i++) G.particles.push({ x: P.x + 6, y: P.y + P.h, vx: rand(-40, 40), vy: rand(-20, 0), t: 0.25, c: '#d9cfc1', s: 2 }); }
    } else if (P.buffer > 0 && P.airJumps > 0) {                                   // double jump
      P.vy = -310; P.airJumps--; P.buffer = 0; P.cut = false; if (st) st.jumps++;
      G.rings.push({ x: P.x + P.w / 2, y: P.y + P.h, r: 3, t: 0.3, c: '#8ff0e6' });
      for (let i = 0; i < 6; i++) G.particles.push({ x: P.x + 6, y: P.y + P.h, vx: rand(-60, 60), vy: rand(10, 40), t: 0.25, c: '#8ff0e6', s: 2 });
    }
    if (!input.jump && P.vy < -140 && !P.cut) { P.vy *= 0.65; P.cut = true; }          // short hop when jump is released early
    P.vy += GRAV * dt;
  }
  P.x += P.vx * dt;
  const minX = G.camLock !== null ? G.camLock : 0, maxX = G.camLock !== null ? G.camLock + W : ARENA;
  P.x = clamp(P.x, minX + 2, maxX - P.w - 2);
  const prevBottom = P.y + P.h, wasGround = P.onGround;
  P.y += P.vy * dt;
  P.drop -= dt;
  P.onGround = false;
  if (P.y + P.h >= GROUND) { P.y = GROUND - P.h; P.vy = 0; P.onGround = true; }
  else if (P.vy >= 0 && P.drop <= 0) for (const [px, py, pw] of LEVELS[G.level].platforms) {
    if (prevBottom <= py + 1 && P.y + P.h >= py && P.x + P.w > px && P.x < px + pw) { P.y = py - P.h; P.vy = 0; P.onGround = true; }
  }
  if (P.onGround) P.airJumps = 1;
  if (P.onGround && !wasGround) { P.land = 0.12; for (let i = 0; i < 4; i++) G.particles.push({ x: P.x + 6, y: P.y + P.h, vx: rand(-50, 50), vy: rand(-25, -5), t: 0.25, c: '#d9cfc1', s: 2 }); }
  P.land -= dt;
  P.anim += Math.abs(P.vx) * dt;
  P.inv = Math.max(0, P.inv - dt); P.spread = Math.max(0, P.spread - dt); P.shield = Math.max(0, P.shield - dt);
  P.cool -= dt; P.flash -= dt; P.sinceShot += dt;
  /* ── Burnout (weapon heat) ── */
  if (P.over > 0) { P.over -= dt; P.heat = Math.max(0, P.heat - 60 * dt); if (Math.random() < 0.4) G.particles.push({ x: P.x + 6 + P.face * 8, y: P.y + 6, vx: rand(-8, 8), vy: rand(-40, -20), t: 0.5, c: '#ffffff66', s: 2 }); }
  else if (P.sinceShot > 0.2) P.heat = Math.max(0, P.heat - 45 * M.cool * dt);
  if (input.fire && P.cool <= 0 && P.over <= 0 && P.dashT <= 0) fire();
  if (st) { st.frames++; if (!P.onGround) st.airFrames++; st.distance += Math.abs(P.x - prevX); st.xSum += P.x / ARENA; st.duration += dt; }
  /* ── Camera with a little look-ahead ── */
  if (G.camLock === null) { const target = clamp(P.x - W * 0.42 + P.face * 30, 0, ARENA - W); G.cam += (target - G.cam) * Math.min(1, dt * 6); }
  /* ── Projectiles ── */
  for (const b of G.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  G.bullets = G.bullets.filter(b => b.life > 0 && b.x > G.cam - 30 && b.x < G.cam + W + 30 && b.y > -20 && b.y < GROUND);
  for (const b of G.ebullets) {
    if (b.grav) b.vy += 400 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.grav && b.y + b.h >= GROUND) { b.life = 0; explode(b.x, GROUND - 4, ['#ff3b5c', '#ffd166'], 10); G.rings.push({ x: b.x, y: GROUND - 2, r: 3, t: 0.35, c: '#ff3b5c' }); if (Math.abs(P.x + P.w / 2 - b.x) < 24 && P.y + P.h > GROUND - 30) hurt(b.src); }
  }
  G.ebullets = G.ebullets.filter(b => b.life > 0 && b.x > G.cam - 60 && b.x < G.cam + W + 60 && b.y < GROUND + 2 && b.y > -40);
  updateEnemies(dt);
  if (G.boss) updateBoss(dt);
  collisions();
  for (const p of G.pickups) {
    p.vy += 300 * dt; p.y += p.vy * dt; p.t -= dt;
    if (p.y + p.h >= GROUND) { p.y = GROUND - p.h; p.vy = 0; }
    if (overlap(p, P)) { p.t = 0; pickup(p.kind); }
  }
  G.pickups = G.pickups.filter(p => p.t > 0);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g ?? 200) * dt; p.t -= dt; if (p.bounce && p.y > GROUND - 2) { p.y = GROUND - 2; p.vy *= -0.4; p.vx *= 0.7; } }
  G.particles = G.particles.filter(p => p.t > 0).slice(-400);
  for (const g of G.ghosts) g.t -= dt; G.ghosts = G.ghosts.filter(g => g.t > 0);
  for (const r of G.rings) { r.t -= dt; r.r += 90 * dt; } G.rings = G.rings.filter(r => r.t > 0);
  for (const t of G.texts) { t.t -= dt; if (!t.fixed) t.y -= 18 * dt; }
  G.texts = G.texts.filter(t => t.t > 0);
  G.shake = Math.max(0, G.shake - dt); G.hurtFlash = Math.max(0, (G.hurtFlash || 0) - dt * 1.5);
}

function fire() {
  const P = G.player, M = G.mods, Wp = WEAPONS[M.weapon];
  P.cool = Wp.cool * M.rate * (P.spread > 0 ? 1.15 : 1);
  P.heat += Wp.heat * M.heat; P.sinceShot = 0; P.flash = 0.05;
  if (P.heat >= 100) { P.heat = 100; P.over = 1.5; if (G.stats) G.stats.overheats++; G.texts.push({ x: P.x - G.cam + 6, y: P.y - 10, s: 'BURNOUT!', t: 1 }); }
  const moving = input.left || input.right;
  const up = input.up && !P.crouch;
  const ang = up ? (moving ? -Math.PI / 4 : -Math.PI / 2) : 0;
  const spreadA = M.weapon === 'laser' ? [-0.12, 0.12] : [-0.22, 0, 0.22];
  const angles = P.spread > 0 ? spreadA.map(a => ang + a) : [ang];
  const gunY = P.crouch ? P.y + 6 : up ? P.y + 2 : P.y + 10;
  for (const a of angles) {
    const straightUp = up && !moving;
    const vx = straightUp ? Math.sin(a + Math.PI / 2) * Wp.speed * 0.25 * P.face : Math.cos(a) * Wp.speed * P.face, vy = Math.sin(a) * Wp.speed;
    G.bullets.push({ x: P.x + (P.face > 0 ? P.w + 2 : -Wp.w - 2), y: gunY, w: straightUp ? Wp.h : Wp.w, h: straightUp ? Wp.w : Wp.h, vx, vy, life: 1.3, dmg: Wp.dmg + M.dmg, pierce: Wp.pierce, hit: new Set(), laser: M.weapon === 'laser' });
    if (G.stats) G.stats.shots++;
  }
}

function updateEnemies(dt) {
  const P = G.player, pc = P.x + P.w / 2;
  for (const e of G.enemies) {
    e.t += dt; e.anim += dt; e.flash = Math.max(0, e.flash - dt); e.spawnT = Math.max(0, e.spawnT - dt);
    const ec = e.x + e.w / 2, sp = ENEMIES[e.type].speed * (1 + (G.level - 1) * 0.12) * (e.type === 'grunt' ? G.mods.bugSpeed : 1);
    switch (e.type) {
      case 'grunt': case 'shielder':
        e.face = pc > ec ? 1 : -1; e.x += e.face * sp * dt;
        if (e.type === 'grunt' && e.t > 4 - G.level * 0.5) { e.t = rand(-1, 0); eshot(e.face > 0 ? e.x + e.w : e.x - 4, e.y + 4, e.face * 100, 0, 'grunt'); }
        break;
      case 'runner':
        if (!e.state) { e.face = pc > ec ? 1 : -1; e.state = 1; }
        e.x += e.face * sp * dt;
        if ((e.face > 0 && ec > pc + 90) || (e.face < 0 && ec < pc - 90)) e.state = 0;
        if (Math.random() < 0.2) G.particles.push({ x: ec - e.face * 6, y: e.y + e.h, vx: -e.face * 20, vy: -10, t: 0.2, c: '#d9cfc155', s: 1 });
        break;
      case 'drone':
        if (e.state === 0) { e.y += (e.hoverY - e.y) * 2 * dt; e.x += Math.sign(pc - ec) * sp * 0.6 * dt; if (e.t > 2.2 + (e.anim % 1)) { e.state = 1; e.t = 0; e.tx = pc; e.ty = P.y + 4; } }
        else if (e.state === 1) { const dx = e.tx - ec, dy = e.ty - e.y, d = Math.hypot(dx, dy) || 1, v = 120 + G.level * 20; e.x += dx / d * v * dt; e.y += dy / d * v * dt; if (d < 8 || e.t > 1.4) { e.state = 2; e.t = 0; } }
        else { e.y -= 90 * dt; if (e.y < e.hoverY) { e.state = 0; e.t = 0; } }
        e.face = pc > ec ? 1 : -1;
        break;
      case 'turret':
        e.face = pc > ec ? 1 : -1;
        if (e.t > 2.2 - G.level * 0.25) { e.t = 0; aimShot(e.face > 0 ? e.x + e.w + 2 : e.x - 4, e.y + 6, 120, 'turret'); e.recoil = 0.12; }
        e.recoil = Math.max(0, (e.recoil || 0) - dt);
        break;
      case 'sniper':
        e.face = pc > ec ? 1 : -1;
        if (e.t > 3.2 && e.state === 0) { e.state = 1; e.aim = { x: pc, y: P.y + 10 }; }
        if (e.t > 4.0) { e.state = 0; e.t = 0; aimShot(ec, e.y + 6, 240, 'sniper', e.aim); }
        break;
      case 'mine': break;
    }
    if (e.x < -40 || e.x > ARENA + 40) e.dead = true;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

function eshot(x, y, vx, vy, src, extra = {}) { G.ebullets.push({ x, y, w: 5, h: 5, vx, vy, life: 4, src, ...extra }); }
function aimShot(x, y, speed, src, target) {
  const P = G.player, tx = target ? target.x : P.x + P.w / 2, ty = target ? target.y : P.y + 10;
  const d = Math.hypot(tx - x, ty - y) || 1; eshot(x, y, (tx - x) / d * speed, (ty - y) / d * speed, src);
}

function updateBoss(dt) {
  const b = G.boss, P = G.player, pc = P.x + P.w / 2, bc = b.x + b.w / 2;
  b.flash = Math.max(0, b.flash - dt); b.sayT -= dt;
  if (b.sayT < -4) { b.say = BOSSES[b.id].lines[Math.floor(Math.random() * 3)]; b.sayT = 2.2; }
  if (!b.act || b.act.name !== 'charge') b.face = pc > bc ? 1 : -1;
  if (b.flying) { b.y = b.baseY + Math.sin(G.levelTime * 1.3) * 32; b.thrust = (b.thrust || 0) + dt; if (!b.act) b.x += Math.sign(pc - bc) * 25 * dt; }
  else if (!b.onGround) { b.vy += GRAV * dt; b.y += b.vy * dt; if (b.y + b.h >= GROUND) { b.y = GROUND - b.h; b.vy = 0; b.onGround = true; if (b.act?.name === 'stomp') { eshot(b.x, GROUND - 10, -160, 0, 'boss', { w: 14, h: 10, wave: true }); eshot(b.x + b.w - 14, GROUND - 10, 160, 0, 'boss', { w: 14, h: 10, wave: true }); G.shake = 0.3; G.rings.push({ x: b.x + b.w / 2, y: GROUND - 2, r: 6, t: 0.4, c: '#ff6b35' }); } } }
  b.x = clamp(b.x, G.camLock + 4, G.camLock + W - b.w - 4);
  const hard = b.phase === 2 ? 1.4 : b.phase === 1 ? 1.15 : 1;
  if (!b.act) {
    b.cool -= dt * hard;
    if (b.cool <= 0) { const list = b.plan.phases[b.phase]; b.act = { name: list[b.idx % list.length], t: 0, n: 0 }; b.idx++; }
    return;
  }
  const a = b.act; a.t += dt * hard;
  const done = () => { b.act = null; b.cool = 1.3; };
  const mx = b.face > 0 ? b.x + b.w : b.x, my = b.y + b.h / 2;
  switch (a.name) {
    case 'cannon': if (a.n < 3 && a.t > 0.3 + a.n * 0.5) { a.n++; eshot(mx, GROUND - 16, b.face * 150, 0, 'boss', { w: 10, h: 10 }); } if (a.t > 1.9) done(); break;
    case 'charge':
      if (a.t < 0.7) { b.flash = 0.1; a.dir = b.face; }
      else { b.x += a.dir * 250 * dt; if (b.x <= G.camLock + 5 || b.x + b.w >= G.camLock + W - 5 || a.t > 2.6) done(); }
      break;
    case 'stomp': if (a.n === 0 && a.t > 0.25 && !b.flying) { a.n = 1; b.vy = -260; b.onGround = false; } if (a.t > 1.8) done(); break;
    case 'barrage':
      if (a.n < (b.phase === 2 ? 2 : 1) && a.t > 0.4 + a.n * 0.5) {
        a.n++; const base = Math.atan2(P.y + 10 - my, pc - mx);
        for (let k = -3; k <= 3; k++) eshot(mx, my, Math.cos(base + k * 0.16) * 130, Math.sin(base + k * 0.16) * 130, 'boss');
      }
      if (a.t > 1.6) done(); break;
    case 'drones':
      if (a.n === 0 && a.t > 0.3) { a.n = 1; if (G.enemies.filter(e => e.type === 'drone').length < 4) for (let k = 0; k < 2; k++) G.enemies.push({ type: 'drone', w: 16, h: 11, hp: 2, t: k, x: bc + (k ? 20 : -20), y: b.y, vx: 0, vy: 0, face: -1, flash: 0, state: 0, hoverY: rand(50, 90) }); }
      if (a.t > 1.2) done(); break;
    case 'bombs':
      if (a.n < 3 && a.t > 0.3 + a.n * 0.3) { a.n++; const tx = clamp(pc + P.vx * 0.8 + rand(-30, 30), G.camLock + 10, G.camLock + W - 10); const T = 1.1; eshot(bc, b.y, (tx - bc) / T, (GROUND - 8 - b.y - 0.5 * 400 * T * T) / T, 'boss', { w: 8, h: 8, grav: true, flag: true }); }
      if (a.t > 1.6) done(); break;
    case 'sweep': if (a.n < 7 && a.t > 0.3 + a.n * 0.12) { eshot(mx, 72 + a.n * 17, b.face * 170, 0, 'boss', { w: 8, h: 4 }); a.n++; } if (a.t > 1.6) done(); break;
    case 'laser':
      a.state = a.t < 1.0 ? 'tele' : a.t < 1.7 ? 'fire' : 'end';
      if (a.state === 'fire' && P.y + P.h > GROUND - 12) hurt('boss');
      if (a.state === 'fire') G.shake = 0.1;
      if (a.state === 'end') done(); break;
    default: done();
  }
}


const DEBRIS = { grunt: ['#6fd16f', '#3e8f45', '#ff3b5c'], runner: ['#f1ede4', '#ff3b5c', '#5b5f6b'], drone: ['#f1ede4', '#c9c2b4', '#ff3b5c'],
  turret: ['#e63946', '#ffffff', '#7a5236', '#ffe07a'], sniper: ['#fff3d6', '#d9c08f', '#b3122f'], mine: ['#9b4dff', '#5c1fa8', '#ff3b5c'], shielder: ['#4d5d6b', '#d4a017', '#d39a5f'] };

function collisions() {
  const P = G.player;
  for (const b of G.bullets) {
    if (b.life <= 0) continue;
    for (const e of G.enemies) {
      if (b.life <= 0 || e.dead || b.hit.has(e) || !overlap(b, e)) continue;
      if (e.type === 'shielder' && Math.abs(b.vy) < 1 && Math.sign(b.vx) === -e.face) { b.life = 0; spark(b.x, b.y, '#ffe07a'); G.particles.push({ x: b.x, y: b.y, vx: -b.vx * 0.3, vy: -80, t: 0.4, c: '#ffe07a', s: 2 }); continue; }
      if (G.stats) G.stats.hits++;
      b.hit.add(e); if (!b.pierce) b.life = 0;
      e.hp -= b.dmg; e.flash = 0.08; e.x += Math.sign(b.vx) * 2; spark(b.x, b.y, '#fff');
      if (e.hp <= 0) kill(e);
    }
    if (G.boss && b.life > 0 && !b.hit.has(G.boss) && overlap(b, G.boss)) {
      b.hit.add(G.boss); if (!b.pierce) b.life = 0; if (G.stats) G.stats.hits++;
      const B = G.boss; B.hp -= b.dmg; B.flash = 0.06; spark(b.x, b.y, '#ffe07a');
      if (B.phase === 0 && B.hp <= B.maxHp * 0.66) bossPhaseUp();
      else if (B.phase === 1 && B.hp <= B.maxHp * 0.33) bossPhaseUp();
      if (B.hp <= 0) { bossDefeated(); break; }
    }
  }
  G.enemies = G.enemies.filter(e => !e.dead);
  for (const e of G.enemies) if (e.spawnT <= 0 && overlap(e, P)) { hurt(e.type); if (e.type === 'mine') kill(e, true); }
  for (const b of G.ebullets) if (overlap(b, P)) { if (!b.wave) b.life = 0; hurt(b.src); }
  if (G.boss && overlap(G.boss, P)) hurt('boss');
}

function kill(e, noScore) {
  e.dead = true;
  explode(e.x + e.w / 2, e.y + e.h / 2, DEBRIS[e.type] || ['#fff'], e.type === 'shielder' || e.type === 'turret' ? 22 : 14);
  G.rings.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 2, t: 0.25, c: '#ffffff' });
  G.hitStop = Math.max(G.hitStop, 0.035); G.shake = Math.max(G.shake, 0.08);
  if (noScore) return;
  let pts = ENEMIES[e.type].score * G.level * (e.type === 'drone' ? G.mods.emailMult : 1);
  const before = G.score; addScore(pts); pts = G.score - before;
  if (G.stats) G.stats.kills[e.type] = (G.stats.kills[e.type] || 0) + 1;
  G.texts.push({ x: e.x + e.w / 2 - G.cam, y: e.y - 4, s: `+${money(pts)}`, t: 0.8 });
}

function hurt(src) {
  const P = G.player;
  if (P.inv > 0 || G.state === 'over' || S.god) return;
  if (P.shield > 0) { P.shield = 0; P.inv = 1; G.rings.push({ x: P.x + 6, y: P.y + 11, r: 6, t: 0.4, c: '#2ec4b6' }); return; }
  const dmg = G.active?.nextPain || 1;
  P.hp -= dmg; P.inv = 1.3; G.shake = 0.3; G.hurtFlash = 0.35; G.hitStop = 0.06;
  P.vy = -140; P.onGround = false;
  if (G.stats) { G.stats.damage += dmg; G.stats.hitsTakenBy[src] = (G.stats.hitsTakenBy[src] || 0) + 1; }
  if (P.hp <= 0) {
    G.lives--; if (G.stats) G.stats.died = true;
    explode(P.x + 6, P.y + 10, ['#2ec4b6', '#f28c28', '#33568f'], 26);
    if (G.lives <= 0) return gameOver();
    P.hp = G.mods.maxHp; P.inv = 2.5; P.heat = 0; P.over = 0; G.ebullets = [];
    G.texts.push({ x: W / 2, y: 90, s: 'RUNWAY −1 MONTH', t: 1.5, big: true, fixed: true });
  }
}

function pickup(kind) {
  const P = G.player;
  G.rings.push({ x: P.x + 6, y: P.y + 10, r: 4, t: 0.4, c: '#ffe07a' });
  if (kind === 'chai') { P.spread = 15; P.heat = 0; G.texts.push({ x: P.x - G.cam, y: P.y - 8, s: 'CHAI! SPREAD SHOT', t: 1.2 }); }
  if (kind === 'mentor') { P.shield = 20; G.texts.push({ x: P.x - G.cam, y: P.y - 8, s: 'MENTOR SHIELD', t: 1.2 }); }
  if (kind === 'bridge') { G.lives = Math.min(5, G.lives + 1); G.texts.push({ x: P.x - G.cam, y: P.y - 8, s: 'BRIDGE ROUND +1 MONTH', t: 1.4 }); }
}

function explode(x, y, colors, n) {
  for (let i = 0; i < n; i++) G.particles.push({ x, y, vx: rand(-110, 110), vy: rand(-170, -20), t: rand(0.4, 0.9), c: colors[i % colors.length], s: i % 3 ? 2 : 3, g: 420, bounce: true });
  for (let i = 0; i < 6; i++) G.particles.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-20, 20), vy: rand(-30, -5), t: rand(0.3, 0.6), c: '#ffffff55', s: 4, g: -20 });
}
function spark(x, y, c) { for (let i = 0; i < 4; i++) G.particles.push({ x, y, vx: rand(-60, 60), vy: rand(-70, 10), t: 0.22, c, s: 1 }); }
function boom(x, y, c) { explode(x, y, [c], 3); }


/* ───────── Render ───────── */
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!S.ready) { ctx.fillStyle = '#0d0a14'; ctx.fillRect(0, 0, W, H); return; }
  if (!G || G.state === 'idle') { drawScene(ctx, 1, t * 12, t); drawVignette(ctx, 1); return; }
  const L = LEVELS[G.level];
  const sx = G.shake > 0 ? rand(-2, 2) : 0, sy = G.shake > 0 ? rand(-2, 2) : 0;
  ctx.setTransform(1, 0, 0, 1, Math.round(sx), Math.round(sy));
  drawScene(ctx, G.level, G.cam, t);
  ctx.save(); ctx.translate(-Math.round(G.cam), 0);
  drawFloor(ctx, G.level, G.cam);
  for (const [px, py, pw] of L.platforms) if (px + pw > G.cam - 10 && px < G.cam + W + 10) drawPlatform(ctx, G.level, px, py, pw);
  for (const p of G.pickups) drawPickup(p, t);
  for (const e of G.enemies) drawEnemy(e);
  if (G.boss) drawBoss(G.boss, t);
  for (const g of G.ghosts) { ctx.globalAlpha = g.t * 3; drawSprite(ctx, 'founder_run', 0, g.x + 6, g.y + 22, g.face, true); ctx.globalAlpha = 1; }
  if (G.state !== 'over' || G.lives > 0) drawPlayer(G.player, t);
  for (const b of G.bullets) drawBullet(b);
  for (const b of G.ebullets) drawEBullet(b, t);
  for (const r of G.rings) { ctx.strokeStyle = r.c; ctx.globalAlpha = Math.min(1, r.t * 3); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const p of G.particles) { ctx.globalAlpha = Math.min(1, p.t * 3); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s || 2, p.s || 2); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawVignette(ctx, G.level);
  drawHUD(L, t);
}

function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function shadow(cx, y, w) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(Math.round(cx), Math.min(GROUND, y) + 1, w / 2, 2.5, 0, 0, 7); ctx.fill(); }
function groundUnder(o) {
  let best = GROUND;
  for (const [px0, py, pw] of LEVELS[G.level].platforms) if (o.x + o.w > px0 && o.x < px0 + pw && py >= o.y + o.h - 1 && py < best) best = py;
  return best;
}

function drawPlayer(P, t) {
  const blink = P.inv > 0 && P.dashT <= 0 && Math.floor(P.inv * 14) % 2;
  const gy = groundUnder(P); shadow(P.x + P.w / 2, gy, P.onGround ? 14 : Math.max(6, 14 - (gy - P.y - P.h) / 8));
  if (blink) return;
  let name = 'founder_idle', frame = Math.floor(t * 2) % 2;
  if (P.crouch) { name = 'founder_crouch'; frame = 0; }
  else if (!P.onGround) { name = 'founder_jump'; frame = 0; }
  else if (Math.abs(P.vx) > 1) { name = 'founder_run'; frame = Math.floor(P.anim / 9) % 4; }
  const squash = P.land > 0 && !P.crouch;
  const cx = P.x + P.w / 2, bottom = P.y + P.h + 1;
  if (squash) { ctx.save(); ctx.translate(cx, bottom); ctx.scale(1.12, 0.88); ctx.translate(-cx, -bottom); }
  drawSprite(ctx, name, frame, cx, bottom, P.face, P.over > 0 && Math.floor(t * 10) % 2 === 0 && false);
  if (squash) ctx.restore();
  // gadget aim indicator + muzzle flash
  const up = input.up && !P.crouch, moving = input.left || input.right;
  const gx = P.face > 0 ? P.x + P.w + 3 : P.x - 3, gyy = P.crouch ? P.y + 6 : up ? P.y + 2 : P.y + 10;
  if (up) px(P.face > 0 ? P.x + P.w : P.x - 3, P.y - (moving ? 2 : 5), 3, 7, '#9aa0ad');
  if (P.flash > 0) { ctx.fillStyle = '#fff6c4'; ctx.beginPath(); ctx.arc(gx, gyy + 1, 4, 0, 7); ctx.fill(); px(gx - 1, gyy, 3, 3, '#ffffff'); }
  if (P.shield > 0) { ctx.strokeStyle = `rgba(46,196,182,${0.5 + Math.sin(t * 8) * 0.2})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, P.y + P.h / 2, 13, P.h / 2 + 5, 0, 0, 7); ctx.stroke(); }
  // burnout meter above the head while it matters
  if (P.heat > 5 || P.over > 0) {
    const w = 18, x0 = cx - w / 2, y0 = P.y - 8;
    px(x0 - 1, y0 - 1, w + 2, 4, '#120d18');
    px(x0, y0, w * Math.min(1, P.heat / 100), 2, P.over > 0 ? (Math.floor(t * 10) % 2 ? '#ff3b5c' : '#ffffff') : P.heat > 70 ? '#ff6b35' : '#ffe07a');
  }
  if (P.dashCd > 0 && P.dashCd < 0.85 * G.mods.dash) px(cx - 9, P.y - 4, 18 * (1 - P.dashCd / (0.85 * G.mods.dash)), 1, '#8ff0e6');
}

function drawEnemy(e) {
  if (e.type !== 'drone' && e.type !== 'mine') shadow(e.x + e.w / 2, groundUnder(e), e.w);
  if (e.type === 'drone') shadow(e.x + e.w / 2, GROUND, 10);
  const name = e.type, frame = Math.floor(e.anim * (e.type === 'runner' ? 10 : e.type === 'drone' ? 8 : e.type === 'mine' ? 3 : 6));
  const cx = e.x + e.w / 2 - (e.type === 'turret' && e.recoil > 0 ? e.face * 2 : 0);
  const spawnIn = e.spawnT > 0;
  if (spawnIn) ctx.globalAlpha = 1 - e.spawnT / 0.35;
  drawSprite(ctx, name, frame, cx, e.y + e.h + 1, e.face, e.flash > 0);
  ctx.globalAlpha = 1;
  if (e.type === 'sniper' && e.state === 1 && e.aim) {
    ctx.strokeStyle = Math.floor(e.t * 12) % 2 ? '#ff3b5ccc' : '#ff3b5c55'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(e.x + e.w / 2, e.y + 6); ctx.lineTo(e.aim.x, e.aim.y); ctx.stroke(); ctx.setLineDash([]);
    px(e.aim.x - 2, e.aim.y - 2, 4, 4, '#ff3b5c');
  }
  if (e.type === 'drone' && e.state === 1) px(e.x + e.w / 2 - 1, e.y - 5, 2, 3, '#ff3b5c');
}

function drawBoss(b, t) {
  const bob = b.flying ? 0 : Math.round(Math.sin(t * 3) * 1);
  const gy = b.flying ? GROUND : b.y + b.h;
  shadow(b.x + b.w / 2, GROUND, b.w * (b.flying ? 0.6 : 0.9));
  if (b.id === 'shark') { for (const ox of [12, 62]) { const fl = 4 + Math.random() * 5; ctx.fillStyle = '#36f1cd'; ctx.fillRect(b.x + ox - 2, b.y + b.h + 2, 6, fl); ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x + ox, b.y + b.h + 2, 2, fl * 0.6); } }
  drawSprite(ctx, 'boss_' + b.id, 0, b.x + b.w / 2, b.y + b.h + 1 + bob, b.face, b.flash > 0);
  if (b.id === 'angel') { ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.8 + Math.sin(t * 4) * 0.2; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y - 3 + bob, 10, 3, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (b.id === 'partner' && b.phase === 2) { const ex = b.x + b.w / 2 + (b.face > 0 ? 1 : -9); px(ex, b.y + 10 + bob, 3, 2, '#ff1744'); px(ex + 8, b.y + 10 + bob, 3, 2, '#ff1744'); }
  void gy;
  const a = b.act;
  if (a?.name === 'laser') {
    if (a.state === 'tele') { px(G.camLock, GROUND - 7, W, 1, Math.floor(a.t * 12) % 2 ? '#ff3b5c' : '#ff3b5c44'); ctx.fillStyle = 'rgba(255,59,92,0.08)'; ctx.fillRect(G.camLock, GROUND - 14, W, 14); }
    if (a.state === 'fire') { px(G.camLock, GROUND - 13, W, 11, '#ff3b5ccc'); px(G.camLock, GROUND - 10, W, 5, '#ffd1da'); px(G.camLock, GROUND - 8, W, 1, '#ffffff'); }
  }
  if (a?.name === 'charge' && a.t < 0.7) { px(b.x, b.y - 10, b.w, 2, Math.floor(a.t * 12) % 2 ? '#ff3b5c' : '#ffffff'); }
  if (b.sayT > 0) {
    ctx.font = '7px "Press Start 2P", monospace';
    const txt = b.say.slice(0, 34), tw = Math.min(230, ctx.measureText(txt).width + 12);
    const bx = clamp(b.x + b.w / 2 - tw / 2, G.camLock + 4, G.camLock + W - tw - 4), by = Math.max(46, b.y - 24);
    px(bx - 1, by - 1, tw + 2, 18, '#120d18'); px(bx, by, tw, 16, '#fffbe6'); px(clamp(b.x + b.w / 2, bx + 6, bx + tw - 8), by + 16, 4, 3, '#fffbe6');
    ctx.fillStyle = '#120d18'; ctx.fillText(txt, bx + 6, by + 11);
  }
}

function drawBullet(b) {
  if (b.laser) { ctx.fillStyle = '#ff6bd5'; ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2); px(b.x, b.y, b.w, b.h, '#ffffff'); return; }
  ctx.fillStyle = 'rgba(255,224,122,0.35)'; ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  px(b.x, b.y, b.w, b.h, '#ffe07a'); px(b.x + 1, b.y, Math.max(1, b.w - 2), 1, '#ffffff');
}

function drawEBullet(b, t) {
  if (b.wave) { px(b.x, b.y, b.w, b.h, '#ff6b35'); px(b.x + 2, b.y - 4, b.w - 4, 4, '#ffe07a'); px(b.x + 4, b.y - 7, b.w - 8, 3, '#ffffff'); return; }
  if (b.flag) { px(b.x + 3, b.y, 1, 9, '#2b2b2b'); px(b.x + 4, b.y, 6, 4, Math.floor(t * 8) % 2 ? '#e63946' : '#ff3b5c'); return; }
  if (b.src === 'turret') { px(b.x - 1, b.y - 1, 8, 6, '#120d18'); px(b.x, b.y, 6, 4, '#ffe07a'); px(b.x + 1, b.y + 1, 1, 2, '#e63946'); px(b.x + 4, b.y + 1, 1, 2, '#e63946'); return; }
  if (b.src === 'boss') {
    ctx.fillStyle = 'rgba(255,59,92,0.35)'; ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    px(b.x, b.y, b.w, b.h, '#ff3b5c'); px(b.x + 1, b.y + 1, Math.max(1, b.w - 2), Math.max(1, b.h - 2), '#ffd1da');
    if (b.w >= 8) { ctx.fillStyle = '#120d18'; ctx.font = '7px "Press Start 2P", monospace'; ctx.fillText('?', b.x + 1, b.y + b.h - 1); }
    return;
  }
  if (b.src === 'sniper') { px(b.x - 3, b.y, 8, 2, '#ff3b5c'); px(b.x, b.y, 3, 2, '#ffffff'); return; }
  px(b.x - 1, b.y - 1, 6, 6, '#120d18'); px(b.x, b.y, 4, 4, '#ff6b35'); px(b.x + 1, b.y + 1, 1, 1, '#ffe07a');
}

function drawPickup(p, t) {
  if (p.t < 3 && Math.floor(p.t * 6) % 2) return;
  const bob = p.vy === 0 ? Math.round(Math.sin(t * 4) * 2) : 0;
  ctx.fillStyle = 'rgba(255,224,122,0.25)'; ctx.beginPath(); ctx.arc(p.x + 6, p.y + 6 + bob, 9, 0, 7); ctx.fill();
  drawSprite(ctx, 'pick_' + p.kind, 0, p.x + 6, p.y + p.h + bob, 1);
}


function heart(x, y, c) { px(x, y + 1, 7, 3, c); px(x + 1, y, 2, 1, c); px(x + 4, y, 2, 1, c); px(x + 1, y + 4, 5, 1, c); px(x + 2, y + 5, 3, 1, c); px(x + 3, y + 6, 1, 1, c); }
function calendar(x, y) { px(x, y + 1, 8, 8, '#f5efe6'); px(x, y + 1, 8, 3, '#ff4d6d'); px(x + 2, y, 1, 2, '#888'); px(x + 5, y, 1, 2, '#888'); px(x + 2, y + 5, 4, 1, '#999'); }

function drawHUD(L, now) {
  const P = G.player;
  if (G.hurtFlash > 0) { ctx.fillStyle = `rgba(255,40,70,${G.hurtFlash})`; ctx.fillRect(0, 0, W, H); }
  if (P.hp === 1 && ['wave', 'boss'].includes(G.state)) {
    const a = 0.25 + Math.sin(performance.now() / 180) * 0.12;
    const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(255,0,40,0)'); gr.addColorStop(1, `rgba(255,0,40,${a})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  ctx.font = '8px "Press Start 2P", monospace'; ctx.textBaseline = 'alphabetic';
  px(0, 0, W, 20, '#000000b8'); px(0, 20, W, 1, L.accent);
  const label = L.stage.toUpperCase();
  ctx.fillStyle = L.accent; ctx.fillText(label, 6, 14);
  let x = 12 + ctx.measureText(label).width;
  for (let i = 0; i < G.mods.maxHp; i++) heart(x + i * 10, 6, i < P.hp ? '#ff4d6d' : '#3a3340');
  x += G.mods.maxHp * 10 + 6;
  for (let i = 0; i < G.lives; i++) calendar(x + i * 10, 5);
  // Stage progress: 3 waves + boss
  const cx = W / 2 - 34;
  for (let i = 0; i < 3; i++) {
    const done = i < G.wave - 1 || (i === G.wave - 1 && (G.state === 'between' || G.state === 'boss' || G.boss)) || G.state === 'boss';
    const cur = i === G.wave - 1 && G.state === 'wave';
    px(cx + i * 15, 7, 11, 6, done ? L.accent : cur ? (Math.floor(performance.now() / 300) % 2 ? '#fff' : '#bbb') : '#3a3340');
  }
  px(cx + 47, 5, 12, 10, G.state === 'boss' ? '#ff4d6d' : '#3a3340'); px(cx + 50, 3, 6, 2, G.state === 'boss' ? '#ff4d6d' : '#3a3340');
  ctx.fillStyle = '#9a90a8'; ctx.fillText(`${Math.floor(G.levelTime)}s`, cx + 66, 14);
  ctx.fillStyle = '#ffd166'; const val = money(G.score); ctx.fillText(val, W - 6 - ctx.measureText(val).width, 14);
  ctx.font = '6px "Press Start 2P", monospace';
  if (G.state === 'wave') {
    const left = G.queue.length + G.enemies.filter(e => e.type !== 'mine').length;
    ctx.fillStyle = '#ffffffaa'; const t = `${left} LEFT`; ctx.fillText(t, W - 6 - ctx.measureText(t).width, 30);
  }
  if (S.offline) { ctx.fillStyle = '#ff4d6d'; ctx.fillText('OFFLINE AI', 6, 30); }
  if (P.spread > 0) { ctx.fillStyle = '#ffd166'; ctx.fillText(`CHAI ${Math.ceil(P.spread)}s`, 6, 40); }
  if (P.shield > 0) { ctx.fillStyle = '#2ec4b6'; ctx.fillText('MENTOR ON', 6, P.spread > 0 ? 50 : 40); }
  if (G.decisions.length) { ctx.font = '8px sans-serif'; ctx.fillText(G.decisions.map(id => DECISIONS[id].icon).join(''), 6, H - 6); ctx.font = '6px "Press Start 2P", monospace'; }
  if (G.mods.weapon === 'laser') { ctx.fillStyle = '#ff6bd5'; ctx.fillText('LASER FOCUS', W - 6 - ctx.measureText('LASER FOCUS').width, 40); }
  if (G.active?.nextMult) { ctx.fillStyle = '#ff6b35'; ctx.fillText('2× BOATS BURNED', W - 6 - ctx.measureText('2× BOATS BURNED').width, G.mods.weapon === 'laser' ? 50 : 40); }
  if (G.boss) {
    const B = G.boss; ctx.font = '7px "Press Start 2P", monospace'; ctx.fillStyle = '#fff';
    const n = BOSSES[B.id].name; ctx.fillText(n, W / 2 - ctx.measureText(n).width / 2, 32);
    px(110, 36, 260, 7, '#00000088'); px(111, 37, Math.max(0, 258 * B.hp / B.maxHp), 5, B.phase === 2 ? '#ff1744' : '#ff4d6d');
    for (const t of [0.66, 0.33]) px(111 + 258 * t, 35, 1, 9, '#fff');
  }
  for (const t of G.texts) {
    ctx.font = t.big ? '14px "Press Start 2P", monospace' : t.hint ? '7px "Press Start 2P", monospace' : '7px "Press Start 2P", monospace';
    const tw = ctx.measureText(t.s).width, tx = clamp(t.x - tw / 2, 4, W - tw - 4);
    if (t.hint) { px(tx - 6, t.y - 10, tw + 12, 15, '#000000aa'); }
    ctx.fillStyle = '#000'; ctx.fillText(t.s, tx + 1, t.y + 1);
    ctx.fillStyle = t.big ? '#ffd166' : t.hint ? '#36f1cd' : '#fff'; ctx.fillText(t.s, tx, t.y);
  }
}


/* ───────── UI helpers ───────── */
function typewrite(el) {
  if (!el) return; const full = el.textContent; el.textContent = ''; let i = 0;
  const tick = () => { if (!el.isConnected) return; el.textContent = full.slice(0, ++i); if (i < full.length) setTimeout(tick, 22); };
  tick();
}
function show(html) { const o = $('overlay'); o.innerHTML = html; o.classList.remove('hidden'); }
function hide() { $('overlay').classList.add('hidden'); $('overlay').innerHTML = ''; }
function showPad() { if (isTouch) $('pad').classList.remove('hidden'); $('brainBtn').classList.toggle('hidden', !S.brainOn); }
function hidePad() { $('pad').classList.add('hidden'); Object.keys(input).forEach(k => { input[k] = false; }); }

function togglePause() {
  if (!G || !['wave', 'boss', 'between'].includes(G.state)) return;
  S.paused = !S.paused;
  if (S.paused) {
    hidePad();
    show(`<div class="card"><h2>❚❚ Paused</h2><p class="muted">Take a breath, founder.</p>
      <button class="btn" id="resume">Resume ▸</button>${S.brainOn ? '<button class="btn alt" id="brainP">🧠 AI brain</button>' : ''}<button class="btn alt" id="quit">Quit to title</button></div>`);
    $('resume').onclick = togglePause; $('quit').onclick = () => { S.paused = false; title(); };
    $('brainP')?.addEventListener('click', openBrain);
  } else { hide(); showPad(); }
}
$('pauseBtn').onclick = togglePause;
$('brainBtn').onclick = openBrain;

function openBrain() {
  const el = $('brain');
  const list = a => (a?.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="muted">none</span>');
  const entries = (G?.brain || []).map(e => {
    if (e.kind === 'wave') {
      const st = e.stats;
      return `<div class="entry"><b>📈 Wave ${e.wave} · ${LEVELS[e.level].stage}</b> <code>${e.source === 'claude' ? esc(e.model) : 'offline market'} · ${e.ms}ms</code><br>
        <b>1. Telemetry:</b> ${st ? `accuracy ${st.shots ? Math.round(st.hits / st.shots * 100) : 0}%, air ${Math.round((st.airTime || 0) * 100)}%, jumps ${st.jumps}, damage ${st.damage}${st.died ? ', lost a life' : ''}, hit by ${esc(JSON.stringify(st.hitsTakenBy))}` : 'none (opening wave)'}<br>
        <b>2. Playstyle tags:</b> ${e.tags.map(t => `<code>${esc(t)}</code>`).join(' ')}<br>
        <b>3. Director:</b> budget ${e.dir.budget}, max intensity ${e.dir.intensityCap} (${esc(e.dir.mood)})<br>
        <b>4. RAG · tactics retrieved:</b>${list(e.retrieved)}
        <b>5. Plan:</b> ${esc(e.plan.analysis)}<br>Tactics ${esc(e.plan.tactics.join(', '))}, intensity ${e.plan.intensity}, cost ${e.plan.cost}<br>
        <code>${esc(e.plan.groups.map(g => `${g.count}× ${ENEMIES[g.type].name} (${g.side})`).join(' · '))}</code>
        ${e.plan.fixes?.length ? `<br><b>Safety fixes:</b> ${esc(e.plan.fixes.join('; '))}` : ''}<br><b>Message:</b> "${esc(e.plan.taunt)}"</div>`;
    }
    if (e.kind === 'decision') { const d = DECISIONS[e.id]; return `<div class="entry"><b>🧭 Founder decision: ${d.icon} ${esc(d.name)}</b><br>
      <b>Offered</b> (matched to tags ${e.tags.map(t => `<code>${esc(t)}</code>`).join(' ')}): ${e.offered.map(id => esc(DECISIONS[id].name)).join(' · ')}<br>
      <b>THE MARKET is told:</b> "${esc(d.market)}"</div>`; }
    return `<div class="entry"><b>💼 ${esc(e.boss)}</b> ${e.note ? `(${esc(e.note)})` : ''} <code>${e.source === 'claude' ? esc(e.model) : 'offline'}</code><br>
      <b>Tags:</b> ${e.tags.map(t => `<code>${esc(t)}</code>`).join(' ')}<br><b>Read:</b> ${esc(e.plan.analysis)}<br>
      <b>Phases:</b> ${e.plan.phases.map((p, i) => `${i + 1}: ${p.map(x => BOSS_PATTERNS[x].name).join(', ')}`).join(' | ')}</div>`;
  }).join('');
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h3>🧠 AI BRAIN · newest first</h3><button class="mini" id="closeBrain">✕</button></div>
    <p class="muted">Each wave: telemetry → playstyle tags → your decisions → RAG over the tactics manual → Claude plans → code validates.</p>${entries || '<p class="muted">Nothing yet. Play a wave!</p>'}`;
  el.classList.remove('hidden');
  if (G && ['wave', 'boss'].includes(G.state) && !S.paused) togglePause();
  $('closeBrain').onclick = () => el.classList.add('hidden');
}

function title() {
  G = null; S.paused = false; hidePad(); $('brain').classList.add('hidden');
  const tab = (id, label) => `<button class="tab" data-t="${id}">${label}</button>`;
  show(`<div class="card wide title-card">
    <div class="rotate">📱 Turn your phone sideways for the best experience.</div>
    <div class="title-grid">
      <div class="title-left">
        <h1 class="logo">RUNWAY</h1>
        <div class="sub">FIGHT TO FUNDING</div>
        <p>You're a founder with an idea and 3 months of runway. Fight your way from a hostel room to a signed Series A.</p>
        <p class="twist">🤖 <b>Your opponent is THE MARKET</b>: an AI that studies how you play and designs every wave to counter you.</p>
        <label class="namebox"><span>Your startup's name</span><input type="text" id="sname" maxlength="24" placeholder="e.g. ChaiGPT" value="${esc(S.name)}" autocomplete="off" spellcheck="false"></label>
        <button class="btn" id="start">Start your startup ▸</button>
        <label class="toggle"><span>🧠 <b>Show AI brain</b> <span class="muted">(see how the AI thinks)</span></span><input type="checkbox" id="brainT" ${S.brainOn ? 'checked' : ''}></label>
        <p class="muted small">Best valuation: <b style="color:var(--gold)">${money(S.best)}</b></p>
      </div>
      <div class="title-right">
        <div class="tabs">${tab('road', '🗺️ Road')}${tab('ctrl', '🎮 Controls')}${tab('foes', '🐛 Obstacles')}${tab('pow', '☕ Power-ups')}${tab('lb', '🏆 Leaders')}</div>
        <div class="tab-body" id="tabBody"></div>
      </div>
    </div>
  </div>`);
  const bodies = {
    road: `<div class="mini-road">${[1, 2, 3].map(l => `<div><span>${STAGE_ICON[l]}</span><b>${LEVELS[l].stage}</b><em>${LEVELS[l].place} · ${LEVELS[l].difficulty}</em><small>3 waves + ${BOSS_ICON[LEVELS[l].boss]} ${BOSSES[LEVELS[l].boss].name.replace('THE ', '')}</small></div>`).join('<i>➜</i>')}<i>➜</i><div><span>🦄</span><b>Term sheet</b><em>You win</em></div></div>
      <p class="muted small">3 months of runway (lives), 3 health each. Your score is your valuation 💸. After waves 1 and 3 you make a <b>founder decision</b> (hire, pivot, raise…) with real trade-offs.</p>`,
    ctrl: (isTouch ? `<ul><li><b>Joystick (left thumb):</b> slide left/right to run, push up to aim at flying emails, pull down to duck</li><li><b>JUMP:</b> hold for higher, tap again in mid-air to double jump. Stick down + JUMP drops through a shelf</li><li><b>FIRE:</b> hold to shoot · <b>DASH:</b> a quick burst you can't be hit during</li><li><b>⛶</b> full screen · <b>❚❚</b> pause</li></ul>`
      : `<ul><li><span class="kbd">← →</span> move · <span class="kbd">↑</span> aim up · <span class="kbd">↓</span> crouch (<span class="kbd">↓</span>+<span class="kbd">Space</span> drops through)</li><li><span class="kbd">Space</span> jump (hold = higher, press again mid-air = double jump) · hold <span class="kbd">X</span>/<span class="kbd">J</span> fire</li><li><span class="kbd">Shift</span>/<span class="kbd">C</span> dash: can't be hit mid-dash</li><li><span class="kbd">P</span> pause · <span class="kbd">1 2 3</span> pick decisions</li></ul>`)
      + `<p class="muted small">🔥 <b>Burnout:</b> firing non-stop overheats you for 1.5s. Fire in bursts, dash through shots, duck under hard questions.</p>`,
    foes: `<ul class="cols"><li>🐛 <b>Bugs</b> walk & shoot</li><li>⏰ <b>Deadlines</b> rush you</li><li>✉️ <b>Rejection emails</b> dive from above</li><li>🏪 <b>Competitors</b> fire coupons from shelves</li><li>📜 <b>Compliance</b> snipes (watch the red line)</li><li>🕳️ <b>Scope creep</b> hides on the floor</li><li>🦍 <b>Copycat giants</b>: their wallet blocks shots, aim up or jump</li></ul>`,
    pow: `<ul><li>☕ <b>Chai</b>: spread shot for 15s</li><li>🧑‍🏫 <b>Mentor</b>: blocks the next hit</li><li>💰 <b>Bridge round</b>: +1 month of runway</li></ul><p class="muted small">HQ drops these when you're struggling or between boss phases.</p>`,
  };
  const pick = id => {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.t === id));
    if (id === 'lb') { $('tabBody').innerHTML = '<p class="muted">Loading leaderboard<span class="dots"></span></p>'; leaderboard(null).then(d => { if ($('tabBody') && document.querySelector('.tab.on')?.dataset.t === 'lb') $('tabBody').innerHTML = boardHTML(d); }); return; }
    $('tabBody').innerHTML = bodies[id];
  };
  document.querySelectorAll('.tab').forEach(t => { t.onclick = () => pick(t.dataset.t); });
  pick('road');
  $('brainT').onchange = e => { S.brainOn = e.target.checked; store.set('rw_brain', S.brainOn); };
  const nameIn = $('sname');
  nameIn.oninput = () => { S.name = cleanName(nameIn.value); store.set('rw_name', S.name); };
  $('start').onclick = () => {
    if (!S.name) { nameIn.focus(); nameIn.classList.add('shake'); setTimeout(() => nameIn.classList.remove('shake'), 400); return; }
    newRun();
  };
}


if (Q.get('test') === '1') window.__rw = { decide: () => decide(() => startWave(G.wave + 1)), spawn: (type, side, i = 0) => spawn({ type, side, i }), get G() { return G; } };   // test hook only

/* ───────── Boot: wait for the pixel font, then paint sprites and scenes once ───────── */
title();
requestAnimationFrame(frame);
(async () => {
  try { await Promise.race([document.fonts.load('10px "Press Start 2P"'), new Promise(r => setTimeout(r, 2500))]); } catch { /* font optional */ }
  buildSprites(); buildScenes(); S.ready = true;
})();
