// Banana Kicks (free kicks): plays endless mode, lining up each kick for a beat and then bending it
// high into a corner over the wall, away from the keeper. Restarts by itself when the three misses run out.
// Uses the game's own test hook window.GoalGully (state, start, shoot).
(() => {
  let kicks = 0, aimSince = 0, overAt = 0, side = 1, lift = 0;
  const H = () => window.GoalGully;
  const POST = 3.66, BAR = 2.44;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog; },
    note: () => { const s = H() && H().state; return s ? `${s.mode}, goals ${s.goals}, score ${s.score}, lives ${s.lives}, ${kicks} kicks, last ${s.outcome}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play' || s.dialog || s.mode !== 'endless') {   // menu or run-over card: start a new run
      if (!overAt) overAt = performance.now();
      if (s.screen !== 'play' || performance.now() - overAt > 1500) { h.start('endless'); overAt = 0; }
      return;
    }
    overAt = 0;
    if (s.phase !== 'aim') { aimSince = 0; return; }
    if (!aimSince) {
      aimSince = performance.now();
      if (s.outcome === 'blocked') lift = Math.min(0.4, lift + 0.2);          // hit the wall last time: go higher
      else if (s.outcome === 'over') lift = Math.max(-0.3, lift - 0.2);
      if (s.outcome !== 'goal' || Math.random() < 0.4) side = Math.random() < 0.5 ? -1 : 1;
    }
    if (performance.now() - aimSince < 600) return;     // a short look at the wall before kicking
    const tx = side * (POST - 0.55 - Math.random() * 0.3);
    const ty = BAR - 0.55 + lift - Math.random() * 0.25;
    if (h.shoot(tx, ty, 24 + Math.random() * 3, side * (0.3 + Math.random() * 0.4))) kicks++;
    aimSince = 0;
  }, 100);
})();
