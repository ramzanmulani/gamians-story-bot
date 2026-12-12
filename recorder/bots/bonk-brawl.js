// Bonk Brawl (turn-based throwing duel): plays stage duels. On its turn it takes a short aim, then throws with the
// game's own exact solver plus a little hand wobble, fires the special when charged, sometimes knocks an incoming
// throw out of the air, and goes to the next stage after a win (rematch after a loss).
// Uses the game's test hook window.TakkarMasters (state, start, solve, throwAt, intercept).
(() => {
  const H = () => window.TakkarMasters;
  let aimSince = 0, wins = 0, icpTried = false, counted = false;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.phase === 'over'; },
    note: () => { const s = H() && H().state; return s ? `stage ${s.stage}, hp ${s.hp.join('/')}, wins ${wins}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, now = performance.now();
    if (s.screen !== 'play') { h.closeDialogs(); h.start('duel'); return; }
    if (s.phase === 'over' && !counted) { counted = true; if (s.hp[1] <= 0) wins++; }
    if (s.phase !== 'over') counted = false;
    if (s.tutStep >= 0) h.skipTut();                     // no tutorial in a reel
    if (s.dialog) {
      if (s.dialog === 'over' || s.phase === 'over') { h.closeDialogs(); h.start('duel'); }
      else if (s.dialog === 'pause') h.closeDialogs();
      else h.closeDialogs();
      return;
    }
    if (s.phase === 'flight' && s.turn === 1 && !icpTried) {     // a clash chance: swat the enemy throw now and then
      icpTried = true;
      if (Math.random() < 0.5) h.intercept();
      return;
    }
    if (s.phase !== 'aim' || s.turn !== 0) { aimSince = 0; if (s.turn === 0) icpTried = false; return; }
    if (!aimSince) { aimSince = now; return; }
    if (now - aimSince < 900) return;                           // look at the target for a moment
    if (s.charge[0] >= 3) { const b = document.querySelector('[data-act="special"]'); if (b) b.click(); }
    const p = h.solve(true);
    const wob = Math.random() < 0.8 ? 0.6 : 3;                  // mostly clean hits, the odd near miss
    if (h.throwAt(p.deg + (Math.random() - 0.5) * wob, Math.min(1, p.p * (1 + (Math.random() - 0.5) * 0.02)))) aimSince = 0;
  }, 100);
})();
