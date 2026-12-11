// RUNWAY: Fight to Funding. Game data and THE MARKET's knowledge base (the tactics manual used for RAG).

export const GAME = { name: 'RUNWAY', tagline: 'Fight to Funding', commander: 'THE MARKET' };

// Enemy ids are internal; `name` is what players see.
export const ENEMIES = {
  grunt:    { name: 'Bug',               hp: 2, speed: 38, cost: 1, score: 100, minLevel: 1, cat: 'ground' },
  runner:   { name: 'Deadline',          hp: 1, speed: 95, cost: 1, score: 80,  minLevel: 1, cat: 'ground' },
  turret:   { name: 'Competitor',        hp: 5, speed: 0,  cost: 3, score: 200, minLevel: 1, cat: 'ranged' },
  drone:    { name: 'Rejection email',   hp: 2, speed: 55, cost: 2, score: 150, minLevel: 1, cat: 'air' },
  mine:     { name: 'Scope creep',       hp: 1, speed: 0,  cost: 1, score: 50,  minLevel: 2, cat: 'mine' },
  sniper:   { name: 'Compliance notice', hp: 2, speed: 0,  cost: 3, score: 200, minLevel: 2, cat: 'ranged' },
  shielder: { name: 'Copycat giant',     hp: 4, speed: 30, cost: 3, score: 250, minLevel: 3, cat: 'ground' },
};

export const SIDES = ['left', 'right', 'both', 'air', 'platform', 'ahead', 'behind'];

// platforms: [x, y, width] in a 960 x 270 arena; ground is at y = 230.
export const LEVELS = {
  1: { stage: 'Pre-seed', place: 'Hostel Room', difficulty: 'Easy', budgets: [8, 11, 14], parTime: 35, boss: 'angel',
       goal: 'Raise your first angel cheque',
       sky: ['#2a1d2f', '#5b3a4a'], far: '#3b2838', near: '#24171f', ground: '#4a3527', groundTop: '#c98b4b', accent: '#ffd166',
       platforms: [[150, 170, 90], [330, 148, 80], [520, 178, 100], [700, 150, 90], [860, 172, 80]] },
  2: { stage: 'Seed', place: 'Demo Day', difficulty: 'Medium', budgets: [12, 15, 18], parTime: 40, boss: 'shark',
       goal: 'Win the room at Demo Day',
       sky: ['#120b2e', '#3a1757'], far: '#26144a', near: '#170c33', ground: '#1c1c2b', groundTop: '#ff3d8b', accent: '#36f1cd',
       platforms: [[120, 165, 80], [290, 140, 90], [470, 172, 80], [640, 145, 100], [830, 165, 90]] },
  3: { stage: 'Series A', place: 'The Boardroom', difficulty: 'Hard', budgets: [16, 20, 24], parTime: 45, boss: 'partner',
       goal: 'Get the term sheet signed',
       sky: ['#0f2238', '#3d6a94'], far: '#28466a', near: '#16293f', ground: '#2b3340', groundTop: '#8fb8de', accent: '#ff6b35',
       platforms: [[140, 160, 70], [300, 135, 80], [470, 168, 90], [640, 140, 80], [810, 160, 90]] },
};

export const BOSSES = {
  angel:   { name: 'THE SKEPTICAL ANGEL', title: 'Wants to know who your customer is', hp: 60, level: 1, patterns: ['cannon', 'charge', 'stomp'],
             lines: ['Who is your customer, exactly?', 'Why will this not die in 6 months?', 'My nephew is building the same thing.'] },
  shark:   { name: 'THE SHARK PANEL', title: 'Three sharks, zero patience', hp: 80, level: 2, patterns: ['barrage', 'drones', 'bombs', 'sweep'],
             lines: ["What's your CAC?", 'For that valuation? I am out.', 'Show me the revenue, not the vision.'] },
  partner: { name: 'THE PARTNER', title: 'Holds the Series A term sheet', hp: 110, level: 3, patterns: ['barrage', 'laser', 'drones', 'charge', 'bombs'],
             lines: ['Walk me through your unit economics.', 'We would need a 2x liquidation preference.', 'Convince me this is a unicorn.'] },
};

