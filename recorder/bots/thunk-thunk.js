// Thunk Thunk (throw knives into a spinning target): throws with a steady rhythm whenever the bottom of the
// target is clear, clears stage after stage, and starts a new run after a miss.
// Uses the game's test hook window.ChakkuChalao (state, start, throwKnife, safeAngle, skipTutorial).
(() => {
  const H = () => window.ChakkuChalao;
  let lastThrow = 0, wait = 0, throws = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.gstate === 'over'; },
    note: () => { const s = H() && H().state; return s ? `stage ${s.stage}, score ${s.score}, ${throws} throws, ${s.gstate}` : 'loading'; },
  };
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b && !b.disabled) { b.click(); return true; } return false; };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, t = performance.now();
    if (s.dialog) {                                   // revive / boss drop / result cards
      if ((wait += 20) < 600) return;
      wait = 0;
      if (!['reviveNo', 'dropGo', 'again', 'back'].some(click)) h.closeDialogs();
      return;
    }
    if (s.screen !== 'play' || s.mode === 'tut') { h.skipTutorial(); h.start('classic'); return; }
    if (s.gstate !== 'aim' || s.fly) return;
    if (t - lastThrow < 260 + Math.random() * 220) return;   // a human rhythm, not a machine gun
    if (!h.safeAngle()) return;
    h.throwKnife(); throws++; lastThrow = t;
  }, 20);
})();
