// Highway Havoc (arcade highway racer): starts an endless run, lets the game's own lane-picking autopilot weave
// through traffic, holds nitro on clear stretches, fires picked-up items at bandits, and starts again after a wreck.
// Uses the game's test hook window.HH_DEBUG (state, start, skipTut, bot) and its own keys (Up = nitro, X = item).
(() => {
  const H = () => window.HH_DEBUG;
  let wait = 0, nitro = false, nitroT = 0, itemT = 0, runs = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state(); return !s || s.screen !== 'play' || !!s.dlg; },
    note: () => { const s = H() && H().state(); return s ? `${s.screen}, score ${s.score}, speed ${s.v}, hp ${s.hp}, kills ${s.kills}, runs ${runs}` : 'loading'; },
  };
  const key = (k, type) => window.dispatchEvent(new KeyboardEvent(type, { key: k, code: k, bubbles: true }));
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b && !b.disabled) { b.click(); return true; } return false; };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state();
    if (s.dlg) {                                      // revive / results cards: decline the revive, race again
      if (nitro) { key('ArrowUp', 'keyup'); nitro = false; }
      if ((wait += 100) < 800) return;
      wait = 0;
      if (!['revNo', 'again'].some(click)) key('Escape', 'keydown');
      return;
    }
    if (s.screen !== 'play') { h.start('endless'); h.skipTut(); runs++; return; }
    if (s.tut >= 0) h.skipTut();
    h.bot(true);
    nitroT -= 100;                                    // nitro in bursts, like a player saving it for the straights
    if (nitroT <= 0) {
      nitro = !nitro;
      key('ArrowUp', nitro ? 'keydown' : 'keyup');
      nitroT = nitro ? 1500 + Math.random() * 1500 : 1200 + Math.random() * 1500;
    }
    if ((itemT -= 100) <= 0 && (s.bandits > 0 || s.boss)) { key('x', 'keydown'); key('x', 'keyup'); itemT = 1200; }
  }, 100);
})();
