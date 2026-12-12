// Color Burst Blocks (8x8 block puzzle): drags each tray piece onto the board with the mouse, choosing the spot
// that clears the most lines (lamp lines first), keeps the board open and leaves room for the other pieces.
// Plays the level mode, goes to the next level after a win, retries after a loss. Hook: window.ColorBurstBlocks.
(() => {
  const H = () => window.ColorBurstBlocks;
  const Q = a => window.__demoQ.push(a);
  let busy = 0, placed = 0;
  const btn = id => { const e = document.getElementById(id); return e && e.offsetParent !== null && getComputedStyle(e).display !== 'none' ? e : null; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.scene !== 'game' || !!s.screen; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.level}, score ${s.score}, lamps ${s.diyaLit}/${s.diyaTotal}, ${placed} pieces`; },
  };
  // board after putting cells at (r,c): returns the new board and how many lines / lamps it clears
  function simulate(b, cells, r, c) {
    const nb = b.map(row => row.slice());
    for (const [dr, dc] of cells) nb[r + dr][c + dc] = 0;
    const rows = [], cols = [];
    for (let i = 0; i < 8; i++) { if (nb[i].every(v => v >= 0)) rows.push(i); if (nb.every(row => row[i] >= 0)) cols.push(i); }
    let lamps = 0;
    for (const y of rows) for (let x = 0; x < 8; x++) { if (b[y][x] === 7) lamps++; nb[y][x] = -2; }
    for (const x of cols) for (let y = 0; y < 8; y++) { if (b[y][x] === 7 && !rows.includes(y)) lamps++; nb[y][x] = -2; }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (nb[y][x] === -2) nb[y][x] = -1;
    return { nb, lines: rows.length + cols.length, lamps };
  }
  const fits = (b, cells, r, c) => cells.every(([dr, dc]) => r + dr < 8 && c + dc < 8 && b[r + dr][c + dc] < 0);
  function shape(b) {   // lower is tidier: lonely holes and ragged edges hurt
    let pen = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (b[y][x] >= 0) continue;
      const n = [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]].filter(([a, d]) => a < 0 || a > 7 || d < 0 || d > 7 || b[a][d] >= 0).length;
      pen += n === 4 ? 6 : n === 3 ? 2 : 0;
    }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) if ((b[y][x] >= 0) !== (b[y][x + 1] >= 0)) pen += 0.5;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 8; x++) if ((b[y][x] >= 0) !== (b[y + 1][x] >= 0)) pen += 0.5;
    return pen;
  }
  function choose(h) {
    const b = h.board(), ps = h.pieces();
    let best = null;
    ps.forEach((p, i) => {
      if (!p) return;
      for (let r = 0; r <= 8 - p.h; r++) for (let c = 0; c <= 8 - p.w; c++) {
        if (!h.canPlace(i, r, c)) continue;
        const s = simulate(b, p.cells, r, c);
        const others = ps.filter((q, k) => q && k !== i);
        const roomy = others.every(q => { for (let y = 0; y <= 8 - q.h; y++) for (let x = 0; x <= 8 - q.w; x++) if (fits(s.nb, q.cells, y, x)) return true; return false; });
        const v = s.lines * 50 + s.lamps * 40 - shape(s.nb) + (roomy ? 0 : -300) + p.cells.length * 0.5 + Math.random();
        if (!best || v > best.v) best = { v, i, r, c, p };
      }
    });
    return best;
  }
  function drag(h, m) {   // press on the tray slot, glide to the spot, let go
    const L = h.layout(), s = L.slots[m.i];
    const x0 = s.x + s.w / 2, y0 = s.y + s.h / 2;
    const x1 = L.bx + (m.c + m.p.w / 2) * L.cell, y1 = L.by + (m.r + m.p.h / 2) * L.cell;
    Q(['move', x0, y0]); Q(['down', x0, y0]);
    const steps = 9;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, e = t * t * (3 - 2 * t);
      setTimeout(() => Q(['move', x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - Math.sin(t * Math.PI) * 30]), k * 40);
    }
    setTimeout(() => Q(['move', x1, y1]), steps * 40 + 60);
    setTimeout(() => { Q(['up', x1, y1]); placed++; }, steps * 40 + 140);
    busy = steps * 40 + 600;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    if (busy > 0) { busy -= 100; return; }
    const s = h.state;
    if (s.scene !== 'game') { h.start('adv', Math.max(1, s.level || 1)); return; }
    if (s.screen === 'sIntro') { const b = btn('iGo'); if (b) b.click(); return; }
    if (s.screen === 'sResult') { const b = btn('rNext') || btn('rRetry'); if (b) { b.click(); busy = 300; } return; }
    if (s.screen === 'sPause') { h.resume(); return; }
    if (s.screen) { h.show(null); return; }
    if (s.over || s.won) return;
    const m = choose(h);
    if (m) drag(h, m);
  }, 100);
})();
