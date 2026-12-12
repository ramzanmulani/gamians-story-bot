// Sky Squadron (3D dogfight / flag capture): presses GO on the mission screen, then hands the stick to the
// game's own flying robot (the one that flies the menu's attract show): it dives on the red units around
// each flag, strafes them with the guns, drops melons, chases enemy fighters and keeps clear of the hills.
// After the result card it flies the next mission (or retries). Uses the game's hook window.__PS (G, startRun).
(() => {
  let runs = 0, wait = 0;
  const P = () => window.__PS;
  const el = id => document.getElementById(id);
  const shown = id => { const e = el(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const p = P(); if (!p || !p.G) return true; const s = p.G.state; return !(s === 'play' || s === 'count') || shown('fin') || !!p.G.paused; },
    note: () => { const p = P(); if (!p || !p.G) return 'loading'; const G = p.G; return `run ${runs}, mission ${p.MI + 1}, ${G.state}, score ${G.score}, tagged ${G.kills}, flags ${G.zoneDone}, lives ${G.lives}`; },
  };
  setInterval(() => {
    const p = P(); if (!p || !p.G) return;
    const G = p.G; wait++;
    if (G.paused) { el('resume') && el('resume').click(); return; }
    if (shown('fin')) {                                       // result card: show it a moment, then fly on
      if (wait < 25) return;
      wait = 0; runs++;
      (G.win && shown('next') ? el('next') : el('again')).click();
      return;
    }
    if (G.state === 'menu') { if (wait > 10 && shown('menu') && el('go')) { wait = 0; runs++; el('go').click(); } return; }
    if (G.state === 'count' || G.state === 'play') { G.auto = true; wait = 0; }   // the game's own pilot flies
  }, 100);
})();
