// Spicy Stack (falling-block puzzle): plays a head-to-head battle against the game's computer chef. Each new
// piece gets a short look, then the game's own placement planner picks the spot (it may use Hold) and the piece
// drops, so lines clear and garbage flies at the rival. After a result it plays a rematch.
// Uses the game's test hook window.__tt (state, aiMove, skipTut, setBot); menus use the data-act buttons.
(() => {
  let wait = 0, games = 0, think = 6, piece = -1;
  const T = () => window.__tt;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const t = T(); if (!t) return true; const s = t.state(); return s.screen !== 'play' || !!s.dlg || !!s.over; },
    note: () => { const t = T(); if (!t) return 'loading'; const s = t.state(); return `game ${games}, ${s.mode}, lines ${s.lines}, pieces ${s.pieces}, ${s.dlg || 'play'}${s.bot ? ', rival lines ' + s.bot.lines : ''}`; },
  };
  setInterval(() => {
    const t = T(); if (!t) return;
    const s = t.state(); wait++;
    if (s.dlg) {
      if (s.dlg === 'revive') { if (wait > 8) { wait = 0; act('reviveCoins'); act('reviveNo'); } return; }
      if (s.dlg === 'pause') { act('resume'); return; }
      if (wait < 25) return;                                   // let the result card show for a moment
      wait = 0; games++;
      if (s.screen === 'play' || s.mode) act('again'); else act('back');
      return;
    }
    if (s.screen !== 'play') { if (wait > 6) { wait = 0; games++; t.skipTut(); t.setBot(1); act('bot:1'); } return; }
    if (s.tut != null && s.tut >= 0) t.skipTut();
    if (s.over || !s.active) return;
    if (s.pieces !== piece) { piece = s.pieces; wait = 0; think = 3 + ((Math.random() * 4) | 0); }   // a short look at each new piece
    if (wait >= think) wait = t.aiMove() ? -100 : 0;
  }, 100);
})();
