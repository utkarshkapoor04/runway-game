// RUNWAY: pixel-art sprites. Every sprite is drawn once at load into an offscreen canvas,
// auto-outlined, and cached with a mirrored copy and a white "hit flash" copy.

const PAL = {
  k: '#1a1420', h: '#2b1d14', H: '#5a3a26', s: '#d39a5f', S: '#a8703f', e: '#14101a',
  t: '#2ec4b6', T: '#1d8a80', l: '#8ff0e6', b: '#f28c28', B: '#b8641a', j: '#33568f', J: '#22385e',
  w: '#f1ede4', W: '#c9c2b4', g: '#5b5f6b', G: '#9aa0ad', y: '#ffe07a', Y: '#d4a017', o: '#8d6e00',
  r: '#ff3b5c', R: '#b3122f', q: '#6fd16f', Q: '#3e8f45', z: '#1f5c27', p: '#fff3d6', P: '#d9c08f', L: '#9c8b6e',
  m: '#9b4dff', M: '#5c1fa8', n: '#4d5d6b', N: '#2f3b45', c: '#e63946', C: '#ffffff', a: '#4a3020', A: '#7a5236',
};

function fromStrings(rows, pal = PAL) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return cv;
}

// Adds a 1px dark outline around every opaque pixel (classic 16-bit look).
function outline(src, color = '#120d18') {
  const w = src.width + 2, h = src.height + 2;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.drawImage(src, 1, 1);
  const d = x.getImageData(0, 0, w, h), a = i => d.data[i * 4 + 3];
  const out = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i; if (a(k) > 0) continue;
    if ((i > 0 && a(k - 1)) || (i < w - 1 && a(k + 1)) || (j > 0 && a(k - w)) || (j < h - 1 && a(k + w))) {
      out.data[k * 4] = parseInt(color.slice(1, 3), 16); out.data[k * 4 + 1] = parseInt(color.slice(3, 5), 16); out.data[k * 4 + 2] = parseInt(color.slice(5, 7), 16); out.data[k * 4 + 3] = 255;
    }
  }
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  const ox = o.getContext('2d'); ox.putImageData(out, 0, 0); ox.drawImage(cv, 0, 0);
  return o;
}
function mirror(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }
function whiten(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c; }
function bake(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x); return c; }

/* ───────── Founder (16 x 24, faces right) ───────── */
const HEAD = [
  '.....hhhhh......',
  '....hhhHHhhh....',
  '...hhhhhHHhhh...',
  '...hhhhhhhhhhh..',
  '...hhhsssssshh..',
  '...hhsssssesss..',
  '...hhssssssss...',
  '....hSsssssS....',
  '.....SSsssS.....',
];
const TORSO = [
  '....ttttttttt...',
  '...bttttttllt...',
  '..bbtttttttltgg.',
  '..bbtttttttGGGGy',
  '..BbttTttttgggg.',
  '..BBttTtttttt...',
  '...BtttTTttt....',
];
const LEGS = {
  idle: ['....jjjjjjj.....', '....jjjJjjj.....', '....jjj.jjj.....', '....jjj.jjj.....', '....jJj.jJj.....', '....jjj.jjj.....', '...www..www.....', '...WWW..WWW.....'],
  runA: ['....jjjjjjj.....', '...jjjJ.jjjj....', '..jjj....jjjj...', '.jjJ......jjj...', '.jj........jJj..', 'www........jjj..', 'WWW........www..', '...........WWW..'],
  runB: ['....jjjjjjj.....', '....jjjJjjj.....', '.....jjjjj......', '.....jjJjj......', '......jjj.......', '......jjj.......', '.....wwww.......', '.....WWWW.......'],
  runC: ['....jjjjjjj.....', '....jjjj.jjjj...', '...jjjJ...jjj...', '...jjj.....jJj..', '..jJj......jjj..', '..jjj......www..', '..www......WWW..', '..WWW...........'],
  jump: ['....jjjjjjj.....', '...jjjJjjjjj....', '..jjj..jjjjj....', '..jJ....jjJj....', '.www.....jjj....', '.WWW.....www....', '.........WWW....', '................'],
};
const CROUCH_LEGS = ['...jjjjjjjjj....', '..jjjJjjjjjjj...', '..wwwWWWWwwww...', '..WWW.....WWW...'];

