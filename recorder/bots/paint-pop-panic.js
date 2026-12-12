// Paint Pop Panic (bubble shooter): lines up the shot that pops the biggest same-colour group (the game's own
// aim helper), swaps to the spare paint when the current one has no good shot, holds the aim a moment so the
// guide line shows, then fires. Goes level to level; retries after a loss.
// Uses the game's own test hook window.RangoliPop (state, start, bestAim, swap, fire).
(() => {
  const H = () => window.RangoliPop;
  let wait = 0, swapped = false, shots = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || s.state === 'done'; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.lv}, score ${s.score}, shots left ${s.shots}, fired ${shots}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play') { h.closeDialogs(); h.start('level', s.lvl || 1); return; }
    if (s.dialog) { h.closeDialogs(); if (s.state === 'done') h.start('level', s.lvl || 1); return; }
    if (s.tut >= 0) h.endTutorial();
    if (s.state !== 'aim') { wait = 0; return; }
    if (wait > 0) { wait -= 100; if (wait <= 0) { if (h.fire()) { shots++; swapped = false; } } return; }
    let sc = h.bestAim();
    if (sc !== null && sc < 2.5 && !swapped) { h.swap(); swapped = true; sc = h.bestAim(); }
    wait = 300 + Math.random() * 300;   // let the aim guide show before the shot
  }, 100);
})();
