// Choo Choo Rush (snake-like train on a grid): at every new cell it searches the shortest safe path to the
// nearest passenger or pickup (avoiding walls, water, bridge sides, cows, closed signals and its own coaches,
// and never entering a pocket too small for the train), then queues that turn. Plays the endless trip (the
// train grows long and fast: the liveliest picture); with MODE = 'level' it plays the stations in order.
// Uses the game's test hook window.ChooChooRush.
(() => {
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const MODE = 'endless';   // endless trip: the train keeps growing and speeding up, no result cards in between
  let lv = 1, decided = -1, endT = 0, runs = 0;   // station 1 is the slow tutorial: start at station 2
  const C = () => window.ChooChooRush;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const c = C(); return !c || c.screen !== 'game' || !['play', 'ready'].includes(c.state); },
    note: () => { const c = C(); if (!c) return 'loading'; const i = c.info(); return `${MODE}, ${i.state}, score ${i.score}, delivered ${i.delivered}, coaches ${i.coaches}, runs ${runs}`; },
  };
  function pick(c) {
    const G = c.grid(), h = c.head(), info = c.info(), cols = G.cols, rows = G.rows;
    const T = G.map.join('');                                   // . free  # wall  ~ water  - | bridges  x decor  o tunnel
    const step = (x, y, d) => { let nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) { if (!G.wrap || T[y * cols + x] !== 'o') return null; nx = (nx + cols) % cols; ny = (ny + rows) % rows; }
      return { x: nx, y: ny }; };
    const pass = (x, y, d) => { const t = T[y * cols + x]; return t === '.' || t === 'o' || (t === '-' && (d & 1)) || (t === '|' && !(d & 1)); };
    const exitOk = (x, y, d) => { const t = T[y * cols + x]; return t === '-' ? (d & 1) === 1 : t === '|' ? (d & 1) === 0 : true; };
    const body = c.body(), L = body.length, idx = new Int16Array(cols * rows).fill(-1), block = new Uint8Array(cols * rows), want = new Uint8Array(cols * rows);
    body.forEach((b, k) => { idx[b.y * cols + b.x] = k; });
    for (const a of c.animals()) { block[a.y * cols + a.x] = 1; if (a.moving) block[a.py * cols + a.px] = 1;
      if (a.line) for (const dd of [-1, 1]) { const p = a.line[a.idx + dd]; if (p) block[p.y * cols + p.x] = 1; } }
    for (const s of c.signals()) if (s.phase !== 'open' || s.left < 3) block[s.y * cols + s.x] = 1;
    for (const it of c.items()) if (!(it.type === 'tc' && info.coaches < 10 && (!info.goal || info.goal.type !== 'len'))) want[it.y * cols + it.x] = 1;
    const free = (x, y, d, dist) => { const i = y * cols + x; if (!pass(x, y, d) || block[i]) return false; const k = idx[i]; return !(k >= 0 && k < L - dist + info.grow + 1); };
    const area = (sx, sy) => { const seen = new Uint8Array(cols * rows), q = [sx, sy]; seen[sy * cols + sx] = 1; let n = 0;
      for (let qi = 0; qi < q.length && n < L + 6; qi += 2) { n++; const x = q[qi], y = q[qi + 1];
        for (let d = 0; d < 4; d++) { if (!exitOk(x, y, d)) continue; const s = step(x, y, d); if (!s) continue; const i = s.y * cols + s.x;
          if (seen[i] || !pass(s.x, s.y, d) || block[i] || idx[i] >= 0) continue; seen[i] = 1; q.push(s.x, s.y); } }
      return n; };
    const N = step(h.x, h.y, h.dir); if (!N || '-|'.includes(T[N.y * cols + N.x])) return -1;
    const opts = [];
    for (let d = 0; d < 4; d++) { if (d === ((h.dir + 2) & 3)) continue; const s = step(N.x, N.y, d); if (s && free(s.x, s.y, d, 2)) opts.push({ d, s, ar: area(s.x, s.y) }); }
    if (!opts.length) return -1;
    const seen = new Uint8Array(cols * rows); seen[N.y * cols + N.x] = 1;
    const q = []; for (const o of opts) { if (o.ar < Math.min(L + 4, 40)) continue; seen[o.s.y * cols + o.s.x] = 1; q.push({ x: o.s.x, y: o.s.y, e: o.d, f: o.d, dist: 2 }); }
    for (let qi = 0; qi < q.length; qi++) { const s = q[qi]; if (want[s.y * cols + s.x]) return s.f;
      for (let d = 0; d < 4; d++) { if (d === ((s.e + 2) & 3) || !exitOk(s.x, s.y, d)) continue; const n = step(s.x, s.y, d); if (!n) continue;
        const i = n.y * cols + n.x; if (seen[i] || !free(n.x, n.y, d, s.dist + 1)) continue; seen[i] = 1; q.push({ x: n.x, y: n.y, e: d, f: s.f, dist: s.dist + 1 }); } }
    opts.sort((a, b) => b.ar - a.ar || (a.d === h.dir ? -1 : 1));
    return opts[0].d;
  }
  setInterval(() => {
    const c = C(); if (!c) return;
    const st = c.state;
    if (st === 'paused') { c.resume(); return; }
    if (c.info().state === 'done') {                      // result card: next station after a win, else retry
      if (++endT > 20) { if (c.info().won) lv = Math.min(c.levels - 1, lv + 1); endT = 0; runs++; decided = -1; c.start(MODE, lv); }
      return;
    }
    if (c.screen !== 'game' || st === 'menu') { runs++; decided = -1; c.start(MODE, lv); return; }
    if (st === 'ready') { c.turn(c.head().dir); return; }
    if (st !== 'play') return;
    const h = c.head(), key = h.x * 1000 + h.y;
    if (h.t < 0.35 || decided === key) return;
    decided = key;
    const d = pick(c); if (d >= 0) c.setNext(d);
  }, 50);
})();
