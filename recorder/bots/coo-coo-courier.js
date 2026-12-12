// Coo Coo Courier (flappy pigeon delivering letters): starts a classic run through the test hook
// window.KabootarExpress, skips the tutorial and switches on the game's own autopilot (flaps toward the
// next gap, drops letters at houses, ducks eagles). After a crash it starts a fresh run.
(() => {
  let deadT = 0;
  const H = () => window.KabootarExpress;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || s.state === 'dead'; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `${s.screen} ${s.state}, score ${s.score}, letters ${s.letters}, best ${s.best}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play' || !s.state) { h.closeDialogs(); h.start('classic'); deadT = 0; return; }
    if (s.tut >= 0) h.skipTut();
    if (s.state === 'dead') {                       // a moment to see the crash, then a new run
      if ((deadT += 0.1) > 1.2) { h.closeDialogs(); h.start('classic'); deadT = 0; }
      return;
    }
    deadT = 0;
    if (s.dialog) { h.closeDialogs(); return; }       // pause / tips / mission popups
    h.autopilot(true);
  }, 100);
})();
