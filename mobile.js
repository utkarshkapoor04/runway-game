// RUNWAY: mobile controls. A thumb joystick (move / aim up / crouch) plus JUMP, FIRE and DASH buttons.
// Touches are translated into the same keyboard events the game already understands, so game.js needs no changes.

const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
const held = new Set();
const down = code => { if (!held.has(code)) { held.add(code); send('keydown', code); } };
const up = code => { if (held.has(code)) { held.delete(code); send('keyup', code); } };

/* ── Joystick ── */
const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
let stickId = null;
function setStick(dx, dy) {
  const r = stick.clientWidth / 2, max = r * 0.55, d = Math.hypot(dx, dy) || 1, k = Math.min(1, max / d);
  knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  const dead = r * 0.22;
  dx < -dead ? down('ArrowLeft') : up('ArrowLeft');
  dx > dead ? down('ArrowRight') : up('ArrowRight');
  dy < -dead * 1.2 ? down('ArrowUp') : up('ArrowUp');
  dy > dead * 1.4 && Math.abs(dx) < r * 0.6 ? down('ArrowDown') : up('ArrowDown');
}
function stickMove(e) {
  if (e.pointerId !== stickId) return;
  const b = stick.getBoundingClientRect();
  setStick(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
  e.preventDefault();
}
function stickEnd(e) {
  if (e.pointerId !== stickId) return;
  stickId = null; knob.style.transform = ''; stick.classList.remove('on');
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].forEach(up);
}
stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.classList.add('on'); try { stick.setPointerCapture(e.pointerId); } catch { /* */ } stickMove(e); });
stick.addEventListener('pointermove', stickMove);
stick.addEventListener('pointerup', stickEnd);
stick.addEventListener('pointercancel', stickEnd);
stick.addEventListener('lostpointercapture', stickEnd);

/* ── Action buttons ── */
document.querySelectorAll('.act').forEach(btn => {
  const code = btn.dataset.code;
  const on = e => { e.preventDefault(); btn.classList.add('on'); try { btn.setPointerCapture(e.pointerId); } catch { /* */ } down(code); if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* */ } };
  const off = e => { e.preventDefault(); btn.classList.remove('on'); up(code); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointercancel', off);
  btn.addEventListener('lostpointercapture', off);
});

/* ── Full screen + landscape lock (Android; iPhone ignores the lock) ── */
const fsBtn = document.getElementById('fsBtn');
if (fsBtn) {
  const canFs = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
  if (!canFs) fsBtn.classList.add('hidden');
  fsBtn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      await (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement);
      await screen.orientation?.lock?.('landscape');
    } catch { /* not supported: fine */ }
  });
}

// Release everything if the app is backgrounded mid-press.
document.addEventListener('visibilitychange', () => { if (document.hidden) [...held].forEach(up); });
// Stop the page itself from scrolling or zooming while playing (menus still scroll).
document.addEventListener('touchmove', e => { if (!e.target.closest('.overlay, .brain')) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
