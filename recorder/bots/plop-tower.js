// Plop Tower (spin the tower so the bouncing ball drops through the gaps): turns the tower smoothly so the next
// gap comes under the ball, going the way round that avoids red pieces, then takes the next level or a new run.
// Uses the game's test hook window.__lattu (G = game state, P = save, act = menu buttons, rotate).
(() => {
  const L = () => window.__lattu;
  const TAU = Math.PI * 2, wrap = a => ((a % TAU) + TAU) % TAU;
  let last = 0, wait = 0, started = false;
  const dlgOn = () => { const d = document.getElementById('dlg'); return !!(d && d.classList.contains('on')); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const l = L(), G = l && l.G; return !G || !started || G.demo || dlgOn(); },
    note: () => { const G = L() && L().G; return G ? `level ${G.level}, ${G.state}, score ${G.score}, ring ${G.next}/${G.total}` : 'loading'; },
  };
  // kind of piece at a local angle of a ring (0 normal, 1 red, -1 gap)
  const kindAt = (G, r, a) => {
    for (const m of r.movers) { const p = m.c + m.amp * Math.sin(G.t * m.f + m.p); if (Math.abs(wrap(a - p + Math.PI) - Math.PI) < m.w / 2 + 0.03) return 1; }
    for (const s of r.segs) if (a >= s.a0 && a < s.a1) return s.kind;
    return -1;
  };
  const redOnPath = (G, r, a0, d) => {           // turning by d sweeps the ball's local angle from a0 to a0 - d
    for (let i = 1; i <= 12; i++) if (kindAt(G, r, wrap(a0 - d * i / 12)) === 1) return true;
    return false;
  };
  const tick = () => {
    requestAnimationFrame(tick);
    const t = performance.now(), dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const l = L(); if (!l || !l.G) return;
    const G = l.G, P = l.P;
    if (dlgOn()) {                                // level clear -> next level, game over -> play again
      if ((wait += dt) < 0.7) return;
      wait = 0;
      const b = ['next', 'again'].map(a => document.querySelector(`#card [data-act="${a}"]`)).find(Boolean);
      l.act(b ? b.dataset.act : 'back');
      return;
    }
    if (!started || G.demo) {
      P.tut = true; P.mode = 'tower'; P.lvl.tower = Math.max(P.lvl.tower, 3);
      l.act('play'); started = true; return;
    }
    if (G.state !== 'play') return;
    const r = G.rings[G.next];
    if (!r || r.kind === 'finish') return;
    const gap = r.kind === 'boss' || !r.gaps.length ? Math.PI / 2 : r.gaps[0];
    const a0 = wrap(Math.PI / 2 - G.rot - r.off);
    let d = wrap(a0 - gap); if (d > Math.PI) d -= TAU;      // shortest turn that puts the gap under the ball
    if (Math.abs(d) > 0.4 && redOnPath(G, r, a0, d)) {        // red that way: go the long way round if it is clean
      const alt = d > 0 ? d - TAU : d + TAU;
      if (!redOnPath(G, r, a0, alt)) d = alt;
    }
    const step = Math.max(-4.2 * dt, Math.min(4.2 * dt, d));
    if (Math.abs(step) > 1e-4) l.rotate(step);
  };
  requestAnimationFrame(tick);
})();
