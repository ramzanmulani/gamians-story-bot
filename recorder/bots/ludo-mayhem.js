// Ludo Mayhem (board game vs three computer rivals): joins a match already in full swing (a few dozen turns
// played out with the game's own rules and smart helper, pawns spread round the board, 1 or 6 leaves home,
// fast animation setting on), then rolls on its own turns after a short beat and moves the pawn the smart helper
// would pick, so pawns race and chomp each other. After a match it starts the next one.
// Uses the game's test hooks window.LudoMayhem (state, mode, screen, roll, legalMoves, move, busy, AI) and
// window.__LMO (buildCfg, Core, startGame).
(() => {
  let games = 0, wait = 0, lastKey = '';
  const H = () => window.LudoMayhem;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.mode !== 'game' || h.screen !== 'game'; },
    note: () => { const h = H(); const s = h && h.state; if (!s) return 'loading';
      const me = s.players[0]; return `match ${games}, turn ${s.players[s.turn].name}, ${s.phase}, home ${me.tokens.filter(t => t === 56).length}`; },
  };
  function begin(h) {
    const L = window.__LMO;
    if (!L) { h.start({ mode: 'cpu', count: 4, ai: 'smart', openAny: true }); return; }
    if (h.save && h.save.set) h.save.set.speed = true;   // the game's own fast-animation setting
    const cfg = L.buildCfg({ mode: 'cpu', count: 4, ai: 'smart', openAny: true });
    const st = L.Core.create(cfg);
    for (let i = 0; i < 400 && (i < 90 || st.phase !== 'roll'); i++) {   // play the opening out off screen
      if (st.over) break;
      if (st.phase === 'roll') L.Core.roll(st); else L.Core.move(st, L.AI.choose(st, 'smart'));
    }
    if (st.over || st.players.some(p => p.done)) { h.start({ mode: 'cpu', count: 4, ai: 'smart', openAny: true }); return; }
    L.startGame(cfg, st);
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    wait++;
    const s = h.state;
    if (h.mode !== 'game' || !s || s.over) {               // menu, daily gift or result card: next match after a beat
      if (h.mode === 'result' && wait < 15) return;
      if (h.screen === 'ovDaily') h.claimDaily();
      wait = 0; games++; begin(h);
      return;
    }
    if (h.screen !== 'game') { if (h.screen === 'ovPause') document.getElementById('pResume').click(); return; }
    if (s.players[s.turn].kind !== 'human' || h.busy()) { wait = 0; return; }
    const key = s.turn + '|' + s.phase + '|' + s.rolls;
    if (key !== lastKey) { lastKey = key; wait = 0; }
    if (wait < 2) return;                                   // a short human beat before each roll / move
    if (s.phase === 'roll') h.roll();
    else if (s.phase === 'move') { const m = h.legalMoves(); if (m.length) h.move(h.AI ? h.AI.choose(s, 'smart') : m[0]); }
  }, 100);
})();
