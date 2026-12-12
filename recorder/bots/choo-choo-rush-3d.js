// Choo Choo Rush 3D (train on a grid picks up passengers): starts a level through the test hook
// window.ChhukChhuk and, at every new cell, picks the turn with a breadth-first search to the nearest
// passenger / pickup that avoids walls, water, bridge sides, animals, red signals, its own coaches and
// dead ends. Next level after a win, retry after a crash.
(() => {
  let lv = 0, lastCell = -1, waitT = 0;
  const H = () => window.ChhukChhuk;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], OPP = d => (d + 2) & 3;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.mode === 'demo' || !['ready', 'play', 'win', 'crash'].includes(h.state); },
    note: () => { const h = H(); if (!h) return 'loading'; const i = h.info();
      return `level ${i.level + 1}, ${i.state}, score ${i.score}, delivered ${i.delivered}, coaches ${i.coaches}`; },
  };
  function choose(h) {
    const g = h.grid(), C = g.cols, R = g.rows, info = h.info(), hd = h.head(), body = h.body(), L = body.length;
    const T = (x, y) => '.#~-|xo'.indexOf(g.map[y][x]);
    const step = (x, y, d) => { let nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= C || ny >= R) { if (!g.wrap || T(x, y) !== 6) return null; nx = (nx + C) % C; ny = (ny + R) % R; }
      return { x: nx, y: ny }; };
    const pass = (x, y, d) => { const t = T(x, y); return t === 0 || t === 6 || (t === 3 && (d & 1) === 1) || (t === 4 && (d & 1) === 0); };
    const exitOk = (x, y, d) => { const t = T(x, y); return t === 3 ? (d & 1) === 1 : t === 4 ? (d & 1) === 0 : true; };
    const N = step(hd.x, hd.y, hd.dir); if (!N) return -1;
    if (T(N.x, N.y) === 3 || T(N.x, N.y) === 4) return -1;       // on a bridge the train goes straight
    const idx = new Int16Array(C * R).fill(-1); body.forEach((c, k) => { idx[c.y * C + c.x] = k; });
    const block = new Uint8Array(C * R);
    for (const a of h.animals()) { block[a.y * C + a.x] = 1; if (a.moving) block[a.py * C + a.px] = 1;
      if (a.kind === 'camel' && a.line) for (const dd of [-1, 1]) { const p = a.line[a.idx + dd]; if (p) block[p.y * C + p.x] = 1; } }
    for (const s of h.signals()) if (s.phase !== 'open' || s.left < 3) block[s.y * C + s.x] = 1;
    const want = new Uint8Array(C * R);
    for (const it of h.items()) { if (it.type === 'tc' && (info.coaches < 10 || (info.goal && info.goal.type === 'len'))) continue; want[it.y * C + it.x] = 1; }
    const free = (x, y, d, dist) => { const i = y * C + x; if (!pass(x, y, d) || block[i]) return false; const k = idx[i]; return !(k >= 0 && k < L - dist + info.grow + 1); };
    const area = (sx, sy) => { const seen = new Uint8Array(C * R), q = [sx, sy]; seen[sy * C + sx] = 1; let n = 0;
      for (let qi = 0; qi < q.length && n < L + 6; qi += 2) { n++; const x = q[qi], y = q[qi + 1];
        for (let d = 0; d < 4; d++) { if (!exitOk(x, y, d)) continue; const c = step(x, y, d); if (!c) continue; const i = c.y * C + c.x;
          if (seen[i] || !pass(c.x, c.y, d) || block[i]) continue; const k = idx[i]; if (k >= 0 && k < L - 3) continue; seen[i] = 1; q.push(c.x, c.y); } }
      return n; };
    const opts = [];
    for (let d = 0; d < 4; d++) { if (d === OPP(hd.dir)) continue; const c = step(N.x, N.y, d); if (!c || !free(c.x, c.y, d, 2)) continue; opts.push({ d, c, ar: area(c.x, c.y) }); }
    if (!opts.length) return -1;
    const seen = new Uint8Array(C * R); seen[N.y * C + N.x] = 1;
    const q = []; for (const o of opts) { if (o.ar < Math.min(L + 4, 40)) continue; seen[o.c.y * C + o.c.x] = 1; q.push({ x: o.c.x, y: o.c.y, e: o.d, f: o.d, dist: 2 }); }
    for (let qi = 0; qi < q.length; qi++) { const s = q[qi]; if (want[s.y * C + s.x]) return s.f;
      for (let d = 0; d < 4; d++) { if (d === OPP(s.e) || !exitOk(s.x, s.y, d)) continue; const c = step(s.x, s.y, d); if (!c) continue; const i = c.y * C + c.x;
        if (seen[i] || !free(c.x, c.y, d, s.dist + 1)) continue; seen[i] = 1; q.push({ x: c.x, y: c.y, e: d, f: s.f, dist: s.dist + 1 }); } }
    opts.sort((a, b) => b.ar - a.ar || (a.d === hd.dir ? -1 : 1));   // nothing reachable: the roomiest way, straight if equal
    return opts[0].d;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const st = h.state;
    if (h.mode === 'demo' || st === 'menu' || st === 'done') {   // title or result screen: (re)start
      if (st === 'done' && (waitT += 0.05) < 0.6) return;       // a short look at the result first
      waitT = 0;
      const i = h.info();
      if (st === 'done') lv = i.won ? Math.min(h.levels - 1, i.level + 1) : i.level;
      h.start('level', lv); lastCell = -1;
      return;
    }
    if (st === 'paused') { h.resume(); return; }
    const hd = h.head(); if (!hd) return;
    if (st === 'ready') { h.turn(hd.dir); return; }              // any steer press starts the run
    if (st !== 'play') return;
    const key = hd.x * 1000 + hd.y;
    if (key === lastCell || hd.t < 0.3) return;                  // decide once per cell
    lastCell = key;
    const d = choose(h);
    if (d >= 0) h.setNext(d);
  }, 40);
})();
