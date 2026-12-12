// Juicy Chop (fruit slicing): plays the 90-second frenzy mode and swipes through the fruit like a quick player,
// cutting two or three at once when they fly close together and steering the blade around the firecrackers.
// Uses the game's own test hook window.JuicyChop (state, start, fruits, slice, size).
(() => {
  let swipes = 0, overAt = 0;
  const H = () => window.JuicyChop;
  // shortest distance from point p to the segment a-b
  const segDist = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l));
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
  };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.state !== 'play'; },
    note: () => { const s = H() && H().state; return s ? `${s.mode}, score ${s.score}, ${swipes} swipes` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.state !== 'play') {                         // menu or result screen: start a new frenzy round
      if (!overAt) overAt = performance.now();
      if (s.state === 'menu' || performance.now() - overAt > 1500) { h.start('mela'); overAt = 0; }
      return;
    }
    if (s.paused) { h.resume(); return; }
    if (s.ending) return;
    const { W, H: Ht } = h.size();
    const all = h.fruits();
    const bombs = all.filter(f => f.bomb);
    const fruit = all.filter(f => !f.bomb && f.y > Ht * 0.08 && f.y < Ht * 0.78);
    if (!fruit.length) return;
    // prefer fruit near the top of its arc (slow, easy to read), like a human would
    fruit.sort((a, b) => Math.abs(a.vy) - Math.abs(b.vy));
    const f = fruit[0];
    let best = null;
    for (let k = 0; k < 8; k++) {                     // try blade angles, plus lines through a second fruit
      const ang = k * Math.PI / 8 + 0.2;
      const lines = [[Math.cos(ang), Math.sin(ang), f.r * 1.9]];
      for (const g of fruit) if (g !== f) {
        const dx = g.x - f.x, dy = g.y - f.y, d = Math.hypot(dx, dy);
        if (d < W * 0.35 && k === 0) lines.push([dx / d, dy / d, d + g.r * 1.6, true]);
      }
      for (const [ux, uy, len, through] of lines) {
        const a = through ? { x: f.x - ux * f.r * 1.6, y: f.y - uy * f.r * 1.6 } : { x: f.x - ux * len, y: f.y - uy * len };
        const b = { x: f.x + ux * len, y: f.y + uy * len };
        if (bombs.some(m => segDist(m, a, b) < m.r * 2.6)) continue;
        const hits = fruit.filter(g => segDist(g, a, b) < g.r * 0.8).length;
        if (!best || hits > best.hits) best = { a, b, hits };
      }
    }
    if (!best) return;
    if (h.slice(best.a.x, best.a.y, best.b.x, best.b.y) > 0) swipes++;
  }, 190);
})();