function founderFrame(legs, bob = 0) {
  const rows = [...Array(bob).fill(''), ...HEAD, ...TORSO, ...legs];
  while (rows.length < 24) rows.unshift('');
  return rows.slice(-24);
}
function founderCrouch() { return ['', '', '', '', '', '', ...HEAD, ...TORSO.slice(0, 5), ...CROUCH_LEGS].slice(-24); }

/* ───────── Enemies ───────── */
const ENEMY = {
  grunt: [[ // Bug: armoured beetle-bot
    '..k.k............',
    '...k.k....qqqq...',
    '....kqqqqqqzzqq..',
    '...qqqzqqqqqqqrr.',
    '..qqzqqqqzqqqqrr.',
    '..qqqqqzqqqqqqqq.',
    '.qQqqqqqqqqzqqqQ.',
    '.qQQqqqzqqqqqqQQ.',
    '..QQQQQQQQQQQQQ..',
    '..z.z..z.z..z.z..',
    '.z..z.z...z..z...',
  ], [
    '..k.k............',
    '...k.k....qqqq...',
    '....kqqqqqqzzqq..',
    '...qqqzqqqqqqqrr.',
    '..qqzqqqqzqqqqrr.',
    '..qqqqqzqqqqqqqq.',
    '.qQqqqqqqqqzqqqQ.',
    '.qQQqqqzqqqqqqQQ.',
    '..QQQQQQQQQQQQQ..',
    '...z.z..z.z..z.z.',
    '...z..z.z..z..z..',
  ]],
  runner: [[ // Deadline: sprinting alarm clock
    '.rr........rr.',
    'rRRr......rRRr',
    '.rrkkkkkkkkrr.',
    '..kwwwwwwwwk..',
    '.kwwwwwkwwwwk.',
    'kwwwwwwkwwwwwk',
    'kwwwwwwkwwwwwk',
    'kwwwwwwkkkkwwk',
    'kwwwwwwwwwwwwk',
    '.kwwwWwwwwwwk.',
    '..kWWWWWWWWk..',
    '...kkkkkkkk...',
    '...gg....gg...',
    '..gg......gg..',
    '.ww........ww.',
  ], [
    '.rr........rr.',
    'rRRr......rRRr',
    '.rrkkkkkkkkrr.',
    '..kwwwwwwwwk..',
    '.kwwwwwkwwwwk.',
    'kwwwwwwkwwwwwk',
    'kwwwwwwkwwwwwk',
    'kwwwwwwkkkkwwk',
    'kwwwwwwwwwwwwk',
    '.kwwwWwwwwwwk.',
    '..kWWWWWWWWk..',
    '...kkkkkkkk...',
    '.....g..g.....',
    '.....g..g.....',
    '....ww..ww....',
  ]],
  drone: [[ // Rejection email with stamp and flapping wings
    'GG..............GG',
    'GGG.kkkkkkkkkk.GGG',
    '.GGkwwwwwwwwwwkGG.',
    '...kWwwwwwwwwWwk..',
    '...kwWwwwwwwWwwk..',
    '...kwwWWwwWWwwwk..',
    '...kwwwwWWwwwrrk..',
    '...kwwwwwwwwrRRk..',
    '...kwwwwwwwwrRRk..',
    '...kkkkkkkkkkkkk..',
  ], [
    '..................',
    '....kkkkkkkkkk....',
    '...kwwwwwwwwwwk...',
    'GGGkWwwwwwwwwWwkGG',
    'GGGkwWwwwwwwWwwkGG',
    '.GGkwwWWwwWWwwwkG.',
    '...kwwwwWWwwwrrk..',
    '...kwwwwwwwwrRRk..',
    '...kwwwwwwwwrRRk..',
    '...kkkkkkkkkkkkk..',
  ]],
  turret: [[ // Competitor: market stall with a coupon cannon
    'cCcCcCcCcCcCcCcCc...',
    'cCcCcCcCcCcCcCcCc...',
    '.RRRRRRRRRRRRRRR....',
    '.aAAAAAAAAAAAAAa....',
    '.aAyyyyyyyyyyyAa....',
    '.aAyRyyRRyyRyyAagggG',
    '.aAyyyyyyyyyyyAaGGGG',
    '.aAAAAAAAAAAAAAagggG',
    '.aaaaaaaaaaaaaaa....',
    '.aA...........Aa....',
    '.aA...........Aa....',
    '.aa...........aa....',
  ]],
  sniper: [[ // Compliance notice: angry parchment with a red seal
    'PPPPPPPPPPPPPP',
    '.pppppppppppp.',
    '.pkkpppppkkpp.',
    '.ppeppppppepp.',
    '.pppppppppppp.',
    '.pLLLLLLLLLpp.',
    '.pppppppppppp.',
    '.pLLLLLLLpppp.',
    '.pppppppppppp.',
    '.pLLLLLLLLLpp.',
    '.pppppprrrppp.',
    '.pppppRRCRrpp.',
    '.pppppRRRRrpp.',
    '.ppppprrrrppp.',
    'PPPPPPPPPPPPPP',
  ]],
  mine: [[ // Scope creep: glowing purple blob with spikes
    '..m...m...m...',
    '.mMm.mMm.mMm..',
    '.mmmmmmmmmmmm.',
    'mmrmmmmmmmrmmm',
    'mMmmmmmmmmmmMm',
    '.MMMMMMMMMMMM.',
  ], [
    '..m...m...m...',
    '.mMm.mMm.mMm..',
    '.mmmmmmmmmmmm.',
    'mmCmmmmmmmCmmm',
    'mMmmmmmmmmmmMm',
    '.MMMMMMMMMMMM.',
  ]],
  shielder: [[ // Copycat giant: suit, slick hair, gold wallet shield
    '.....hhhhh..........',
    '....hhhHHhh.........',
    '....hsssssh.........',
    '....sesssess........',
    '....sssSssss........',
    '.....ssssss.........',
    '...nnnwwRwwnnn......',
    '..nnnnwwRwwnnnn.YYYY',
    '.nnnnnwwRwwnnnnYyyyY',
    '.nnNnnnwRwnnnNnYoyoY',
    '.nnNnnnnnnnnnNnYyyyY',
    '.ssNnnnnnnnnnNnYyyyY',
    '.ss.nnnnnnnnnn.YYYY.',
    '....nnnnnnnnnn......',
    '....nnnn..nnnn......',
    '....nnnn..nnnn......',
    '....NNNN..NNNN......',
    '...kkkkk..kkkkk.....',
  ]],
};