// Boss attacks: what the player sees, and which playstyle each punishes (used by the boss brain).
export const BOSS_PATTERNS = {
  cannon:  { name: 'Hard questions',      desc: 'Fires heavy question-marks straight along the ground', beats: ['grounded', 'camper'] },
  charge:  { name: 'Due-diligence rush',  desc: 'Charges across the room at high speed', beats: ['camper', 'grounded', 'slow'] },
  stomp:   { name: 'Market crash',        desc: 'A shockwave along the floor that must be jumped', beats: ['grounded', 'camper'] },
  barrage: { name: 'Rapid-fire Q&A',      desc: 'A fan of questions sprayed in an arc', beats: ['jumpy', 'rusher'] },
  drones:  { name: 'Send the associates', desc: 'Two flying rejection emails dive at the player', beats: ['grounded', 'weak-air', 'sharpshooter'] },
  bombs:   { name: 'Red flags',           desc: 'Arcing red flags that land where the player is heading', beats: ['rusher', 'jumpy', 'fast'] },
  sweep:   { name: 'Valuation haircut',   desc: 'A cut sweeping across the sky, punishing anyone in the air', beats: ['jumpy'] },
  laser:   { name: 'Term-sheet beam',     desc: 'A low beam across the floor; jump or get burned', beats: ['grounded', 'camper', 'sharpshooter'] },
};

