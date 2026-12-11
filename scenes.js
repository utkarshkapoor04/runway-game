// RUNWAY: stage backgrounds. Static layers are painted once into offscreen canvases (parallax tiles);
// small animated details (fans, spotlights, screens, phone lights, blinking city) are drawn live each frame.

const W = 480, H = 270, GROUND = 230, TILE = 960;
const FONT = '"Press Start 2P", monospace';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function R(x, X, Y, w, h, c) { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), w, h); }
function box(x, X, Y, w, h, base, lite, dark) { R(x, X, Y, w, h, base); R(x, X, Y, w, 1, lite); R(x, X, Y, 1, h, lite); R(x, X, Y + h - 1, w, 1, dark); R(x, X + w - 1, Y, 1, h, dark); }
function vgrad(x, X, Y, w, h, stops) { const g = x.createLinearGradient(0, Y, 0, Y + h); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(X, Y, w, h); }
function vignette(strength, tint = '0,0,0') { const [c, x] = canvas(W, H); const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65); g.addColorStop(0, `rgba(${tint},0)`); g.addColorStop(1, `rgba(${tint},${strength})`); x.fillStyle = g; x.fillRect(0, 0, W, H); return c; }

/* ═════════════ 1. Hostel room at night ═════════════ */
function hostel() {
  const r = rng(7);
  const [back, b] = canvas(W, H);
  vgrad(b, 0, 0, W, GROUND, [[0, '#2a1a2e'], [0.7, '#3d2638'], [1, '#4a2e3e']]);
  for (let i = 0; i < W; i += 12) R(b, i, 0, 1, GROUND, 'rgba(255,255,255,0.025)');
  R(b, 0, GROUND - 10, W, 10, '#2a1822'); R(b, 0, GROUND - 10, W, 1, '#5c3a4a');

  const [far, f] = canvas(TILE, H);
  for (let k = 0; k < 2; k++) {
    const X = 40 + k * 480;
    // window with the night city and moon
    box(f, X, 34, 120, 86, '#1a1d3a', '#2a2e55', '#0e1026');
    vgrad(f, X + 4, 38, 112, 78, [[0, '#0b1030'], [1, '#2b2d6b']]);
    R(f, X + 88, 46, 10, 10, '#f6f0c4'); R(f, X + 86, 48, 2, 6, '#f6f0c4'); R(f, X + 92, 50, 4, 4, '#d8d2a4');
    for (let i = 0; i < 40; i++) R(f, X + 4 + r() * 112, 38 + r() * 40, 1, 1, '#ffffffaa');
    for (let i = 0; i < 9; i++) { const bw = 8 + r() * 10, bh = 20 + r() * 40, bx = X + 4 + i * 12.5; R(f, bx, 116 - bh, bw, bh, '#151735'); for (let w = 0; w < bh / 6; w++) if (r() < 0.5) R(f, bx + 2 + (w % 2) * 4, 118 - bh + w * 6, 2, 2, r() < 0.7 ? '#ffd166' : '#8ff0e6'); }
    R(f, X + 58, 34, 4, 86, '#2a2e55'); R(f, X, 76, 120, 3, '#2a2e55');
    // curtains
    for (let s = 0; s < 3; s++) { R(f, X - 14 + s * 4, 28, 4, 96, s % 2 ? '#7a2e46' : '#9c3a58'); R(f, X + 122 + s * 4, 28, 4, 96, s % 2 ? '#7a2e46' : '#9c3a58'); }
    R(f, X - 18, 26, 160, 3, '#c9a24a');
    // posters
    box(f, X + 180, 40, 46, 62, '#e76f51', '#f4a261', '#9c4a34');
    f.fillStyle = '#fff3d6'; f.font = `6px ${FONT}`; f.fillText('HUSTLE', X + 185, 56);
    R(f, X + 196, 64, 14, 26, '#fff3d6'); R(f, X + 199, 60, 8, 4, '#fff3d6'); R(f, X + 192, 82, 4, 8, '#2a9d8f'); R(f, X + 210, 82, 4, 8, '#2a9d8f'); R(f, X + 200, 90, 6, 6, '#ffd166');
    box(f, X + 240, 54, 36, 46, '#2a9d8f', '#52c4b5', '#1b6d63');
    f.fillStyle = '#ffd166'; f.font = `5px ${FONT}`; f.fillText('SHIP', X + 247, 70); f.fillText('IT', X + 252, 80);
    // cork board with sticky notes
    box(f, X + 300, 44, 70, 46, '#b9824a', '#d49a5e', '#7a5230');
    for (let i = 0; i < 9; i++) { const c = ['#ffd166', '#8ff0e6', '#ff8fa3', '#c3f584'][i % 4]; R(f, X + 305 + (i % 3) * 21, 48 + Math.floor(i / 3) * 13, 14, 10, c); R(f, X + 307 + (i % 3) * 21, 51 + Math.floor(i / 3) * 13, 9, 1, '#00000044'); }
    // shelf with books + clock
    R(f, X + 390, 70, 70, 4, '#6b4430'); R(f, X + 392, 74, 3, 6, '#4a2e20'); R(f, X + 455, 74, 3, 6, '#4a2e20');
    for (let i = 0; i < 9; i++) { const h = 12 + r() * 8; R(f, X + 394 + i * 7, 70 - h, 6, h, ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a'][i % 5]); R(f, X + 395 + i * 7, 72 - h, 1, h - 4, '#ffffff33'); }
    f.fillStyle = '#f1ede4'; f.beginPath(); f.arc(X + 425, 40, 10, 0, 7); f.fill(); f.strokeStyle = '#3d2638'; f.lineWidth = 2; f.stroke();
    R(f, X + 425, 33, 1, 7, '#1a1420'); R(f, X + 425, 40, 5, 1, '#1a1420');
  }

  const [mid, m] = canvas(TILE, H);
  for (let k = 0; k < 2; k++) {
    const X = k * 480;
    // bunk bed
    const bx = X + 20;
    R(m, bx, 100, 6, 130, '#5a3a26'); R(m, bx + 128, 100, 6, 130, '#5a3a26');
    for (const y of [128, 186]) { box(m, bx + 4, y, 128, 10, '#7a5236', '#9a6a46', '#4a3020'); box(m, bx + 6, y - 8, 124, 9, '#5a7bb5', '#7fa0d8', '#3e5a8a'); box(m, bx + 10, y - 13, 26, 7, '#f1ede4', '#ffffff', '#c9c2b4'); R(m, bx + 60, y - 9, 50, 2, '#4a6aa0'); }
    R(m, bx + 136, 110, 3, 80, '#7a5236'); for (let s = 0; s < 6; s++) R(m, bx + 134, 118 + s * 12, 8, 2, '#7a5236');
    // study desk + laptop + chair
    const dx = X + 230;
    box(m, dx, 176, 120, 8, '#8d5a3b', '#b07650', '#5a3a26'); R(m, dx + 6, 184, 5, 46, '#5a3a26'); R(m, dx + 108, 184, 5, 46, '#5a3a26');
    box(m, dx + 30, 160, 36, 16, '#2b2f3a', '#4a5060', '#1a1d26'); R(m, dx + 32, 162, 32, 12, '#3a6ea8'); R(m, dx + 26, 175, 44, 2, '#9aa0ad');
    for (let l = 0; l < 4; l++) R(m, dx + 35, 164 + l * 3, 10 + (l * 7) % 18, 1, l % 2 ? '#8ff0e6' : '#ffd166');
    box(m, dx + 76, 166, 12, 10, '#f1ede4', '#ffffff', '#c9c2b4'); R(m, dx + 79, 164, 6, 2, '#8d5a3b');
    R(m, dx + 92, 168, 8, 8, '#e63946'); R(m, dx + 93, 166, 6, 2, '#ffd166');
    box(m, dx + 40, 190, 26, 6, '#2b2f3a', '#4a5060', '#1a1d26'); R(m, dx + 40, 170, 4, 22, '#2b2f3a'); R(m, dx + 51, 196, 4, 30, '#1a1d26'); R(m, dx + 42, 226, 22, 3, '#1a1d26');
    // Maggi box stack, clothes pile, guitar, bin
    for (let i = 0; i < 3; i++) box(m, X + 380, 206 - i * 9, 22, 9, '#ffd400', '#ffe86b', '#c9a800');
    R(m, X + 383, 199, 14, 2, '#e63946'); R(m, X + 383, 208, 14, 2, '#e63946'); R(m, X + 383, 217, 14, 2, '#e63946');
    m.fillStyle = '#4a6aa0'; m.beginPath(); m.ellipse(X + 190, 226, 22, 8, 0, Math.PI, 0); m.fill(); R(m, X + 176, 218, 14, 6, '#e76f51'); R(m, X + 192, 216, 12, 6, '#2a9d8f');
    m.fillStyle = '#b5651d'; m.beginPath(); m.ellipse(X + 430, 210, 12, 15, 0, 0, 7); m.fill(); m.beginPath(); m.ellipse(X + 430, 192, 9, 10, 0, 0, 7); m.fill();
    R(m, X + 428, 150, 4, 40, '#5a3a26'); R(m, X + 426, 146, 8, 6, '#3d2618'); m.fillStyle = '#2a1608'; m.beginPath(); m.arc(X + 430, 204, 4, 0, 7); m.fill();
    box(m, X + 460, 210, 14, 20, '#5b5f6b', '#9aa0ad', '#33363d');
  }
  // floor
  const [floor, fl] = canvas(TILE, H - GROUND);
  for (let i = 0; i < TILE; i += 40) { R(fl, i, 0, 40, H - GROUND, i % 80 ? '#5a3a26' : '#64422c'); R(fl, i, 0, 1, H - GROUND, '#3d2618'); for (let j = 8; j < H - GROUND; j += 10) R(fl, i + ((j * 7) % 30), j, 6, 1, '#00000022'); }
  R(fl, 0, 0, TILE, 2, '#c98b4b');
  for (const rx of [120, 600]) { box(fl, rx, 6, 180, 30, '#9c3a58', '#c25a78', '#6a2238'); for (let i = 0; i < 18; i++) R(fl, rx + 6 + i * 10, 12, 4, 18, '#7a2e46'); }
  return {
    back, far, mid, floor, farK: 0.15, midK: 0.45, vig: vignette(0.55, '20,6,20'),
    plat(x, X, Y, w) { box(x, X, Y, w, 6, '#a86b44', '#ffcf8a', '#5a3a26'); R(x, X, Y, w, 1, '#ffe3b0'); R(x, X + 4, Y + 6, 3, 8, '#4a2e20'); R(x, X + w - 7, Y + 6, 3, 8, '#4a2e20'); for (let i = 0; i < w - 16; i += 9) R(x, X + 6 + i, Y - 7, 6, 7, ['#e63946', '#457b9d', '#e9c46a', '#2a9d8f'][(i / 9) % 4]); },
    live(x, t, cam) {
      // fairy lights along the ceiling
      for (let i = 0; i < 34; i++) { const lx = ((i * 15 - cam * 0.15) % 510 + 510) % 510 - 15, ly = 14 + Math.sin(i * 0.9) * 4; const on = (Math.sin(t * 3 + i * 1.7) + 1) / 2; const c = ['255,209,102', '255,143,163', '143,240,230'][i % 3];
        const g = x.createRadialGradient(lx, ly, 0, lx, ly, 7); g.addColorStop(0, `rgba(${c},${0.35 * on})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(lx - 7, ly - 7, 14, 14); R(x, lx, ly, 2, 2, `rgba(${c},${0.5 + on * 0.5})`); }
      // ceiling fan
      const fx = ((240 - cam * 0.15) % 480 + 480) % 480;
      R(x, fx - 1, 0, 2, 10, '#1a1420'); R(x, fx - 5, 9, 10, 4, '#3d2618');
      for (let k = 0; k < 3; k++) { const a = t * 9 + k * 2.09; const len = Math.cos(a) * 30; R(x, Math.min(fx, fx + len), 10, Math.abs(len) + 1, 3, '#5a3a26'); }
      // laptop glow
      for (let k = 0; k < 2; k++) { const lx = ((278 + k * 480 - cam * 0.45) % TILE + TILE) % TILE - 240; const g = x.createRadialGradient(lx, 168, 2, lx, 168, 50); g.addColorStop(0, `rgba(80,160,255,${0.22 + Math.sin(t * 2) * 0.04})`); g.addColorStop(1, 'rgba(80,160,255,0)'); x.fillStyle = g; x.fillRect(lx - 50, 118, 100, 100); }
      // dust motes
      for (let i = 0; i < 16; i++) R(x, (i * 37 + t * 6) % W, (i * 53 + Math.sin(t + i) * 10) % 200 + 20, 1, 1, 'rgba(255,230,200,0.35)');
    },
  };
}

/* ═════════════ 2. Demo Day stage ═════════════ */
function demoDay() {
  const r = rng(11);
  const [back, b] = canvas(W, H);
  vgrad(b, 0, 0, W, GROUND, [[0, '#07040f'], [0.6, '#140a2a'], [1, '#22103f']]);
  R(b, 0, 8, W, 5, '#2a2a36'); for (let i = 0; i < W; i += 10) { b.strokeStyle = '#3a3a48'; b.beginPath(); b.moveTo(i, 8); b.lineTo(i + 5, 13); b.stroke(); }
  for (let i = 0; i < 8; i++) { box(b, 20 + i * 60, 13, 12, 8, '#1a1a22', '#3a3a48', '#0a0a10'); R(b, 23 + i * 60, 19, 6, 2, '#ffe9a8'); }

  const [far, f] = canvas(TILE, H);
  for (let k = 0; k < 2; k++) {
    const X = k * 480;
    box(f, X + 110, 32, 260, 120, '#0a0814', '#2a2440', '#050309');
    R(f, X + 116, 38, 248, 108, '#120c2a');
    for (let s = 0; s < 2; s++) { const sx = X + (s ? 400 : 20); box(f, sx, 50, 60, 90, '#160f30', '#2c2150', '#0b071a'); for (let i = 0; i < 6; i++) R(f, sx + 6, 58 + i * 13, 48, 6, i % 2 ? '#ff3d8b33' : '#36f1cd33'); }
    for (let s = 0; s < 2; s++) { const sx = X + (s ? 384 : 82); box(f, sx, 150, 18, 80, '#111', '#2b2b2b', '#000'); for (let i = 0; i < 3; i++) { f.fillStyle = '#222'; f.beginPath(); f.arc(sx + 9, 166 + i * 22, 6, 0, 7); f.fill(); R(f, sx + 8, 165 + i * 22, 2, 2, '#444'); } }
  }

  const [mid, m] = canvas(TILE, H);
  for (let row = 0; row < 2; row++) for (let i = 0; i < TILE / 14; i++) {
    const x = i * 14 + (row ? 7 : 0) + r() * 3, y = 196 + row * 14, c = row ? '#0b0616' : '#140b26';
    m.fillStyle = c; m.beginPath(); m.arc(x + 6, y, 6 + r(), 0, 7); m.fill(); R(m, x - 1, y + 4, 15, 40, c);
    if (r() < 0.25) R(m, x + 3, y - 7, 6, 2, c);                               // hair buns / caps
  }
  const [floor, fl] = canvas(TILE, H - GROUND);
  vgrad(fl, 0, 0, TILE, H - GROUND, [[0, '#1a1426'], [1, '#07050c']]);
  R(fl, 0, 0, TILE, 2, '#ff3d8b'); R(fl, 0, 2, TILE, 1, '#ff3d8b55');
  for (let i = 0; i < TILE; i += 48) R(fl, i, 3, 1, H - GROUND, '#ffffff0d');
  return {
    back, far, mid, floor, farK: 0.15, midK: 0.5, vig: vignette(0.6, '10,0,25'),
    plat(x, X, Y, w) { box(x, X, Y, w, 7, '#2a2148', '#8f7fd0', '#0b0816'); R(x, X, Y, w, 1, '#36f1cd'); R(x, X + 2, Y + 7, w - 4, 2, '#ff3d8b'); R(x, X + 2, Y + 9, w - 4, 3, '#ff3d8b33'); },
    live(x, t, cam) {
      // LED screen: growth chart + title
      const base = -(((cam * 0.15) % 480) + 480) % 480;
      for (let k = 0; k < 2; k++) {
        const X = base + 116 + k * 480;
        if (X > W || X + 248 < 0) continue;
        x.save(); x.beginPath(); x.rect(X, 38, 248, 108); x.clip();
        R(x, X, 38, 248, 108, '#120c2a');
        for (let i = 0; i < 248; i += 4) R(x, X + i, 38, 1, 108, '#ffffff06');
        x.fillStyle = '#36f1cd'; x.font = `10px ${FONT}`; x.fillText('DEMO DAY', X + 64, 62);
        x.fillStyle = '#ff3d8b'; x.font = `6px ${FONT}`; x.fillText('BATCH OF 2026', X + 84, 76);
        x.strokeStyle = '#ffd166'; x.lineWidth = 2; x.beginPath();
        const prog = (t * 0.25) % 1.3;
        for (let i = 0; i <= 40 * Math.min(1, prog); i++) { const px = X + 30 + i * 4.8, py = 136 - Math.pow(i / 40, 2.2) * 48 - Math.sin(i) * 2; i ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
        x.restore();
      }
      // sweeping spotlights
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const ox = 60 + i * 120, ang = Math.sin(t * 0.7 + i * 1.3) * 0.45;
        const tx = ox + Math.tan(ang) * GROUND;
        const g = x.createLinearGradient(ox, 20, tx, GROUND); const c = i % 2 ? '255,61,139' : '54,241,205';
        g.addColorStop(0, `rgba(${c},0.22)`); g.addColorStop(1, `rgba(${c},0.02)`);
        x.fillStyle = g; x.beginPath(); x.moveTo(ox - 3, 20); x.lineTo(ox + 3, 20); x.lineTo(tx + 34, GROUND); x.lineTo(tx - 34, GROUND); x.fill();
        x.fillStyle = `rgba(${c},0.18)`; x.beginPath(); x.ellipse(tx, GROUND + 2, 34, 4, 0, 0, 7); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
      // phone screens + camera flashes in the audience
      for (let i = 0; i < 12; i++) { const ph = Math.sin(t * 1.5 + i * 7.1); if (ph > 0.5) { const ax = ((i * 83 - cam * 0.5) % 520 + 520) % 520 - 20; R(x, ax, 200 + (i % 2) * 14, 3, 4, '#bfe6ff'); } }
      if (Math.sin(t * 2.3) > 0.985) { x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, W, H); }
    },
  };
}

/* ═════════════ 3. Boardroom at golden hour ═════════════ */
function boardroom() {
  const r = rng(23);
  const [back, b] = canvas(W, H);
  vgrad(b, 0, 0, W, GROUND, [[0, '#1d2b53'], [0.4, '#7e2553'], [0.75, '#ff7b54'], [1, '#ffb26b']]);
  const g = b.createRadialGradient(330, 170, 4, 330, 170, 90); g.addColorStop(0, 'rgba(255,240,180,0.9)'); g.addColorStop(0.15, 'rgba(255,200,120,0.5)'); g.addColorStop(1, 'rgba(255,160,90,0)');
  b.fillStyle = g; b.fillRect(0, 60, W, 170); R(b, 318, 158, 24, 24, '#fff1c4');
  for (let i = 0; i < 5; i++) R(b, 0, 70 + i * 22, W, 2 + i, `rgba(255,220,180,${0.05 + i * 0.02})`);

  const [far, f] = canvas(TILE, H);
  for (let layer = 0; layer < 2; layer++) {
    let X = 0;
    while (X < TILE) {
      const w = 20 + r() * 34, h = (layer ? 50 : 90) + r() * (layer ? 50 : 70), c = layer ? '#3a1d3f' : '#2a1533';
      R(f, X, GROUND - h, w, h, c);
      if (!layer) for (let j = GROUND - h + 6; j < GROUND - 4; j += 7) for (let i = X + 3; i < X + w - 3; i += 6) if (r() < 0.45) R(f, i, j, 2, 3, r() < 0.8 ? '#ffcf7a' : '#ff9a6b');
      if (!layer && r() < 0.3) { R(f, X + w / 2, GROUND - h - 16, 1, 16, c); }
      X += w + (layer ? 4 : 8) + r() * 10;
    }
  }
  const [mid, m] = canvas(TILE, H);
  for (let i = 0; i < TILE; i += 160) {
    R(m, i, 0, 8, GROUND, '#151b2b'); R(m, i + 1, 0, 2, GROUND, '#3b4766');
    m.fillStyle = 'rgba(255,255,255,0.05)'; m.beginPath(); m.moveTo(i + 30, 0); m.lineTo(i + 60, 0); m.lineTo(i + 10, GROUND); m.lineTo(i - 20, GROUND); m.fill();
  }
  R(m, 0, 0, TILE, 10, '#151b2b'); R(m, 0, 92, TILE, 3, '#151b2b55');
  for (let k = 0; k < 2; k++) {
    const X = k * 480;
    for (let p = 0; p < 2; p++) { const px = X + 70 + p * 330; box(m, px, 204, 18, 26, '#3a3a48', '#5a5a6e', '#22222c'); for (let l = 0; l < 7; l++) { m.fillStyle = l % 2 ? '#2e7d32' : '#43a047'; m.beginPath(); m.ellipse(px + 9 + Math.sin(l * 2) * 10, 196 - l * 6, 9, 4, Math.sin(l) * 0.8, 0, 7); m.fill(); } }
    box(m, X + 170, 120, 110, 70, '#f4f4f8', '#ffffff', '#c8c8d4');
    m.strokeStyle = '#2e7d32'; m.lineWidth = 2; m.beginPath(); m.moveTo(X + 180, 178); m.lineTo(X + 205, 165); m.lineTo(X + 225, 170); m.lineTo(X + 250, 145); m.lineTo(X + 270, 132); m.stroke();
    m.fillStyle = '#1b2a5c'; m.font = `5px ${FONT}`; m.fillText('ARR', X + 178, 132);
    for (let c = 0; c < 4; c++) { const cx = X + 150 + c * 44; box(m, cx, 196, 20, 6, '#1a1a22', '#3a3a48', '#0a0a10'); R(m, cx + 2, 176, 16, 22, '#1a1a22'); R(m, cx + 9, 202, 3, 22, '#0a0a10'); R(m, cx + 3, 224, 15, 2, '#0a0a10'); }
  }
  const [floor, fl] = canvas(TILE, H - GROUND);
  vgrad(fl, 0, 0, TILE, H - GROUND, [[0, '#3a3348'], [1, '#14111c']]);
  R(fl, 0, 0, TILE, 2, '#c9d2e3');
  for (let i = 0; i < TILE; i += 64) { R(fl, i, 2, 1, H - GROUND, '#ffffff12'); fl.fillStyle = 'rgba(255,190,120,0.06)'; fl.fillRect(i + 10, 4, 30, H - GROUND); }
  return {
    back, far, mid, floor, farK: 0.08, midK: 0.35, vig: vignette(0.45, '40,10,30'), haze: 'rgba(20,10,30,0.22)',
    plat(x, X, Y, w) { x.fillStyle = 'rgba(160,220,255,0.55)'; x.fillRect(X, Y, w, 5); R(x, X, Y, w, 1, '#ffffff'); R(x, X, Y + 1, w, 1, '#bfe9ff'); R(x, X, Y + 5, w, 1, '#7fa6c4'); R(x, X + 4, Y + 6, 2, 9, '#9aa0ad'); R(x, X + w - 6, Y + 6, 2, 9, '#9aa0ad'); },
    live(x, t, cam) {
      // blinking antenna lights on the skyline
      for (let i = 0; i < 6; i++) if (Math.sin(t * 2 + i) > 0.4) R(x, ((i * 97 - cam * 0.08) % 500 + 500) % 500, 70 + (i * 23) % 50, 2, 2, '#ff3b5c');
      // plane crossing the sunset
      const px = ((t * 14) % 700) - 100; R(x, px, 52, 10, 2, '#2a1533'); R(x, px + 4, 50, 3, 6, '#2a1533'); if (Math.sin(t * 6) > 0) R(x, px + 10, 52, 1, 1, '#ff3b5c');
      // golden dust in the light
      for (let i = 0; i < 20; i++) R(x, (i * 41 + t * 5) % W, (i * 29 + Math.sin(t * 0.8 + i) * 12) % 190 + 20, 1, 1, 'rgba(255,214,150,0.45)');
    },
  };
}

export let SCENES = null;
export function buildScenes() { SCENES = { 1: hostel(), 2: demoDay(), 3: boardroom() }; }

function tile(ctx, img, k, cam, y = 0) {
  const off = -((cam * k) % img.width + img.width) % img.width;
  ctx.drawImage(img, Math.round(off), y); ctx.drawImage(img, Math.round(off + img.width), y);
}

/** Background layers (call before the world is drawn). */
export function drawScene(ctx, level, cam, t) {
  const s = SCENES[level];
  ctx.drawImage(s.back, 0, 0);
  tile(ctx, s.far, s.farK, cam);
  s.live(ctx, t, cam);
  tile(ctx, s.mid, s.midK, cam);
  ctx.fillStyle = s.haze || 'rgba(12,6,22,0.32)'; ctx.fillRect(0, 0, W, GROUND);   // push scenery back so gameplay pops
}
/** Floor (in world space, call inside the camera transform). */
export function drawFloor(ctx, level, cam) { const s = SCENES[level]; ctx.drawImage(s.floor, Math.floor(cam / TILE) * TILE, GROUND); ctx.drawImage(s.floor, Math.floor(cam / TILE) * TILE + TILE, GROUND); }
export function drawPlatform(ctx, level, x, y, w) { SCENES[level].plat(ctx, x, y, w); }
export function drawVignette(ctx, level) { ctx.drawImage(SCENES[level].vig, 0, 0); }
