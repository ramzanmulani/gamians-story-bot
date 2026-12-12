// Pothole Party (grow-the-hole arena): rolls the pothole with the game's own steering brain (the same one
// the rival holes use: heads for the richest food it can swallow, hunts smaller holes, runs from bigger ones),
// skips the tutorial and starts a new round when one ends. Uses the game's test hook window.GaddhaGobble.
(() => {
  const H = () => window.GaddhaGobble;
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b) { b.click(); return true; } return false; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.ended; },
    note: () => { const s = H() && H().state; return s ? `size ${s.size}, score ${s.score}, eaten ${Math.round(s.pct * 100)}%, ${Math.round(s.time)} s left` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    h.autopilot(true);
    if (s.dialog) { ['revNo', 'again', 'resume', 'back'].some(click); return; }   // swallowed (respawn small) / results / pause / pop-ups
    if (s.screen !== 'play') { click('play'); return; }
    if (s.tut >= 0) h.skipTut();
  }, 250);
})();
