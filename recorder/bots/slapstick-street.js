// Slapstick Street (3v3 brawler): starts a match and hands the player's brawler to the game's own fighter
// brain, so it moves with the team, aims, shoots, uses supers and grabs the objective. Modes rotate between
// matches and a new one starts by itself after each result. Uses the game's own test hook window.__gb.
(() => {
  let matches = 0, overAt = 0;
  const MODES = ['laddoo', 'bounty', 'showdown'];
  const B = () => window.__gb;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = B() && B().state(); return !s || s.screen !== 'play' || !!s.over || !!s.dlg; },
    note: () => { const s = B() && B().state(); return s && s.mode ? `${s.mode}, match ${matches}, kills ${s.kills}, hp ${Math.round(s.hp)}, score ${JSON.stringify(s.score)}` : 'loading'; },
  };
  setInterval(() => {
    const b = B(); if (!b) return;
    const s = b.state();
    const act = a => document.querySelector(`[data-act="${a}"]`)?.click();
    if (s.dlg === 'pause') act('resume');
    if (s.dlg === 'revive') act('revNo');            // knocked out in showdown: skip the revive offer
    if (s.screen !== 'play' || s.over || !s.mode) {   // menu or result: a short look, then the next match
      if (!overAt) overAt = performance.now();
      if (s.screen !== 'play' || performance.now() - overAt > 2500) { b.start(MODES[matches % MODES.length]); matches++; overAt = 0; }
      return;
    }
    overAt = 0;
    if (s.tut) b.skipTut();
    b.auto();                                         // the player's brawler plays by itself
  }, 250);
})();
