// Gulel Gang (slingshot physics): picks a monkey, searches pull angle and strength with the game's own
// flight formula (gravity, air drag, wind) so the bird flies into it, fires its power just before impact,
// and goes from level to level. Uses the game's test hook window.GulelGang (start, shoot, tap, state).
(() => {
  const H = () => window.GulelGang;
  const $ = id => document.getElementById(id);
  const shown = id => $(id) && !$(id).hidden;
  let shots = 0, waitUntil = 0, now = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.mode !== 'play' || shown('intro') || shown('pauseS'); },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.levelIdx + 1}, score ${s.score}, ${s.enemiesAlive} monkeys left, ${shots} shots`; },
  };
  // closest approach (and when) of a shot with this pull to the point (tx, ty)
  function fly(sl, px, py, tx, ty) {
    let x = sl.x + px, y = sl.y + py, vx = -px * sl.power, vy = -py * sl.power, best = 1e9, at = 0;
    const ax = (sl.wind || 0) * 277.8;
    for (let i = 1; i < 260; i++) {
      vx = vx * 0.9996 + ax; vy = vy * 0.9996 + sl.g; x += vx; y += vy;
      const d = Math.hypot(x - tx, y - ty);
      if (d < best) { best = d; at = i; }
      if (y > 830) break;
    }
    return [best, at];
  }
  setInterval(() => {
    now += 100;
    const h = H(); if (!h) return;
    const s = h.state;
    if (shown('intro')) { h.skipIntro(); return; }
    if (s.mode === 'menu') { h.start('level', 0); return; }
    if (s.mode === 'result') {
      if (now < waitUntil) return;
      const b = $('bNext') || $('bRetry'); if (b) b.click();
      waitUntil = now + 1500; return;
    }
    if (s.mode !== 'play' || s.paused || s.sub !== 'aim' || !s.cur || s.camIntro > 0.2 || now < waitUntil) return;
    const es = h.enemies; if (!es.length) return;
    const sl = h.sling;
    // usually the nearest monkey, sometimes another one
    es.sort((a, b) => a.x - b.x);
    const e = es[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * es.length)];
    let best = { d: 1e9 };
    for (let ang = 0.05; ang < 1.45; ang += 0.03) for (const k of [1, 0.9, 0.8, 0.7, 0.6]) {
      const px = -Math.cos(ang) * sl.max * k, py = Math.sin(ang) * sl.max * k;
      const [d, at] = fly(sl, px, py, e.x, e.y - 6);
      if (d + (1 - k) * 20 < best.d) best = { d: d + (1 - k) * 20, px, py, at };
    }
    const j = () => (Math.random() - 0.5) * 3;
    if (h.shoot(best.px + j(), best.py + j())) {
      shots++;
      setTimeout(() => { const g = H(); if (g && g.state.sub === 'fly') g.tap(); }, best.at * 16.7 * 0.82);   // bird power just before it lands
      waitUntil = now + 1200;
    }
  }, 100);
})();
