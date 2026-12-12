// Bangle Jangle (sort puzzle): lifts a stack of bangles, then drops it on the stand the game's own solver
// would pick, at a calm human pace, and goes on from level to level after each win card.
// Uses the game's test hook window.ChudiSort (state, start, tap, nextMove, logic).
(() => {
  let moves = 0, wins = 0, wait = 0, plan = null;
  const H = () => window.ChudiSort;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.level}, ${moves} moves, ${wins} wins, ${s.dialog || s.screen}`; },
  };
  // any legal move when the solver gives up (keeps the hands busy, the stuck card handles the rest)
  function anyMove(h, s) {
    const L = h.logic, ok = [];
    for (let i = 0; i < s.st.length; i++) for (let j = 0; j < s.st.length; j++)
      if (i !== j && s.st[i].length && L.moveCount(s.st, i, j, s.cap)) ok.push([i, j]);
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; wait++;
    if (s.screen !== 'play') { if (wait > 3) { wait = 0; h.endTutorial(); h.start(4); } return; }
    if (s.tutorial) h.endTutorial();
    if (s.dialog) {
      plan = null;
      if (wait < (s.dialog === 'win' ? 7 : 2)) return;        // let the win card show for a moment, skip offers fast
      wait = 0;
      if (s.dialog === 'win') { wins++; act('next'); }
      else if (s.dialog === 'stuck') act('stuckStand');
      else h.closeDialogs();
      return;
    }
    if (s.won || s.flights) return;
    if (plan) {                                               // second tap: drop the lifted stack
      if (wait < 2) return;
      h.tap(plan[1]); plan = null; moves++; wait = 0; return;
    }
    if (wait < 2) return;
    if (s.sel >= 0) h.tap(s.sel);                             // something left lifted: put it back first
    const m = h.nextMove() || anyMove(h, s);
    if (!m) return;
    plan = m; h.tap(m[0]); wait = 0;
  }, 200);
})();
