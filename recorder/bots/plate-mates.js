// Plate Mates (triple tile match): picks the next tile of the level's own solution at a steady, human pace, so
// trios get served in quick combos and every level is cleared, then moves on to the next level.
// Uses the game's test hook window.ThaliMatch (state, start, solPick, endTutorial, closeDialogs).
(() => {
  let picks = 0, endAt = 0, cleared = 0;
  const H = () => window.ThaliMatch;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || s.over || s.won; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.lv}, score ${s.score}, tray ${s.tray.length}, picks ${picks}, levels cleared ${cleared}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, now = performance.now();
    if (s.screen !== 'play' || s.over || s.won) {               // menu or result: next level (or the same one again)
      if (s.won && !endAt) cleared++;
      if (!endAt) endAt = now;
      if (s.screen !== 'play' || now - endAt > 1200) { endAt = 0; h.start(s.level); }
      return;
    }
    endAt = 0;
    if (s.tutorial) { h.endTutorial(); return; }
    if (s.dialog) { h.closeDialogs(); return; }
    if (h.solPick()) picks++;
  }, 380);
})();
