// Brains on a Train (train defence, merge turrets): starts a run, then lets the game's own helper buy and
// merge turrets and fire abilities, departs each station and starts a new run after a wreck.
// Uses the game's test hook window.__zr (S, G, bot, dlg, act).
(() => {
  const H = () => window.__zr;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.S(), g = h.G();
      return !s || s.screen !== 'play' || !g || !!h.dlg() || g.phase === 'over'; },
    note: () => { const h = H(), g = h && h.G(); return g ? `stage ${g.stage + 1}, ${Math.round(g.km)} km, ${g.kills} kills` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h || !h.S()) return;
    const s = h.S(), g = h.G(), d = h.dlg();
    if (s.screen !== 'play' || !g) { if (!d) h.act('play'); else h.act('back'); return; }
    if (d === 'over') { h.act('again'); return; }
    if (d === 'revive') { h.act('giveUp'); return; }
    if (d === 'station') { h.act('depart'); return; }
    if (d) { h.act(d === 'pause' ? 'resume' : 'back'); return; }
    h.bot();                                        // buy, merge, abilities, like a player watching the roof
  }, 400);
})();
