// Bun Voyage (side-scrolling platformer): runs right with the fire power-up, reads the level's tile map to jump
// walls, gaps and spikes, throws fireballs at whatever is ahead, grabs the flag pole and goes to the next level.
// Uses the game's hook window.GAPPU (state, start, grid, power) and plain key events.
(() => {
  const H = () => window.GAPPU;
  const SOLID = new Set([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 15]), SPIKE = 9, WATER = 8, LH = 15;
  const held = {};
  const key = (k, down) => { if (!!held[k] === down) return; held[k] = down; window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true })); };
  const release = () => Object.keys(held).forEach(k => key(k, false));
  let grid = null, gridIdx = -1, lastY = 0, lastX = 0, stuck = 0, back = 0, jumpT = 0, fireT = 0, waitT = 0, levels = 0;
  const tile = (x, y) => (x < 0 || x >= grid.W) ? 7 : (y < 0 || y >= LH) ? 0 : grid.g[y * grid.W + x];
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state(); return s.screen !== 'play' || !!s.dlg || s.state === 'intro'; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state(); return `level ${s.idx}, x ${s.x}/${s.W}, coins ${s.coins}, score ${s.score}, levels cleared ${levels}`; },
  };
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b) { b.click(); return true; } return false; };
  const DT = 1 / 30;
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state();
    if (s.screen !== 'play' && !s.dlg) { release(); if ((waitT += DT) > 0.5) { waitT = 0; h.start(1); } return; }
    if (s.dlg) {                                      // level clear: next level (skipping boss stages); death: retry
      release(); if ((waitT += DT) < 1.2) return; waitT = 0;
      if (s.dlg === 'clear') { levels++; const n = s.idx + 1; if (n % 6 === 5) h.start(n + 1); else if (!click('next')) h.start(n); }
      else if (!click('retry')) h.start(s.idx);
      return;
    }
    if (s.state !== 'play') { release(); return; }
    if (s.area !== 'main') { key('ArrowRight', true); key('x', true); return; }
    if (gridIdx !== s.idx) { grid = h.grid(s.idx); gridIdx = s.idx; }
    if (s.pow < 2) h.power(2);                       // keep the fire power-up on for the show
    const big = s.pow > 0, w = big ? 0.8 : 0.72, hh = big ? 1.72 : 0.92;
    const onGround = Math.abs(s.y - lastY) < 0.002;
    if (Math.abs(s.x - lastX) < 0.002) { if ((stuck += DT) > 1.2) { back = 0.35; stuck = 0; } } else stuck = 0;
    lastX = s.x; lastY = s.y;
    const fx = Math.floor(s.x + w + 0.5), fy = Math.floor(s.y + hh - 0.1);
    let jump = SOLID.has(tile(fx, fy)) || SOLID.has(tile(fx, fy - 1)) || tile(fx, fy + 1) === SPIKE || tile(fx + 1, fy + 1) === SPIKE;
    if (onGround) {                                   // a gap ahead (no floor under the next two columns)
      for (const cx of [fx, fx + 1]) { let pit = true; for (let y = fy + 1; y < LH; y++) { const t = tile(cx, y); if (SOLID.has(t) || t === WATER) { pit = false; break; } } if (pit) jump = true; }
    }
    if (back > 0) { back -= DT; key('ArrowRight', false); key('ArrowLeft', true); }
    else { key('ArrowLeft', false); key('ArrowRight', true); }
    if (jump && onGround && jumpT <= 0) jumpT = 0.45;
    if (jumpT > 0) { jumpT -= DT; key(' ', true); } else key(' ', false);
    fireT -= DT;                                      // tap the run button now and then: throws a fireball ahead
    if (fireT <= 0) { key('x', false); fireT = 0.7 + Math.random() * 0.4; } else key('x', true);
  }, 1000 / 30);
})();
