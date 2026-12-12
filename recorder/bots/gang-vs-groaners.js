// Gang vs Groaners (runner shooter): steers the gang smoothly into the better gate of each pair (more fighters,
// multipliers, weapon unlocks), keeps away from saws and falling hoardings, lets the gang shoot the hordes and the
// boss, and goes on to the next level after a win (or retries after a loss).
// Uses the game's test hook window.TVZ (state, start, steer, skipTut, dbgLevel = the level's fixed layout).
(() => {
  let L = null, Ln = -1, x = 0, endAt = 0, wins = 0;
  const H = () => window.TVZ;
  const value = (g, c) => g.t === 'num' ? c + g.val : g.t === 'mul' ? c * g.val : g.t === 'div' ? c / g.val
    : g.t === 'wep' ? c * 1.6 : c * 1.2;                     // weapon and fire-rate gates are worth a detour
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `level ${s.level}, gang ${s.count}, kills ${s.kills}, wins ${wins}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, now = performance.now();
    if (s.screen !== 'play' || s.dialog) {                     // menu, win, game over: next level / try again
      if (s.dialog === 'win' && !endAt) wins++;
      if (!endAt) endAt = now;
      if (s.screen !== 'play' || now - endAt > 1600) { endAt = 0; h.start(); }
      return;
    }
    endAt = 0;
    if (s.tut >= 0) h.skipTut();
    if (Ln !== s.level) { L = h.dbgLevel(s.level); Ln = s.level; }
    let tx = null;
    for (const g of L.gates) {                                 // the next gate pair ahead: aim at the better side
      if (g.z < s.sZ + 1 || g.z > s.sZ + 40) continue;
      const o = g.pair;
      tx = !o || value(g, s.count) >= value(o, s.count) ? (g.x0 + g.x1) / 2 : (o.x0 + o.x1) / 2;
      break;
    }
    if (tx === null) tx = Math.sin(now / 1400) * 1.2;          // open road: drift gently across the middle
    for (const o of L.obs) {                                   // saws and hoardings just ahead: other side
      if (o.z < s.sZ - 1 || o.z > s.sZ + 14) continue;
      if (o.k === 'saw' && Math.abs(o.bx - tx) < 2.6) tx = o.bx > 0 ? -3 : 3;
      if (o.k === 'hoard') tx = o.x0 < 0 ? 3 : -3;
    }
    x += Math.max(-0.45, Math.min(0.45, tx - x));               // a steady, human-speed swing to the target
    h.steer(x);
  }, 50);
})();
