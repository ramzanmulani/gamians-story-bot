// Gloop Breakout (3D blob eats its way out): skips the zone picker and starts a zone with the game's own
// autopilot steering (startLevel(i, {auto: true})), takes mutation offers, burps now and then, and goes on
// to the next zone after a win (retries the same zone after a loss). Uses the test hook window.__GB.
(() => {
  let lv = 0, waited = 0, burpT = 0;
  const H = () => window.__GB;
  const key = code => { window.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: code, code, bubbles: true })); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.G.state !== 'play' || !!h.G.mutOffer; },
    note: () => { const h = H(); if (!h) return 'loading'; const G = h.G;
      return `zone ${G.lv + 1} ${G.L && G.L.name}, state ${G.state}, score ${G.score || 0}, eaten ${G.eatenCount || 0}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const G = h.G;
    if (G.state === 'play') {
      if (G.mutOffer) { key('Digit' + (1 + Math.floor(Math.random() * 3))); return; }   // pick one of the offered mutations
      if (!G.auto) G.auto = true;
      if ((burpT += 0.25) > 3 && G.P && !G.P.dead) { burpT = 0; key('Space'); }      // a burp every few seconds
      return;
    }
    if (G.state === 'cutscene' || G.state === 'pause') { key(G.state === 'pause' ? 'KeyP' : 'Space'); return; }
    if (G.state === 'result') {                                     // after a win go to the next zone, else retry
      if (G.won && G.lv + 1 < h.LEVELS.length - 2) lv = G.lv + 1; else lv = G.lv;
      h.startLevel(lv, { auto: true });
      return;
    }
    // title / zone picker / loading: start as soon as the physics and nav libraries are ready (or after ~2 s)
    waited += 0.25;
    if ((h.ready && h.ready()) || waited > 2) h.startLevel(lv, { auto: true });
  }, 250);
})();
