// Operation Kaboom (top-down 3D shooter, mission campaign): plays each mission's goal. It walks to intel,
// hostages, bombs and the exit along the enemies' own path map (round walls), holds near the radio tower when
// defending, and hunts turrets, commanders and the boss. In every fight it keeps a good distance, aims with the
// mouse at the closest threat, fires in bursts, lobs a grenade into crowds and dashes away from anyone too close.
// After the result screen it deploys on the next mission (or retries a failed one).
// Uses the game's test hook window.__toofan (G, save, state, start); input is keys + mouse events on the canvas.
(() => {
  const CELL = 40;
  let wait = 0, missions = 0, aimS = -Math.PI / 2, down = false, nadeCD = 0, wanderTo = null;
  const held = {};
  const K = () => window.__toofan;
  const cvs = () => document.getElementById('game');
  const key = (code, on) => { if (!!held[code] === on) return; held[code] = on;
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
  const tap = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
  const ptr = (type, x, y) => { const c = cvs(); if (c) c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerType: 'mouse',
    pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true })); };
  const steer = (dx, dy) => { const m = Math.hypot(dx, dy); const x = m ? dx / m : 0, y = m ? dy / m : 0;
    key('KeyA', x < -0.38); key('KeyD', x > 0.38); key('KeyW', y < -0.38); key('KeyS', y > 0.38); };
  const ang = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  // the next cell toward (tx, ty) on the shortest walk: the game keeps a distance-to-player map, so walk it backwards
  function pathTo(G, tx, ty) {
    const f = G.fieldP, cols = G.cols, cell = (x, y) => Math.max(0, Math.min(G.rows - 1, y / CELL | 0)) * cols + Math.max(0, Math.min(cols - 1, x / CELL | 0));
    let c = cell(tx, ty);
    if (!f || f[c] === 65535) return { x: tx, y: ty };
    for (let g = 0; g < 400 && f[c] > 2; g++) {
      let best = c; const cx = c % cols, cy = c / cols | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = (cy + dy) * cols + cx + dx;
        if (cx + dx >= 0 && cx + dx < cols && cy + dy >= 0 && cy + dy < G.rows && f[n] < f[best]) best = n; }
      if (best === c) break; c = best;
    }
    return { x: (c % cols + 0.5) * CELL, y: ((c / cols | 0) + 0.5) * CELL };
  }
  const open = (G, x, y) => x > 20 && y > 20 && x < G.W - 20 && y < G.H - 20 && !G.blk[Math.max(0, Math.min(G.rows - 1, y / CELL | 0)) * G.cols + Math.max(0, Math.min(G.cols - 1, x / CELL | 0))];
  // where the mission wants us to go (null = just fight)
  function goal(G) {
    const p = G.p, M = G.M, near = list => list.reduce((b, o) => (!b || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b), null);
    if (M.type === 'collect') return near(G.items.filter(i => !i.taken));
    if (M.type === 'rescue') return G.followers.length ? G.exfil : near(G.hostages.filter(h => h.state === 'captive'));
    if (M.type === 'defuse') return near(G.bombs.filter(b => !b.done));
    if (M.type === 'defend') return Math.hypot(G.tower.x - p.x, G.tower.y - p.y) > 150 ? G.tower : null;
    if (M.type === 'destroy' || M.type === 'assassinate') { const o = near(G.enemies.filter(e => e.objective && !e.dead)); return o && Math.hypot(o.x - p.x, o.y - p.y) > 320 ? o : null; }
    return null;
  }
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const k = K(); return !k || k.state !== 'play' || !k.G || k.G.over; },
    note: () => { const k = K(); const G = k && k.G; return G ? `mission ${G.mi + 1} ${G.M.type}, ${k.state}, kills ${G.kills}, hp ${Math.round(G.p.hp)}, ${G.outcome || 'on'}` : 'loading'; },
  };
  setInterval(() => {
    const k = K(); if (!k) return;
    wait++;
    if (k.state === 'pause') { document.getElementById('btnResume').click(); return; }
    if (k.state !== 'play') {
      steer(0, 0); if (down) { down = false; ptr('pointerup', innerWidth / 2, innerHeight / 2); }
      if (wait > (k.state === 'result' ? 50 : 8)) { wait = 0; missions++; k.start(Math.min(k.save.done, 9)); }
      return;
    }
    wait = 0;
    const G = k.G, p = G.p; if (!G || p.dead || G.over) { steer(0, 0); return; }
    // the closest threat (mission targets count double when near)
    let tgt = null, td = 1e9;
    for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) * (e.objective ? 0.7 : 1); if (d < td) { td = d; tgt = e; } }
    const d = tgt ? Math.hypot(tgt.x - p.x, tgt.y - p.y) : 1e9;
    // aim: nudge the mouse until the soldier's aim matches the target direction (the camera is tilted)
    const want = tgt ? Math.atan2(tgt.y + (tgt.vy || 0) * 0.08 - p.y, tgt.x + (tgt.vx || 0) * 0.08 - p.x) : Math.atan2(p.my, p.mx) || aimS;
    const err = ang(p.aim, want);
    aimS += err * 0.7;
    const mx = innerWidth / 2 + Math.cos(aimS) * 230, my = innerHeight / 2 + Math.sin(aimS) * 230;
    ptr('pointermove', mx, my);
    const fire = tgt && d < 640 && Math.abs(err) < 0.35;
    if (fire && !down) { down = true; ptr('pointerdown', mx, my); } else if (!fire && down) { down = false; ptr('pointerup', mx, my); }
    // grenade into a crowd
    if (--nadeCD <= 0 && tgt && d > 160 && d < 420 && p.nades > 0 &&
        G.enemies.filter(e => !e.dead && Math.hypot(e.x - tgt.x, e.y - tgt.y) < 110).length >= 3) { tap('KeyG'); nadeCD = 60; }
    // move: mission goal first, else keep a fighting distance (back off when close, close in when far)
    const g = goal(G);
    let vx = 0, vy = 0;
    if (tgt && d < 170) { vx = p.x - tgt.x; vy = p.y - tgt.y; const s = (G.time | 0) % 4 < 2 ? 1 : -1; vx += -vy * 0.6 * s; vy += vx * 0.6 * s; }
    else if (g) { const w = pathTo(G, g.x, g.y); vx = w.x - p.x; vy = w.y - p.y; if (Math.hypot(g.x - p.x, g.y - p.y) < 35) vx = vy = 0; }
    else if (tgt && d > 360) { const w = pathTo(G, tgt.x, tgt.y); vx = w.x - p.x; vy = w.y - p.y; }
    else if (!tgt) {
      if (!wanderTo || Math.hypot(wanderTo.x - p.x, wanderTo.y - p.y) < 60) { const c = G.free[(Math.random() * G.free.length) | 0]; wanderTo = { x: (c % G.cols + 0.5) * CELL, y: ((c / G.cols | 0) + 0.5) * CELL }; }
      const w = pathTo(G, wanderTo.x, wanderTo.y); vx = w.x - p.x; vy = w.y - p.y;
    } else { const s = (G.time | 0) % 6 < 3 ? 1 : -1; vx = -(tgt.y - p.y) * s; vy = (tgt.x - p.x) * s; }   // strafe round the target
    if ((vx || vy) && !open(G, p.x + Math.sign(vx) * 30, p.y + Math.sign(vy) * 30)) { const t = vx; vx = -vy; vy = t; }   // wall ahead: slide along it
    steer(vx, vy);
    if (tgt && d < 75 && p.dashCd <= 0) tap('Space');           // dash out of a melee
  }, 33);
})();