// ─── Tactics manual: THE MARKET's RAG knowledge base ───
// counters = playstyle tags the tactic is good against. groups = the template wave it implies.
const g = (type, count, side, interval = 900, at = 0) => ({ type, count, side, interval, at });
export const TACTICS = [
  { id: 'T01', name: 'Market test', counters: ['opening'], level: 1, text: 'A light mix of bugs and deadlines to measure the founder.', groups: [g('grunt', 4, 'right', 1300), g('runner', 2, 'left', 1500, 3000)] },
  { id: 'T02', name: 'Inbox flood', counters: ['grounded', 'camper'], level: 1, text: 'Founders who never leave the ground cannot hit what is above. Dive rejection emails from overhead.', groups: [g('drone', 3, 'air', 1500), g('grunt', 2, 'right', 1500, 2000)] },
  { id: 'T03', name: 'Two-front war', counters: ['left-hugger', 'right-hugger', 'camper'], level: 1, text: 'Bugs from both sides at once: no safe corner.', groups: [g('grunt', 3, 'left', 1000), g('grunt', 3, 'right', 1000)] },
  { id: 'T04', name: 'Deadline crunch', counters: ['sharpshooter', 'slow', 'dasher'], level: 1, text: 'Precise but slow founders crack under time pressure. Flood the lane with deadlines.', groups: [g('runner', 5, 'right', 600), g('runner', 2, 'left', 700, 2500)] },
  { id: 'T05', name: 'Incumbents dig in', counters: ['rusher', 'fast'], level: 1, text: 'Founders who charge ahead run into entrenched competitors on the high ground.', groups: [g('turret', 2, 'platform', 400), g('grunt', 2, 'right', 1400, 1500)] },
  { id: 'T06', name: 'Price war', counters: ['jumpy'], level: 1, text: 'Jumping founders are predictable mid-air. Competitors fire coupons at them.', groups: [g('turret', 2, 'platform', 500), g('drone', 1, 'air', 1000, 2000)] },
  { id: 'T07', name: 'Tech debt', counters: ['spray'], level: 1, text: 'A founder who sprays wildly wastes runway. Send a steady trickle of bugs.', groups: [g('grunt', 6, 'both', 1100)] },
  { id: 'T08', name: 'Blindside', counters: ['rusher', 'right-hugger'], level: 1, text: 'Founders who only look forward forget their back. Deadlines appear behind them.', groups: [g('runner', 3, 'behind', 900), g('grunt', 2, 'behind', 1200, 1500)] },
  { id: 'T09', name: 'Rejection spiral', counters: ['weak-air'], level: 1, text: 'Rejection emails keep landing. Double down on them.', groups: [g('drone', 4, 'air', 1200)] },
  { id: 'T10', name: 'Bug swarm', counters: ['weak-ground'], level: 1, text: 'Bugs keep reaching the founder. Send a dense column.', groups: [g('grunt', 4, 'right', 800), g('runner', 3, 'left', 800, 1500)] },
  { id: 'T11', name: 'Quiet month', counters: ['struggling'], level: 1, text: 'The founder is struggling. Send a small, readable wave so they can recover and learn. A good market keeps the game fun.', groups: [g('grunt', 3, 'right', 1800)] },
  { id: 'T12', name: 'Customer feedback', counters: ['struggling', 'grounded'], level: 1, text: 'Slow bugs on the ground so the founder practises jumping and shooting.', groups: [g('grunt', 3, 'left', 2000), g('runner', 1, 'right', 2000, 3000)] },
  { id: 'T13', name: 'Hype cycle', counters: ['dominant', 'fast'], level: 1, text: 'The founder is dominating. Escalate with everything available.', groups: [g('grunt', 3, 'both', 800), g('drone', 2, 'air', 1200, 1000), g('turret', 1, 'platform', 500, 2000)] },
  { id: 'T14', name: 'Competitive squeeze', counters: ['sharpshooter', 'dominant'], level: 1, text: 'Competitor fire from one side while deadlines close from the other.', groups: [g('turret', 1, 'platform', 500), g('runner', 4, 'left', 700, 1000)] },
  { id: 'T15', name: 'Scope creep', counters: ['rusher', 'fast', 'grounded', 'dasher'], level: 2, text: 'Plant scope creep on the path ahead of a founder who rushes.', groups: [g('mine', 4, 'ahead', 300), g('grunt', 3, 'right', 1200, 1500)] },
  { id: 'T16', name: 'Regulatory audit', counters: ['camper', 'slow', 'left-hugger', 'right-hugger'], level: 2, text: 'A founder who stands still is an easy target for compliance notices.', groups: [g('sniper', 2, 'platform', 600), g('grunt', 2, 'both', 1500, 2000)] },
  { id: 'T17', name: 'No safe pivot', counters: ['jumpy'], level: 2, text: 'Scope creep punishes landings, emails punish jumps: no safe height.', groups: [g('mine', 3, 'ahead', 400), g('drone', 2, 'air', 1300, 1000)] },
  { id: 'T18', name: 'Shiny distraction', counters: ['rusher', 'sharpshooter'], level: 2, text: 'Deadlines pull the founder forward into compliance sightlines.', groups: [g('runner', 3, 'right', 700), g('sniper', 1, 'platform', 500, 1500)] },
  { id: 'T19', name: 'Paperwork pile-up', counters: ['weak-ranged'], level: 2, text: 'Long-range hits are landing. Add more notices and competitors.', groups: [g('sniper', 1, 'platform', 600), g('turret', 1, 'platform', 600, 800), g('grunt', 2, 'right', 1500, 1500)] },
  { id: 'T20', name: 'Feature creep', counters: ['weak-mine'], level: 2, text: 'The founder keeps tripping on scope creep. Hide more in the chaos.', groups: [g('mine', 5, 'ahead', 300), g('runner', 2, 'both', 900, 1500)] },
  { id: 'T21', name: 'Slow quarter', counters: ['spray', 'struggling'], level: 2, text: 'A slow, spaced-out wave. Rewards careful aim, forgives mistakes.', groups: [g('grunt', 4, 'right', 2000)] },
  { id: 'T22', name: 'Funding winter', counters: ['grounded', 'dominant'], level: 2, text: 'Wave after wave of rejection emails.', groups: [g('drone', 5, 'air', 900)] },
  { id: 'T23', name: 'Copycat launch', counters: ['sharpshooter', 'camper'], level: 3, text: 'Copycat giants block frontal fire with their wallets. Jump over or hit from above.', groups: [g('shielder', 3, 'right', 1500), g('drone', 1, 'air', 1000, 2000)] },
  { id: 'T24', name: 'Big tech enters', counters: ['rusher', 'right-hugger', 'dominant'], level: 3, text: 'Copycats hold the front while deadlines hit from behind.', groups: [g('shielder', 2, 'right', 1200), g('runner', 4, 'behind', 700, 1200)] },
  { id: 'T25', name: 'Perfect storm', counters: ['fast', 'dominant', 'jumpy', 'dasher'], level: 3, text: 'Scope creep on the ground, notices on the ledges, emails in the air.', groups: [g('mine', 3, 'ahead', 300), g('sniper', 1, 'platform', 600, 800), g('drone', 2, 'air', 1200, 1500)] },
  { id: 'T26', name: 'Market squeeze', counters: ['camper', 'left-hugger', 'right-hugger', 'grounded'], level: 3, text: 'Copycats from both sides close in; emails finish it.', groups: [g('shielder', 1, 'left', 800), g('shielder', 1, 'right', 800), g('drone', 2, 'air', 1200, 1500)] },
  { id: 'T27', name: 'Runway extension', counters: ['struggling'], level: 2, text: 'The founder is hurting. A measured wave with clear gaps.', groups: [g('grunt', 2, 'left', 2200), g('drone', 1, 'air', 2000, 2500)] },
  { id: 'T28', name: 'Launch-week chaos', counters: ['slow', 'spray', 'camper'], level: 1, text: 'Overwhelm with deadlines before the founder sets up.', groups: [g('runner', 6, 'both', 500)] },
];

