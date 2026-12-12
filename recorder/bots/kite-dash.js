// Kite Dash (tap to lift the kite through gaps): steers the kite to the middle of the next gap with a simple
// predict-then-tap rule, which also grabs the coins and sweets that sit there and the power-ups between gaps,
// sidesteps pigeons and rival kites, and starts a new run after a crash.
// Uses the game's test hook window.KiteDash (start, flap, kite, ...).
(() => {
  let runs = 0, lastFlap = 0, overAt = 0;
  const H = () => window.KiteDash;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || !/^(play|ready|dying)$/.test(h.state); },
    note: () => { const h = H(); if (!h) return 'loading'; const i = h.info(); return `run ${runs}, score ${i.score}, coins ${i.coins}, x${i.mult}`; },
  };
  function tick() {
    requestAnimationFrame(tick);
    const h = H(); if (!h) return;
    const st = h.state, now = performance.now();
    if (st === 'menu' || st === 'over') {                  // title or result card: fly again after a short look
      if (st === 'over' && !overAt) overAt = now;
      if (st === 'menu' || now - overAt > 1200) { overAt = 0; h.start('normal'); runs++; }
      return;
    }
    if (st === 'ready') { if (now - lastFlap > 400) { h.flap(); lastFlap = now; } return; }
    if (st !== 'play') return;
    const k = h.kite();
    const col = h.obstacles().find(c => c.x + c.w > k.x - k.r);        // the gap we are in or heading to
    let target = col ? col.gapY : h.info().VH * 0.45;
    const half = col ? col.gap / 2 - k.r - 14 : 60;
    const perk = h.items().find(i => /dheel|shield|magnet/.test(i.type) && i.x > k.x - 10 && (!col || i.x < col.x));
    if (perk && perk.x - k.x < 200) target = perk.y;                    // a power-up before the next gap: grab it
    for (const z of h.hazards()) {                                      // a pigeon or rival in the way: pass it on the far side
      if (z.x < k.x - 20 || z.x > k.x + 230 || Math.abs(z.y - target) > 46) continue;
      target = z.y > target ? Math.max(z.y - 62, target - half) : Math.min(z.y + 62, target + half);
    }
    const ahead = k.y + k.vy * 0.09;                                    // where the kite will be in a moment
    if (ahead > target + 6 && k.vy > -160 && now - lastFlap > 110) { h.flap(); lastFlap = now; }
  }
  requestAnimationFrame(tick);
})();
