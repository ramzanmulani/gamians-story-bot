// Honk Hop (hop across roads, rails and rivers): looks a little ahead at traffic and floating platforms,
// hops forward whenever the landing spot stays clear, steps sideways around blocks, and restarts after a crash.
// Uses the game's own test hook window.HonkHop (state, start, player, hop, canMove, danger, platAt, rowType).
(() => {
  const H = () => window.HonkHop;
  const PL = 4;
  let overAt = 0, hops = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || (h.state !== 'play' && h.state !== 'dead'); },
    note: () => { const h = H(); return h ? `${h.state}, row ${h.score()}, ${hops} hops` : 'loading'; },
  };
  // is a cell safe to stand on for the next `span` seconds (starting `t0` seconds from now)?
  const safeAt = (h, x, r, t0, span, m = 0.3) => {
    const type = h.rowType(r);
    if (!type) return false;
    if (type === 'river') {
      const p = h.platAt(x, r, t0);
      if (!p || Math.abs(p.x - x) > p.len / 2 - m) return false;   // land well inside the platform, not on its edge
      return Math.abs(x + p.vx * span) < PL - 0.2;               // and do not ride it off the edge of the screen
    }
    if (type === 'rail') span = Math.max(span, 1.3);   // never linger on tracks: a train comes fast
    for (let t = t0; t <= t0 + span + 1e-6; t += 0.1) if (h.danger(x, r, t)) return false;
    return true;
  };
  const target = (h, p, d) => {
    const dx = d === 'l' ? -1 : d === 'r' ? 1 : 0, dr = d === 'f' ? 1 : d === 'b' ? -1 : 0;
    const r = p.row + dr, type = h.rowType(r);
    let x = (p.riding ? p.x : p.gx) + dx;
    if (type !== 'river') { x = Math.round(x); if (!dx) x = Math.max(-PL, Math.min(PL, x)); }
    return { x, r };
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const st = h.state;
    if (st === 'menu') { h.start(); return; }
    if (st === 'pause') { h.resume(); return; }
    if (st === 'over') { if (!overAt) overAt = performance.now(); if (performance.now() - overAt > 600) { overAt = 0; h.start(); } return; }
    if (st !== 'play') return;
    const p = h.player();
    if (!p.alive || p.hopping) return;
    const T = h.hopTime;
    const here = p.riding ? Math.abs(p.x + p.rideVx * 1.2) < PL - 0.3 : safeAt(h, p.gx, p.row, 0, 0.45);
    const options = m => { const out = [];
    for (const d of ['f', 'l', 'r', 'b']) {
      const { x, r } = target(h, p, d);
      if (!h.canMove(x, r) || !safeAt(h, x, r, T, 0.45, m)) continue;
      let v = d === 'f' ? 10 : d === 'b' ? -4 : 1;
      if (d === 'l' || d === 'r') {                 // a side step is worth it if it opens the way forward
        const f = { x: Math.round(x), r: r + 1 };
        if (h.rowType(f.r) !== 'river' && h.canMove(f.x, f.r)) v += 2;
        v -= Math.abs(x) * 0.6;                     // drift back toward the middle of the road
      }
      if (p.riding && d !== 'f' && d !== 'b' && Math.sign(x - p.x) === -Math.sign(p.rideVx)) v += 2.5;   // walk upstream on a log
      out.push({ d, v });
    }
    return out.sort((a, b) => b.v - a.v); };
    let opts = options(0.3);
    if (here) {                                     // safe where we stand: only forward, or a useful side step
      const best = opts[0];
      if (!best) return;
      const fwdBlocked = !h.canMove(target(h, p, 'f').x, p.row + 1);
      const upstream = p.riding && best.v > 2 && Math.abs(p.x) > 1.5;
      if (best.d === 'f' || upstream || (fwdBlocked && best.v > 1.5 && Math.random() < 0.3) || p.idle > 3.5) { h.hop(best.d); hops++; }
      return;
    }
    if (!opts.length) opts = options(0.05);          // in danger: take the best escape there is, even a tight one
    const best = opts[0];
    if (best) { h.hop(best.d); hops++; }
    else if (h.rowType(p.row) === 'rail' && h.canMove(target(h, p, 'f').x, p.row + 1)) { h.hop('f'); hops++; }  // dash off the tracks
  }, 60);
})();
