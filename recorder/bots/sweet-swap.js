// Sweet Swap (match-3): picks one of the best swaps the game itself can see, like a decent player,
// and goes from level to level. Uses the game's own test hook window.SweetSwap (state, start, moves, swap).
(() => {
  let swaps = 0;
  const H = () => window.SweetSwap;
  const btn = a => document.querySelector(`#card [data-a="${a}"]`);
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.modal; },
    note: () => { const s = H() && H().state; return s ? `level ${s.level + 1}, score ${s.score}, ${swaps} swaps` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.modal) {                                   // intro / win / lose / daily / pause cards: press the main button
      const b = ['go', 'next', 'retry', 'claim', 'resume'].map(btn).find(Boolean);
      if (b) b.click();
      return;
    }
    if (s.screen !== 'play') { h.start(Math.max(0, s.level || 0)); return; }
    if (s.phase !== 'idle' || s.over) return;
    const t = h.tutMove;
    if (t) { if (h.swap(t.r, t.c, t.r2, t.c2)) swaps++; return; }   // first-time tutorial wants one exact move
    const opts = h.moves();
    if (!opts.length) return;
    opts.sort((a, b) => b.val - a.val);
    const m = opts[Math.floor(Math.random() * Math.min(3, opts.length))];   // one of the best three: looks human
    if (h.swap(m.r, m.c, m.r2, m.c2)) swaps++;
  }, 700);
})();
