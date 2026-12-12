// Pressure Pilot (side-scrolling jetpack run): presses Play, then every frame tries a set of short
// "hold the jet for a while, then let go" plans over the next ~0.8 s with the game's own physics, scores each
// for zapper bars, missiles and laser beams (and coins), and holds or releases the jet like the best plan says.
// After a crash it skips the revive / spin cards and runs again. Reads state through the test hook window.__JJ.
(() => {
  const H = () => window.__JJ;
  const DT = 1 / 60, STEPS = 48, HERO = [[0, -12, 11], [0, 10, 11]], ZR = 7;
  let holding = false, cardT = 0;
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  const setHold = on => { holding = on; const G = H().G; if (on && !G.hold) G.press = true; G.hold = on; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const G = h.G; return h.S.screen !== 'play' || !G || G.dead || document.getElementById('dlg').classList.contains('on'); },
    note: () => { const h = H(); const G = h && h.G; return G ? `${h.S.screen}, ${Math.round(G.dist || 0)} m, coins ${G.coinsRun}, mode ${G.p.mode}${G.p.veh ? ' ' + G.p.veh.type : ''}` : 'loading'; },
  };
  // score one plan: hold the jet for the first `k` steps (or let go first when `inv`)
  function score(G, L, k, inv) {
    const p = G.p, px0 = G.x + L.px, FH = L.FH, veh = p.veh && p.veh.type;
    let y = p.y, vy = p.vy, s = 0;
    for (let i = 1; i <= STEPS; i++) {
      const hold = inv ? i > k : i <= k, t = i * DT, px = px0 + G.speed * t;
      if (veh === 'carpet') vy += ((hold ? -300 : 200) - vy) * Math.min(1, DT * 5);
      else { if (hold) vy -= (veh === 'auto' ? 2900 : 3700) * DT; vy += (veh === 'auto' ? 1700 : 1900) * DT; vy = Math.max(-560, Math.min(720, vy)); }
      y += vy * DT;
      if (y - 31 < 0) { y = 31; vy = Math.max(0, vy); } if (y + 25 > FH) { y = FH - 25; vy = Math.min(0, vy); }
      const w = 1 - i / (STEPS + 8);                        // near dangers count more
      for (const z of G.zaps) {
        if (z.dead || Math.max(z.ax, z.bx) < px - 60 || Math.min(z.ax, z.bx) > px + 60) continue;
        let ang = z.ang, zy = z.y; if (z.mode === 'rot') ang += z.av * t; else if (z.mode === 'move') zy = z.y0 + Math.sin((G.t + t) * z.sp + z.ph) * z.amp;
        const hx = Math.cos(ang) * z.len / 2, hy = Math.sin(ang) * z.len / 2;
        for (const c of HERO) { const d = segD(px + c[0], y + c[1], z.x - hx, zy - hy, z.x + hx, zy + hy) - c[2] - ZR;
          if (d < 0) return -1e5 * w - i; if (d < 30) s -= (30 - d) * 4 * w; }
      }
      for (const m of G.missiles) {
        const mx = m.st === 'fly' ? m.x - 520 * t : G.x + L.viewW + 40 - 520 * Math.max(0, t - (m.st === 'lock' ? 0.5 - m.t : 9));
        if (Math.abs(mx - px) < 40) { const d = Math.abs(m.y - y); if (d < 40) return -1e5 * w - i; if (d < 80) s -= (80 - d) * 3 * w; }
        else if (m.st !== 'fly') { const d = Math.abs(m.y - y); if (d < 50) s -= (50 - d) * 0.6 * w; }   // move off the warning line early
      }
      const Lz = G.laser;
      if (Lz && Lz.waves[Lz.w]) { const wv = Lz.waves[Lz.w], tt = Lz.t + t, firing = Lz.st === 'fire' ? tt < 1.1 : tt > 1.4;
        if (firing) { const ys = wv.kind === 'sweep' ? [wv.a, wv.b, (wv.a + wv.b) / 2] : wv.ys;
          for (const ly of ys) { const d = Math.abs(y - ly) - 32; if (d < 0) return -1e5 * w - i; if (d < 30) s -= (30 - d) * 3 * w; } } }
      for (const c of G.coins) if (!c.m && Math.abs(c.x - px) < 14 && Math.abs(c.y - y) < 22) s += 25 * w;
      s -= Math.abs(y - FH * 0.42) * 0.02;                  // like to fly mid-air, room both ways
    }
    return s;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const G = h.G, S = h.S, dlg = document.getElementById('dlg');
    if (dlg && dlg.classList.contains('on')) {             // revive / spin / results / pause cards
      if ((cardT += DT) < 0.5) return; cardT = 0;
      const b = ['again', 'revNo', 'spin', 'resume', 'play', 'close', 'ok', 'back'].map(a => dlg.querySelector(`[data-act="${a}"]:not([disabled])`)).find(Boolean)
        || dlg.querySelector('.btn:not([disabled])');
      if (b) b.click();
      return;
    }
    cardT = 0;
    if (S.screen !== 'play' || !G) { const b = document.querySelector('[data-act="play"]'); if (b) b.click(); return; }
    const skip = document.querySelector('#tut:not(.hidden) [data-act="skipTut"]'); if (skip) skip.click();   // straight to the real run
    if (G.p.mode === 'rag' || G.dash) { setHold(false); return; }
    const L = h.layout();
    if (G.p.veh && ['bike', 'elephant', 'kite'].includes(G.p.veh.type)) {   // tap rides: tap now and then
      setHold(Math.floor(G.t * 3) % 3 === 0 && G.p.y > L.FH * 0.45); return; }
    let best = -1e9, plan = 0;
    for (let k = 0; k <= STEPS; k += 4) for (const inv of [false, true]) {
      if (inv && (k === 0 || k === STEPS)) continue;
      const sc = score(G, L, k, inv) + ((k > 0) === holding && !inv ? 15 : 0);   // a little stickiness, no jitter
      if (sc > best) { best = sc; plan = inv ? 0 : k; }
    }
    setHold(plan > 0);
  }, 1000 / 60);
})();
