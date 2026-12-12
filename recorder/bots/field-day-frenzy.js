// Field Day Frenzy (sports-day race): starts a race and runs the player's kid like a sharp racer: jumps peels,
// marbles, mud and ropes, steers around cows, hops crossing dogs, ducks flying pillows, sidesteps balloon
// shadows, grabs item boxes, uses items and shoves rivals. After the results it races again.
// The game hides its state, so the bot notes the racers / hazards / boxes / dogs / throws lists as the game
// builds them, and presses the game's own keys.
(() => {
  let R = [], HZ = [], PK = [], CR = [], PJ = [];
  const note = (arr, a) => {
    if (!a || typeof a !== 'object') return;
    if (a.isPlayer !== undefined && a.ai) { if (arr.length >= 6) R = arr; }   // the full field of six only
    else if (a.type === 'dog' && a.vx !== undefined) CR = arr;
    else if (a.type === 'lob' || a.type === 'pillow') PJ = arr;
    else if (a.respawn !== undefined) PK = arr;
    else if (a.id !== undefined && a.type) HZ = arr;
  };
  const push0 = Array.prototype.push, filter0 = Array.prototype.filter, find0 = Array.prototype.find;
  Array.prototype.push = function (a) { note(this, a); return push0.apply(this, arguments); };
  Array.prototype.filter = function () { const out = filter0.apply(this, arguments); if (this.length && this[0] && this[0].isPlayer === undefined) note(out, this[0]); return out; };   // racer filters make partial lists: skip them
  Array.prototype.find = function () { if (this.length) note(this, this[0]); return find0.apply(this, arguments); };
  const TW = 400, JUMPABLE = { peel: 1, marbles: 1, mud: 1, rope: 1 };
  const $ = id => document.getElementById(id);
  const shown = id => $(id) && !$(id).hidden;
  const held = { ArrowLeft: false, ArrowRight: false };
  const hold = (code, on) => { if (held[code] === on) return; held[code] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
  const tap = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
  let races = 0, resultsAt = 0, wander = TW / 2, wanderAt = 0, gotItemAt = 0;
  const me = () => find0.call(R, r => r.isPlayer);
  window.__demo = {
    ownsStart: true,
    inMenu: () => shown('menu') || shown('results') || shown('pause'),
    note: () => { const p = me(); return p ? `race ${races}, ${Math.round(p.y / 30)} m, place ${p.place || '-'}` : 'loading'; },
  };
  setInterval(() => {
    const now = performance.now();
    if (shown('menu')) { races++; $('start').click(); return; }
    if (shown('pause')) { $('resume').click(); return; }
    if (shown('results')) {
      hold('ArrowLeft', false); hold('ArrowRight', false);
      if (!resultsAt) resultsAt = now;
      if (now - resultsAt > 1800) { resultsAt = 0; races++; $('again').click(); }   // a look at the podium, then go again
      return;
    }
    const r = me(); if (!r || r.finished) { hold('ArrowLeft', false); hold('ArrowRight', false); return; }
    if (now > wanderAt) { wanderAt = now + 900 + Math.random() * 1200; wander = Math.max(40, Math.min(TW - 40, r.x + (Math.random() - 0.5) * 140)); }
    let tx = wander, avoid = null, jump = false, slide = false;
    const look = 170 + r.speed * 0.3;
    for (const h of HZ) {
      const dy = h.y - r.y; if (dy < -10 || dy > look) continue;
      const reach = h.type === 'rope' ? 999 : h.type === 'mud' ? h.rx + 16 : h.r + 18;
      if (Math.abs(h.x - r.x) > reach) continue;
      if (h.type === 'cow') avoid = h.x < TW / 2 ? h.x + h.r + 44 : h.x - h.r - 44;
      else if (JUMPABLE[h.type]) { const half = h.type === 'mud' ? h.ry : h.type === 'rope' ? 4 : h.r; if (dy > half + 6 && dy < half + 44 + r.speed * 0.06) jump = true; }
    }
    for (const c of CR) { const dy = c.y - r.y; if (dy >= 0 && dy < 70 && Math.abs(c.x - r.x) / Math.abs(c.vx || 1) < 0.45) jump = true; }
    for (const p of PJ) {
      if (p.dead) continue;
      if (p.type === 'lob' && p.kind === 'balloon' && p.owner !== r) {
        const dx = p.tx - r.x, dy = p.ty - r.y;
        if (Math.abs(dy) < 120 && Math.abs(dx) < 46) avoid = Math.max(20, Math.min(TW - 20, r.x + (dx > 0 ? -70 : 70)));
      } else if (p.type === 'pillow') {
        const dy = p.y - r.y, eta = (r.x - p.x) / p.vx;
        if (dy > -6 && dy < 50 && eta > 0 && eta < 0.45) slide = true;
      }
    }
    if (!r.item && avoid === null) for (const b of PK) {         // head for an item box ahead
      if (b.respawn > 0 || b.dead) continue;
      const dy = b.y - r.y; if (dy > 20 && dy < 260 && Math.abs(b.x - r.x) < 170) { tx = b.x; break; }
    }
    if (avoid !== null) tx = avoid;
    const steer = (tx - r.x) / 26;
    hold('ArrowLeft', steer < -0.15); hold('ArrowRight', steer > 0.15);
    if (jump) tap('ArrowUp');
    if (slide) tap('ArrowDown');
    if (r.pushCd <= 0 && R.some(o => o !== r && !o.finished && Math.abs(o.y - r.y) < 32 && Math.abs(o.x - r.x) < 44)) tap('Space');
    if (!r.item) gotItemAt = 0; else if (!gotItemAt) gotItemAt = now;
    else if (now - gotItemAt > 900) { tap('KeyE'); gotItemAt = 0; }   // use an item after a short beat
  }, 33);
})();
