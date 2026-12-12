// Laddoo Landslide (drop-and-merge sweets): drops each sweet where it lands on, or right next to, a twin so they
// merge, avoids burying small sweets under big ones and keeps the pile low. Starts a new jar after a game over.
// Uses the game's own test hook window.LaddooDrop (state, start, bodies, drop, JW, JH, endTutorial).
(() => {
  let drops = 0, overAt = 0, last = 0, glide = null, mx = 270;
  const L = () => window.LaddooDrop;
  const R = [14, 20, 27, 34, 41, 50, 59, 69, 81, 94, 110];   // sweet radius per level
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = L() && L().state; return !s || s.screen !== 'play' || s.over || !!s.dialog; },
    note: () => { const s = L() && L().state; return s ? `${s.mode}, score ${s.score}, biggest ${s.maxL}, ${drops} drops` : 'loading'; },
  };
  // where a sweet of level l dropped at x first touches the pile (y grows downward)
  const landing = (bodies, l, x, JH) => {
    const r = R[l]; let y = JH - r, on = null;
    for (const b of bodies) {
      const dx = Math.abs(b.x - x), rr = b.r + r;
      if (dx >= rr) continue;
      const cy = b.y - Math.sqrt(rr * rr - dx * dx);
      if (cy < y) { y = cy; on = b; }
    }
    return { y, on };
  };
  setInterval(() => {
    const api = L(); if (!api) return;
    const s = api.state;
    if (s.screen !== 'play' || s.over || s.dialog) {   // menu, game over or a popup: start a fresh classic jar
      if (!overAt) overAt = performance.now();
      if (s.screen !== 'play' || performance.now() - overAt > 1800) { api.closeDialogs(); api.start('classic'); api.endTutorial(); overAt = 0; }
      return;
    }
    overAt = 0;
    if (s.tut >= 0) api.endTutorial();
    const JWn = api.JW(), rc = document.getElementById('game').getBoundingClientRect();
    const toScreen = x => rc.left + rc.width * (0.07 + 0.86 * x / JWn);   // about where the jar sits on screen
    if (glide) {                                      // slide the dropper over with the mouse, then let go
      glide.k++;
      mx += (glide.sx - mx) * Math.min(1, glide.k / 6);
      window.__demoQ.push(['move', mx, rc.top + rc.height * 0.3]);
      if (glide.k >= 7) { if (api.drop(glide.x)) { drops++; last = performance.now(); } glide = null; }
      return;
    }
    if (performance.now() - last < 320) return;      // a quick, steady rhythm between drops
    const bodies = api.bodies(), JW = api.JW(), JH = api.JH(), l = s.cur, r = R[l];
    let best = null;
    for (let i = 0; i <= 24; i++) {
      const x = r + (JW - 2 * r) * i / 24;
      const { y, on } = landing(bodies, l, x, JH);
      let sc = y * 0.06 + Math.random() * 3;           // lower landing = safer
      if (on) sc += on.l === l ? 100 : on.l === l + 1 ? 15 : on.l < l ? -25 * (l - on.l) : 0;
      for (const b of bodies) if (b !== on && b.l === l && Math.hypot(b.x - x, b.y - y) < b.r + r + 12) sc += 45;
      if (!best || sc > best.sc) best = { x, sc };
    }
    glide = { x: best.x, sx: toScreen(best.x), k: 0 };
  }, 45);
})();
