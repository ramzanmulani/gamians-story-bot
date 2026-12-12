// Checkmate Palace (3D chess): plays White against the friendliest computer rival, using the game's own engine
// at a stronger level for our moves. Each move first picks the piece up (dots show), then plays it.
// Captures use the automatic finisher shows. After a result card it starts a new game.
// Uses the game's test hook window.__CP (state G, startCpu, ask, select, play).
(() => {
  let busy = false, games = 0, moves = 0;
  const H = () => window.__CP;
  const openCard = () => document.querySelector('.ov:not([hidden])');
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || !h.G.mode || !!openCard(); },
    note: () => { const h = H(); return h && h.G.game ? `game ${games}, ply ${h.G.game.moves.length}, our moves ${moves}` + (h.G.over ? ', ' + h.G.over.result : '') : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h || !h.view || busy) return;
    const G = h.G;
    if (!G.mode || G.mode !== 'cpu' || (G.over && openCard())) {     // menu or result card: new game
      h.SET.gore = 'random';                                           // finishers play by themselves (no picker pause)
      h.startCpu(0, 1, 'none'); games++; return;
    }
    if (G.over || G.thinking || G.game.turn !== 0 || performance.now() < G.busyUntil) return;
    busy = true;
    const key = G.token + ':' + G.game.moves.length;
    h.ask({ kind: 'move', fen: G.game.start, moves: G.game.ucis(), level: 4 }).then(r => {
      const m = r && r.move ? h.R.fromUci(G.game.pos, r.move) : 0;
      if (!m || key !== G.token + ':' + G.game.moves.length) { busy = false; return; }
      h.select(m & 127);                                               // lift the piece: its moves light up
      setTimeout(() => {
        busy = false;
        if (key !== G.token + ':' + G.game.moves.length || G.over) return;
        if (h.play(m, { who: 'me' })) moves++;
      }, 450);
    });
  }, 250);
})();
