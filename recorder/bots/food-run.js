// Food Run (side runner): jumps cones, peels, potholes and crates at the right moment, slides under laundry lines,
// jumps for healthy snacks, coins and power-ups up high, hops over junk food, and starts a new run after a game over.
// Reads the game's test hook window.FoodRun; presses keys like a player.
(() => {
  const H = () => window.FoodRun;
  const key = code => window.dispatchEvent(new KeyboardEvent('keydown', { key: code === 'Space' ? ' ' : code, code, bubbles: true }));
  const click = id => { const b = document.getElementById(id); if (b && !b.closest('[hidden]')) b.click(); };
  let lastX = null, lastT = 0, spd = 310, runs = 0;
  const GOOD = { apple: 1, banana: 1, water: 1, nimbu: 1 };
  window.__demo = {
    ownsStart: true,
    inMenu: () => !H() || H().state !== 'play',
    note: () => H() ? `run ${runs}, ${Math.round(H().dist)} m, coins ${H().P.coins}` : 'loading',
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    if (h.state === 'menu') { runs++; click('playBtn'); lastX = null; return; }
    if (h.state === 'paused') { click('resumeBtn'); return; }
    if (h.state === 'over') { const b = document.getElementById('againBtn'); if (b && !b.closest('[hidden]')) { runs++; b.click(); lastX = null; } return; }
    if (h.state !== 'play') return;
    const now = performance.now(), wx = h.worldX;
    if (lastX !== null && now > lastT) spd = spd * 0.7 + 0.3 * Math.max(100, (wx - lastX) / ((now - lastT) / 1000));
    lastX = wx; lastT = now;
    const P = h.P, air = 1200 * Math.min(1.15, Math.max(0.72, Math.sqrt(100 / P.weight))) / 1900;   // time in the air
    // the next obstacle still in front of the hero
    const next = h.obstacles.filter(o => !o.hit && o.x + o.w > wx - 10).sort((a, b) => a.x - b.x)[0];
    if (next) {
      const tCenter = (next.x + next.w / 2 - wx) / spd;
      if (next.type === 'line') {
        if (P.ground && (next.x - wx - 40) / spd < 0.12) key('ArrowDown');
        return;
      }
      if (P.ground && tCenter < air * 0.5 + 0.02 && tCenter > 0) { key('Space'); return; }
      if (tCenter < air + 0.25) return;            // obstacle soon: do not waste the jump
    }
    if (!P.ground) return;
    // a treat or a power-up up high, or junk on the road: hop at the right time
    const want = [...h.foods.filter(f => !f.eaten && (GOOD[f.type] ? f.y > 100 : f.y < 60)),
      ...h.pows.filter(p => !p.taken && p.y > 100), ...h.coins.filter(c => !c.taken && c.y > 90)];
    for (const f of want) {
      const t = (f.x - wx) / spd;
      if (t > air * 0.35 && t < air * 0.5 + 0.03) { key('Space'); return; }
    }
  }, 16);
})();