/* ───────── Bosses (painted with shapes, then outlined) ───────── */
function shade(x, X, Y, w, h, base, lite, dark) { x.fillStyle = base; x.fillRect(X, Y, w, h); x.fillStyle = lite; x.fillRect(X, Y, w, 1); x.fillRect(X, Y, 1, h); x.fillStyle = dark; x.fillRect(X, Y + h - 1, w, 1); x.fillRect(X + w - 1, Y, 1, h); }

const BOSS_ART = {
  angel: () => bake(44, 52, x => {
    // wings
    for (let i = 0; i < 4; i++) { shade(x, 0 + i, 18 + i * 5, 10 - i, 6, '#f4f1ea', '#ffffff', '#c9c2b4'); shade(x, 34, 18 + i * 5, 10 - i, 6, '#f4f1ea', '#ffffff', '#c9c2b4'); }
    // body: charcoal suit, lapels, shirt, tie
    shade(x, 9, 20, 26, 22, '#3a4450', '#55606e', '#262d36');
    x.fillStyle = '#f1ede4'; x.fillRect(19, 20, 6, 14); x.fillStyle = '#b3122f'; x.fillRect(21, 21, 2, 11); x.fillStyle = '#ff3b5c'; x.fillRect(21, 21, 1, 3);
    x.fillStyle = '#2b333d'; x.beginPath(); x.moveTo(15, 20); x.lineTo(19, 20); x.lineTo(19, 30); x.fill(); x.beginPath(); x.moveTo(29, 20); x.lineTo(25, 20); x.lineTo(25, 30); x.fill();
    // cheque in hand
    shade(x, 31, 30, 11, 6, '#fff3d6', '#ffffff', '#d9c08f'); x.fillStyle = '#2e7d32'; x.fillRect(33, 32, 6, 1);
    shade(x, 30, 32, 4, 4, '#d39a5f', '#e8b27a', '#a8703f');
    // legs + shoes
    shade(x, 13, 42, 7, 8, '#262d36', '#3a4450', '#161b21'); shade(x, 24, 42, 7, 8, '#262d36', '#3a4450', '#161b21');
    x.fillStyle = '#111'; x.fillRect(12, 49, 9, 3); x.fillRect(23, 49, 9, 3);
    // head: silver hair, glasses, frown
    shade(x, 14, 6, 16, 14, '#d39a5f', '#e8b27a', '#a8703f');
    x.fillStyle = '#c9ccd3'; x.fillRect(13, 4, 18, 4); x.fillRect(13, 4, 3, 9); x.fillRect(28, 4, 3, 9);
    x.fillStyle = '#14101a'; x.fillRect(16, 11, 5, 3); x.fillRect(23, 11, 5, 3); x.fillRect(21, 12, 2, 1);
    x.fillStyle = '#8ff0e6'; x.fillRect(17, 12, 1, 1); x.fillRect(24, 12, 1, 1);
    x.fillStyle = '#6b3d1f'; x.fillRect(18, 17, 8, 1); x.fillRect(17, 18, 1, 1); x.fillRect(26, 18, 1, 1);
  }),
  shark: () => bake(76, 42, x => {
    // three shark heads behind the desk
    for (let k = 0; k < 3; k++) {
      const X = 6 + k * 23;
      x.fillStyle = '#6f8796'; x.beginPath(); x.moveTo(X + 8, 0); x.lineTo(X + 14, 10); x.lineTo(X + 4, 10); x.fill();
      shade(x, X, 8, 18, 12, '#7f98a8', '#a7bfcc', '#56707f');
      x.fillStyle = '#e8eef1'; x.fillRect(X + 2, 15, 14, 5);
      x.fillStyle = '#ffffff'; for (let t = 0; t < 7; t++) x.fillRect(X + 2 + t * 2, 15, 1, 2);
      x.fillStyle = k === 1 ? '#14101a' : '#14101a'; if (k === 1) { x.fillRect(X + 2, 10, 14, 3); x.fillStyle = '#36f1cd'; x.fillRect(X + 4, 11, 3, 1); x.fillRect(X + 11, 11, 3, 1); } else { x.fillRect(X + 4, 11, 2, 2); x.fillRect(X + 12, 11, 2, 2); }
    }
    // judges' desk
    shade(x, 0, 20, 76, 14, '#6b3f26', '#8d5a3b', '#4a2a18');
    x.fillStyle = '#2a1608'; x.fillRect(2, 27, 72, 1);
    shade(x, 26, 23, 24, 7, '#d4a017', '#ffe07a', '#8d6e00'); x.fillStyle = '#3a2500'; x.font = '5px monospace';
    for (let i = 0; i < 5; i++) x.fillRect(29 + i * 4, 25, 2, 3);
    // thrusters
    shade(x, 8, 34, 10, 6, '#5b5f6b', '#9aa0ad', '#33363d'); shade(x, 58, 34, 10, 6, '#5b5f6b', '#9aa0ad', '#33363d');
    x.fillStyle = '#36f1cd'; x.fillRect(4, 22, 2, 2); x.fillRect(70, 22, 2, 2);
  }),
  partner: () => bake(52, 64, x => {
    // navy pinstripe suit
    shade(x, 8, 20, 34, 28, '#1b2a5c', '#2f448a', '#101a3a');
    x.fillStyle = '#2a3a78'; for (let i = 10; i < 41; i += 4) x.fillRect(i, 21, 1, 26);
    x.fillStyle = '#f1ede4'; x.fillRect(22, 20, 6, 18); x.fillStyle = '#ff6b35'; x.fillRect(24, 21, 2, 15); x.fillStyle = '#ffa37a'; x.fillRect(24, 21, 1, 4);
    x.fillStyle = '#121d44'; x.beginPath(); x.moveTo(15, 20); x.lineTo(22, 20); x.lineTo(22, 34); x.fill(); x.beginPath(); x.moveTo(35, 20); x.lineTo(28, 20); x.lineTo(28, 34); x.fill();
    x.fillStyle = '#d4a017'; x.fillRect(12, 26, 4, 2);                       // pocket square
    // glowing term sheet
    shade(x, 40, 24, 12, 16, '#fffbe6', '#ffffff', '#e0d6b0'); x.fillStyle = '#9c8b6e'; for (let i = 0; i < 5; i++) x.fillRect(42, 27 + i * 2, 8, 1);
    x.fillStyle = '#b3122f'; x.fillRect(46, 36, 4, 2);
    shade(x, 38, 30, 4, 5, '#c68642', '#e0a464', '#9a6430');
    // briefcase
    shade(x, 0, 38, 10, 8, '#4a3020', '#7a5236', '#2a1a10'); x.fillStyle = '#d4a017'; x.fillRect(4, 39, 2, 2);
    // legs
    shade(x, 13, 48, 10, 14, '#101a3a', '#1b2a5c', '#080d1f'); shade(x, 28, 48, 10, 14, '#101a3a', '#1b2a5c', '#080d1f');
    x.fillStyle = '#0a0a0a'; x.fillRect(11, 60, 13, 4); x.fillRect(27, 60, 13, 4);
    // head: slick silver hair, sharp jaw
    shade(x, 15, 3, 20, 17, '#c68642', '#e0a464', '#9a6430');
    x.fillStyle = '#b7bcc7'; x.fillRect(14, 1, 22, 5); x.fillRect(14, 1, 3, 10); x.fillStyle = '#e4e7ec'; x.fillRect(18, 1, 12, 1);
    x.fillStyle = '#14101a'; x.fillRect(19, 10, 4, 2); x.fillRect(28, 10, 4, 2);
    x.fillStyle = '#7a4a26'; x.fillRect(21, 16, 9, 1);
  }),
};

