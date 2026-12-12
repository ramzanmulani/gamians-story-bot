// Granny vs the Bugs (lane defence): grabs every sugar cube, builds a row of chai kettles for income,
// answers each bug lane with a shooter, adds rolling-pin walls and snap traps in front of bugs, throws the
// slipper at bugs that get close, fires the masala power when the board is busy, and goes level to level.
// The slow opening of each level (only kettles and the first lonely ant) is played fast-forward and marked
// as menu time, so the reel starts with a built-up kitchen and a real bug wave.
// Uses the game's test hook window.__KS (G, newGame, placeGadget, update) plus taps on the canvas.
(() => {
  const K = () => window.__KS;
  const GX = 150, CW = 84, W = 960, H = 640, WARM = 65;          // WARM: seconds of game time to fast-forward
  const SHOOT = ['toaster', 'ice', 'chilli', 'cooker'];
  const COST = { kettle: [50, 7.5], chilli: [100, 7.5], belan: [50, 22], trap: [25, 22], toaster: [150, 8], cooker: [125, 10], ice: [175, 8] };
  let overT = 0, placed = 0, slips = 0, lastCd = 99;
  const tapAt = (x, y) => {                            // tap in game coordinates
    const cv = document.getElementById('game'); if (!cv) return;
    const r = cv.getBoundingClientRect(), o = { clientX: r.left + x / W * r.width, clientY: r.top + y / H * r.height, bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 };
    cv.dispatchEvent(new PointerEvent('pointerdown', o)); window.dispatchEvent(new PointerEvent('pointerup', o));
  };
  const keyp = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const k = K(), G = k && k.G; return !k || k.screen !== 'play' || !G || !!G.over || G.paused || G.time < WARM; },
    note: () => { const k = K(), G = k && k.G; return G ? `level ${G.li + 1}, kills ${G.kills}, sugar ${G.sugar}, lives ${G.lives}, ${placed} gadgets, ${slips} slippers` : 'loading'; },
  };
  // one decision, like a player glancing at the board: returns after at most one placement
  function think(k, G, live) {
    for (const c of G.cubes) if (c.st !== 'fly') { c.st = 'fly'; c.ft = 0; c.fx = c.x; c.fy = c.y; }   // sweep up sugar
    const bugs = G.bugs.filter(b => !b.dying && b.hp > 0);
    const free = (r, c) => !G.grid[r][c] && !(G.blocked || []).some(([a, b]) => a === r && b === c);
    const card = n => COST[n] && G.cards.find(c => c.k === n && c.cd <= 0 && G.sugar >= COST[n][0]);
    const put = (n, r, c) => {
      const cd = card(n); if (!cd || !free(r, c)) return false;
      G.sugar -= COST[n][0]; cd.cd = COST[n][1]; k.placeGadget(n, r, c); placed++; return true;
    };
    const inRow = (r, set) => G.gadgets.filter(g => g.row === r && set.includes(g.k)).length;
    const shooter = () => SHOOT.find(n => card(n));
    const kettles = G.gadgets.filter(g => g.k === 'kettle').length;
    const order = [2, 1, 3, 0, 4];
    // 1) a lane with bugs and no shooter gets one now
    for (const r of order) if (bugs.some(b => b.row === r) && !inRow(r, SHOOT)) {
      const n = shooter(); if (n) for (let c = 1; c < 4; c++) if (put(n, r, c)) return;
    }
    // 2) income: one kettle per lane
    if (kettles < 5) { for (const r of order) if (put('kettle', r, 0)) return; }
    // 3) walls and traps in front of the bugs that are coming
    if (kettles >= 4) for (const b of bugs) {
      const col = Math.floor((b.x - GX) / CW);
      if (col >= 6 && col <= 8 && put('trap', b.row, Math.max(4, col - 1))) return;
      if (col >= 6 && !inRow(b.row, ['belan']) && put('belan', b.row, 5)) return;
    }
    // 4) stack more shooters, busiest lanes first, then a second row of kettles
    const lanes = order.slice().sort((a, b) => bugs.filter(x => x.row === b).length - bugs.filter(x => x.row === a).length);
    for (const max of [1, 2, 3])
      for (const r of lanes) if (inRow(r, SHOOT) < max) { const n = shooter(); if (n) for (let c = 1; c <= 4; c++) if (put(n, r, c)) return; }
    if (kettles < 8 && G.sugar > 250) for (const r of [1, 2, 3]) if (put('kettle', r, 1)) return;
    if (!live) return;
    // 5) slipper on the closest bug, masala when it is full and the board is busy
    const near = bugs.filter(b => !b.fly && b.x < GX + CW * 4).sort((a, b) => a.x - b.x)[0];
    if (near && G.chappalCd <= 0) { keyp('c'); tapAt(near.x, near.y - 20); return; }
    if (G.masala >= 100 && bugs.length >= 4) keyp('m');
  }
  setInterval(() => {
    const k = K(); if (!k) return;
    const G = k.G;
    if (k.screen !== 'play' || !G) { k.newGame(4); overT = 0; return; }   // start on a level with the full early toolkit
    if (G.paused) { G.paused = false; return; }
    if (G.over) {                                      // short look at the result, then next level or a retry
      overT += 0.4; if (overT > 2.4) { overT = 0; k.newGame(G.over === 'win' ? Math.min(G.li + 1, 9) : G.li); }
      return;
    }
    if (G.time < WARM) {                               // fast-forward the quiet opening, still deciding every half second
      for (let i = 0; i < 200 && G.time < WARM && !G.over; i++) { k.update(0.05); if (i % 10 === 0) think(k, G, false); }
      return;
    }
    if (G.chappalCd > lastCd + 5) slips++;
    lastCd = G.chappalCd;
    G.speed = 2;                                      // the game's own x2 button keeps the board busy
    think(k, G, true);
  }, 400);
})();
