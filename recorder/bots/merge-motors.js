// Merge Motors (slide-and-merge puzzle): plays the classic board like a careful player. It keeps the
// biggest rides packed into one corner in a snake order and looks one move plus one new tile ahead
// before each slide. Unlock cards and story scenes show for a moment, then it drives on; after a
// traffic jam it starts a fresh trip. Uses the game's test hook window.MergeMotors.
(() => {
  let moves = 0, games = 0, wait = 0;
  const H = () => window.MergeMotors;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || (!!s.dialog && s.dialog !== 'unlock') || s.over; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `game ${games}, score ${s.score}, ${moves} moves, ${s.dialog || s.screen}`; },
  };
  // snake weights: the top-left corner holds the biggest tile, the rest falls away row by row
  const snake = n => { const w = []; let k = n * n; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) w[r * n + (r % 2 ? n - 1 - c : c)] = Math.pow(4, k--); return w; };
  const value = (v, n, W) => { let s = 0, e = 0; for (let i = 0; i < v.length; i++) { s += v[i] * W[i]; if (!v[i]) e++; } return s * (1 + e * 0.15); };
  function pick(h, s) {
    const L = h.logic, n = s.n, g = [].concat(...h.grid()), W = snake(n);
    let best = -1, bestV = -Infinity;
    for (let d = 0; d < 4; d++) {
      const r = L.moveGrid(g, n, d); if (!r.moved) continue;
      const empty = []; r.vals.forEach((x, i) => { if (!x) empty.push(i); });
      let v = 0;
      for (const i of empty) {                                 // a new 2 can land in any free cell: average them
        const t = r.vals.slice(); t[i] = 2;
        let m = -Infinity;
        for (let d2 = 0; d2 < 4; d2++) { const r2 = L.moveGrid(t, n, d2); if (r2.moved) m = Math.max(m, value(r2.vals, n, W)); }
        v += m === -Infinity ? value(t, n, W) * 0.2 : m;
      }
      v = empty.length ? v / empty.length : value(r.vals, n, W);
      if (d === 3 || d === 1) v *= 0.7;                        // prefer left / up, like a corner player
      if (v > bestV) { bestV = v; best = d; }
    }
    return best;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; wait++;
    if (s.screen !== 'play') { if (wait > 3) { wait = 0; games++; h.start('classic'); h.endTutorial(); } return; }
    if (s.cine) { if (wait > 10) h.skipCine(); return; }
    if (s.tutorial) h.endTutorial();
    if (s.dialog) {
      if (wait < 6) return;                                    // let each card show for a moment
      wait = 0;
      if (s.dialog === 'win') act('keep');
      else if (s.dialog === 'over') { games++; act('restart'); }
      else h.closeDialogs();
      return;
    }
    if (s.over) return;
    wait = 0;
    const d = pick(h, s);
    if (d >= 0 && h.move(d)) moves++;
  }, 330);
})();