/* ───────── Pickups ───────── */
const PICKUP = {
  chai: ['..C.C...', '...C.C..', 'wwwwwwww', 'wAAAAAAwW', 'wAaaaaAw.W', 'wAAAAAAwW', '.wwwwww..', '..WWWW...'],
  mentor: ['..hhhh..', '.hsssss.', '.seses..', '.sssss..', '..ttt...', '.tttttt.', 'tttltttt', '.tt..tt.'],
  bridge: ['...QQ...', '..QqqQ..', '.QqyyqQ.', 'QqyYYyqQ', 'QqyYYyqQ', 'QqqyyqqQ', '.QqqqqQ.', '..QQQQ..'],
};

/* ───────── Compile everything once ───────── */
export const SPR = {};
function add(name, canvases) { SPR[name] = canvases.map(c => { const o = outline(c); return { r: o, l: mirror(o), fr: whiten(o), fl: mirror(whiten(o)), w: o.width, h: o.height }; }); }

export function buildSprites() {
  add('founder_idle', [fromStrings(founderFrame(LEGS.idle)), fromStrings(founderFrame(LEGS.idle, 1))]);
  add('founder_run', [LEGS.runA, LEGS.runB, LEGS.runC, LEGS.runB].map((l, i) => fromStrings(founderFrame(l, i % 2))));
  add('founder_jump', [fromStrings(founderFrame(LEGS.jump))]);
  add('founder_crouch', [fromStrings(founderCrouch())]);
  for (const [k, frames] of Object.entries(ENEMY)) add(k, frames.map(f => fromStrings(f)));
  for (const [k, fn] of Object.entries(BOSS_ART)) add('boss_' + k, [fn()]);
  for (const [k, f] of Object.entries(PICKUP)) add('pick_' + k, [fromStrings(f)]);
}

/** Draw a sprite: `face` 1 = as drawn (right), -1 = mirrored. Anchored at its bottom-centre. */
export function drawSprite(ctx, name, frame, cx, bottom, face = 1, flash = false) {
  const set = SPR[name]; if (!set) return;
  const s = set[frame % set.length];
  const img = flash ? (face < 0 ? s.fl : s.fr) : (face < 0 ? s.l : s.r);
  ctx.drawImage(img, Math.round(cx - s.w / 2), Math.round(bottom - s.h));
}