export const DEFAULT_TAUNTS = [
  'The market has noticed you, founder. This quarter was built just for you.',
  'Interesting strategy. Adjusting market conditions.',
  'Your burn rate is showing. Sending reinforcements.',
  'Every move you make is a data point. Thanks for the data.',
  'Cute traction. Now survive this.',
];

// ─── Founder decisions: offered between waves. Every choice has an upside and a cost. ───
// `fx` is applied by the game; `market` is what THE MARKET (Claude) is told about the choice.
export const DECISIONS = {
  cto:       { icon: '🧑‍💻', name: 'Hire a CTO', pro: 'Every shot hits harder (+1 damage).', con: 'Burnout builds 25% faster.', fx: { dmg: 1, heat: 1.25 }, once: true, market: 'hired a CTO: shots hit harder' },
  growth:    { icon: '📈', name: 'Hire a growth hacker', pro: 'Fire 30% faster.', con: '−1 max health (stress).', fx: { rate: 0.7, maxHp: -1 }, once: true, market: 'hired a growth hacker: fires faster but is fragile' },
  pivot:     { icon: '🤖', name: 'Pivot to AI', pro: 'Weapon becomes Laser Focus: shots pierce through enemies. Valuation ×1.25 this stage.', con: 'Slower fire rate.', fx: { weapon: 'laser', stageMult: 1.25 }, once: true, market: 'pivoted to AI: piercing laser shots, slow fire' },
  bridge:    { icon: '💰', name: 'Raise a bridge round', pro: '+1 month of runway (extra life).', con: 'THE MARKET smells desperation: the next wave is 30% bigger.', fx: { life: 1, boost: 1.3 }, market: 'raised a desperate bridge round: you may send a bigger wave' },
  retreat:   { icon: '🧘', name: 'Founder retreat', pro: 'Full health, burnout reset.', con: '−₹5 L valuation (the offsite was not cheap).', fx: { heal: true, score: -50 }, market: 'went on a founder retreat to recover' },
  ship:      { icon: '🚀', name: 'Ship fast, break things', pro: 'Move 15% faster, dash recharges 40% faster.', con: 'Bugs move 35% faster.', fx: { speed: 1.15, dash: 0.6, bugSpeed: 1.35 }, once: true, market: 'chose to ship fast: very mobile, but bugs are faster' },
  mentor:    { icon: '🧑‍🏫', name: 'Get a mentor', pro: 'Start every wave with a mentor shield.', con: 'Mentor takes equity: valuation gains −10%.', fx: { waveShield: true, mult: 0.9 }, once: true, market: 'got a mentor: starts every wave shielded' },
  boats:     { icon: '🔥', name: 'Burn the boats', pro: 'Double valuation from the next wave.', con: 'Next wave, every hit costs 2 health.', fx: { nextMult: 2, nextPain: 2 }, market: 'burned the boats: double rewards, double pain next wave' },
  cofounder: { icon: '🤝', name: 'Find a co-founder', pro: 'Burnout cools twice as fast.', con: 'Split the equity: −₹3 L now.', fx: { cool: 2, score: -30 }, once: true, market: 'found a co-founder: can keep firing longer' },
  coldmail:  { icon: '📧', name: 'Cold-email 100 VCs', pro: 'Rejection emails are worth 3× valuation.', con: 'THE MARKET will send far more of them.', fx: { emailMult: 3 }, once: true, market: 'cold-emailed 100 VCs: rejection emails pay 3x, send more of them' },
  ramen:     { icon: '🍜', name: 'Go ramen-profitable', pro: '+1 max health.', con: 'Fire rate −10% (living on noodles).', fx: { maxHp: 1, rate: 1.1 }, once: true, market: 'went ramen-profitable: tougher, slower firing' },
};
// Which decisions suit which playstyle (used to pick the 3 offered, like the tactics retrieval).
export const DECISION_FIT = {
  struggling: ['retreat', 'bridge', 'mentor', 'ramen'], dominant: ['boats', 'pivot', 'coldmail', 'growth'],
  spray: ['cofounder', 'cto'], sharpshooter: ['cto', 'pivot'], grounded: ['ship', 'coldmail'], jumpy: ['ship', 'growth'],
  camper: ['ship', 'pivot'], rusher: ['ramen', 'mentor'], 'weak-air': ['growth', 'coldmail'], 'weak-ground': ['cto', 'ramen'],
};
