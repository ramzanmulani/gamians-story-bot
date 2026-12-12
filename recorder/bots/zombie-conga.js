// Zombie Conga (auto-runner): the groom runs by himself; the bot jumps pits, walls it cannot smash yet and
// bombs at the right moment using the game's own look-ahead helper (window.__zb.botStep), so the conga line
// keeps growing. Skips the tutorial, takes a free revive, and starts a new run from the result card.
(() => {
  const Z = () => window.__zb;
  const st = () => { try { return Z() && Z().state(); } catch (e) { return null; } };
  const act = a => { const b = document.querySelector(`[data-act="${a}"]:not([disabled])`); if (b && b.offsetParent !== null) { b.click(); return true; } return false; };
  let wait = 0, runs = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = st(); return !s || s.screen !== 'play' || !!s.dlg; },
    note: () => { const s = st(); return s ? `${s.screen} ${s.dlg || ''} run ${runs}, ${s.dist} m, horde ${s.horde}` : 'loading'; },
  };
  setInterval(() => {
    const z = Z(), s = st(); if (!s) return;
    if (s.dlg) {
      if ((wait += 0.02) < 1) return; wait = 0;
      if (s.dlg === 'pause') { act('resume'); return; }
      if (act('revFree') || act('claimDaily')) return;
      if (s.dlg === 'over' || s.dlg === 'revive') { if (!act('again')) act('giveUp'); runs++; return; }
      act('close') || z.close();
      return;
    }
    if (s.screen === 'menu') { if ((wait += 0.02) > 0.6) { wait = 0; z.start(); runs++; } return; }
    if (s.screen !== 'play' || s.paused) return;
    if (s.tut >= 0) z.endTut();                       // straight into the real run
    z.botStep(0.14);                                  // jump only when a pit, wall or bomb is just ahead
  }, 20);
})();
