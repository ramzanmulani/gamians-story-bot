// Teer Arrow Escape (arrow puzzle): plays the 60-second rush mode, tapping only arrows whose path is clear,
// sending bombs and keys out first, so boards clear one after another with combos and no bumps.
// Reads the game's own globals (G, screen, blockDist, isLocked, X, Y, pick) and taps with real clicks.
(() => {
  let taps = 0, veilAt = 0;
  const ok = () => typeof G !== 'undefined' && typeof screen !== 'undefined' && typeof blockDist === 'function';
  const veil = () => document.getElementById('veil');
  window.__demo = {
    ownsStart: true,
    inMenu: () => !ok() || screen !== 'game' || !veil().hidden,
    note: () => ok() && G ? `${G.mode}, board ${G.boards || 0}, score ${G.score}, ${taps} taps` : 'loading',
  };
  setInterval(() => {
    if (!ok()) return;
    const v = veil();
    if (!v.hidden) {                                  // intro / time's up card: press its main button after a beat
      if (!veilAt) veilAt = performance.now();
      if (performance.now() - veilAt > 900) { const b = v.querySelector('.btn'); if (b) b.click(); veilAt = 0; }
      return;
    }
    veilAt = 0;
    if (screen !== 'game' || !G) { startGame('rush', 0); return; }
    if (G.won || G.over) return;
    const free = [];
    G.arrows.forEach((a, i) => {
      if (!a.alive || a.anim || isLocked(a)) return;
      if (a.ice || blockDist(G.n, G.occ, a.cells, i).k === 0) free.push(i);
    });
    if (!free.length) return;
    // bombs about to blow first, then keys, then the rest in a random order (looks like a person scanning)
    const rank = i => { const a = G.arrows[i]; return a.kind === 'bomb' ? a.count : a.kind === 'key' ? 20 : 30 + Math.random() * 10; };
    free.sort((p, q) => rank(p) - rank(q));
    const i = free[0], a = G.arrows[i];
    const id = a.cells[Math.floor(a.cells.length / 2)], r = Math.floor(id / G.n), c = id % G.n;
    if (pick(r, c) !== i) { act(i); taps++; return; } // crowded spot: fall back to the game's own tap action
    const rc = document.getElementById('cv').getBoundingClientRect();
    window.__demoQ.push(['click', rc.left + X(c), rc.top + Y(r)]);
    taps++;
  }, 420);
})();
