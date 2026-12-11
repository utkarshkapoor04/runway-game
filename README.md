# RUNWAY: Fight to Funding

A side-scrolling run-and-gun game for the Mesa AI Hackathon (Term 3). You play a startup founder fighting from a hostel-room idea to a signed Series A term sheet. Along the way you blast bugs, deadlines, rejection emails, competitors, compliance notices, scope creep and copycat giants, and win over three investor bosses.

Your opponent is **THE MARKET**, an AI powered by Claude. It studies how you play and designs every new wave to counter you.

## What's in the game

- **3 funding stages** (Pre-seed Hostel Room → Seed Demo Day → Series A Boardroom), each with 3 waves and an investor boss. A journey map shows your progress.
- **Original pixel art:** outlined, animated sprites for the founder, 7 obstacle types and 3 bosses. Each stage has its own layered, animated background (fairy lights and a ceiling fan, sweeping spotlights and an LED screen, a sunset skyline).
- **Movement:**
  - Run, short hop or high jump.
  - Crouch to duck under shots. Down + jump drops through a shelf.
  - **Dash** (a short burst you can't be hit during).
  - **Burnout:** firing non-stop overheats you, so fight in bursts.
- **Founder decisions** after waves 1 and 3: pick one of three choices with real trade-offs. Options include hiring a CTO, pivoting to AI (piercing laser), raising a bridge round, burning the boats and more. The 3 options are matched to your playstyle, and THE MARKET is told what you chose.
- **Startup name and shared leaderboard.**

## Deploy to Vercel (about 10 minutes)

1. Create a new **GitHub** repo and upload every file in this folder. Keep the `api/` and `tests/` folders.
2. On [vercel.com](https://vercel.com), go to **Add New → Project** and import the repo. Set Framework preset to **Other**. You don't need a build command.
3. Under **Environment Variables**, add:
   - `ANTHROPIC_API_KEY`: your Mesa Claude API key
   - (optional) `ANTHROPIC_MODEL`: defaults to `claude-haiku-5-5` (fast). Use `claude-sonnet-5-5` for a smarter Market.
4. Click **Deploy** and open the link on your phone, turned sideways.

### Turn on the shared leaderboard (free, about 2 minutes)

1. In your Vercel project, open **Storage → Create Database** and choose **Upstash for Redis** (the free plan is enough).
2. Connect it to this project. Vercel adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables automatically.
3. Go to **Deployments → ⋯ → Redeploy**.

The leaderboard now syncs for everyone who plays, ranked by valuation, with each player's startup name. Without a database, each device keeps its own local leaderboard.

If the key is missing or Claude fails, the game keeps running with an **offline market**. You'll see a red OFFLINE AI label. This market builds waves with rules from the same tactics manual, so a live demo never breaks.

**Demo shortcuts** (handy for the viva):
- `?level=2` or `?level=3` starts at that funding stage.
- `?god=1` makes you invincible, so you can show the bosses without dying.

## Run it on your laptop

```bash
ANTHROPIC_API_KEY=sk-ant-... node dev-server.mjs   # real Claude → http://localhost:3000
MOCK_CLAUDE=1 LB_MEMORY=1 node dev-server.mjs     # fake Claude + in-memory leaderboard, no keys needed
npm test                                            # tests (add the key to also test real Claude)
```

You need Node 18 or newer. There's nothing to install.

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | Page, menus, touch buttons |
| `game.js` | Game engine: movement (dash/crouch/burnout), obstacles, bosses, waves, founder decisions, lives, scoring, timer, power-ups, AI brain panel |
| `sprites.js` | Pixel-art sprites (text maps → auto-outlined, mirrored, hit-flash canvases) |
| `scenes.js` | The three animated, parallax stage backgrounds |
| `content.js` | Knowledge base: obstacles, 3 stages, 3 investor bosses, boss attacks, the **28-tactic manual** |
| `commander.js` | THE MARKET's brain: telemetry → tags, director, RAG retrieval, Claude prompts, validation, offline market |
| `api/market.js` | Vercel function, the only code that calls Claude (the key stays on the server) |
| `api/leaderboard.js` | Vercel function for the shared leaderboard (Upstash Redis): best score per player, name cleaning, anti-cheat cap |
| `dev-server.mjs` | Local server that runs the API like Vercel does |
| `tests/run-tests.mjs` | 41 automated tests, plus live Claude tests |

## How the AI works (for the AI logic doc and the viva)

**Why AI isn't controlling every frame:** the action has to react in milliseconds and a Claude call takes about a second. So plain code handles movement, shooting and collisions, and Claude does the **strategy** between fights, where a short pause is natural.

**After every wave (agent loop):**
1. **Telemetry:** the game records accuracy, time in the air, jumps, distance moved, average position, damage taken, which obstacles hit you, kills and wave time.
2. **Playstyle tags:** `deriveTags()` turns those numbers into labels like `grounded`, `jumpy`, `camper`, `rusher`, `sharpshooter`, `spray`, `struggling`, `dominant`, `weak-air` and `weak-ranged`.
3. **Director (adaptive difficulty, in code):** sets the wave's budget and the maximum intensity. It eases off if you lost a life and escalates if you took no damage.
4. **RAG:**
   - **Tactics manual:** `retrieveTactics()` scores all 28 tactics against your tags, filters by stage, demotes recently used ones and returns the top 5.
   - **Battle log:** `retrieveLog()` pulls past waves with similar tags and how they went.
5. **Claude (THE MARKET):** gets the player's startup name (so its taunts are personal), the **founder decisions** made so far (for example, "pivoted to AI: piercing laser shots") so it can counter them, the telemetry, tags, director note, retrieved tactics and past waves. It returns JSON with an analysis, the tactics chosen, an intensity, groups (obstacle type, count, side, timing) and a taunt.
6. **Validation:** `validatePlan()` drops unknown or locked obstacle types, forces sensible spawn sides and trims anything over budget. If the reply is broken, the offline market takes over.

**Investor bosses:** Claude (the "investor brain") picks attack patterns for 3 phases to counter your tags. When a boss reaches a new phase, the game asks Claude to re-plan **in the background**, so the fight doesn't pause.

**Show AI brain:** turn it on on the title screen. The 🧠 button and the end-of-stage screens show every step: telemetry, tags, director, retrieved tactics, Claude's plan, the model, the latency and any safety fixes.

## Usage logs (Milestone 4)

Each AI call writes one JSON line: time, anonymous session, stage, wave, tags, intensity and latency. You can see them in **Vercel → project → Logs**. Count the unique `session` values to show how many people played.
