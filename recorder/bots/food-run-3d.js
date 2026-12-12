// Food Run 3D (3-lane endless runner, a dog on your heels): looks down the road, steers into the lane with
// healthy food, coins and power-ups, keeps clear of cows and rickshaws, jumps cones, crates and potholes and
// slides under washing lines. Skips junk food unless energy is low. Runs again after being caught.
// Uses the game's test hook window.FoodRun (state, P, dist, obstacles, foods, coins, pows, LANE_X).
(() => {
  let runs = 0, wait = 0, lastD = 0, lastT = 0, spd = 11, moveCD = 0;
  const F = () => window.FoodRun;
  const key = code => { const o = { code, key: code, bubbles: true };
    window.dispatchEvent(new KeyboardEvent('keydown', o)); window.dispatchEvent(new KeyboardEvent('keyup', o)); };
  const laneOf = x => x < -0.85 ? 0 : x > 0.85 ? 2 : 1;
  const GOOD = { apple: 1, banana: 1, water: 1, nimbu: 1 };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const f = F(); return !f || f.state !== 'play'; },
    note: () => { const f = F(); return f ? `run ${runs}, ${f.state}, ${Math.round(f.dist)} m, energy ${Math.round(f.P.energy)}, ${Math.round(f.P.weight)} kg` : 'loading'; },
  };
  // how good each lane looks over the next stretch of road (bigger = better)
  function laneScores(f) {
    const P = f.P, s = [0, 0, 0], near = spd * 0.9;
    for (const o of f.obstacles) {
      const dz = o.wz - f.dist; if (o.hit || dz < -1 || dz > 34) continue;
      const l = laneOf(o.x), hard = o.type === 'cow' || o.type === 'auto' || (o.type === 'crates' && P.weight > 130);
      s[l] -= (hard ? 400 : 25) * (dz < near ? 2 : 1) * (1 - dz / 40);
    }
    const hungry = P.energy < 35;
    for (const it of f.foods) { const dz = it.wz - f.dist; if (it.eaten || dz < 0 || dz > 30) continue;
      s[laneOf(it.x)] += GOOD[it.type] ? 14 : (hungry ? 6 : -10); }
    for (const c of f.coins) { const dz = c.wz - f.dist; if (!c.taken && dz > 0 && dz < 24) s[laneOf(c.x)] += 3; }
    for (const p of f.pows) { const dz = p.wz - f.dist; if (!p.taken && dz > 0 && dz < 30) s[laneOf(p.x)] += 30; }
    s[P.lane] += 4;                                       // a little loyalty to the current lane: no zig-zagging
    return s;
  }
  // is a lane free of anything solid right next to us (safe to step into now)?
  const clearNow = (f, l) => !f.obstacles.some(o => { const dz = o.wz - f.dist; return !o.hit && laneOf(o.x) === l && dz > -1.6 && dz < spd * 0.35; });
  setInterval(() => {
    const f = F(); if (!f) return;
    const now = performance.now();
    if (f.state === 'play' && now > lastT) { const v = (f.dist - lastD) / ((now - lastT) / 1000); if (v > 3 && v < 40) spd = v; }
    lastD = f.dist; lastT = now;
    wait++;
    if (f.state === 'menu') { if (wait > 10) { wait = 0; runs++; key('Space'); } return; }
    if (f.state === 'paused') { key('KeyP'); return; }
    if (f.state === 'over') { if (wait > 45) { wait = 0; runs++; const b = document.getElementById('againBtn'); if (b && !b.closest('[hidden]')) b.click(); else key('Space'); } return; }
    wait = 0;
    const P = f.P;
    // steer toward the best lane, one step at a time
    if (--moveCD <= 0) {
      const s = laneScores(f);
      let best = P.lane;
      for (const l of [0, 1, 2]) if (s[l] > s[best] + 6) best = l;
      if (best !== P.lane) {
        const step = best > P.lane ? 1 : -1;
        if (clearNow(f, P.lane + step)) { key(step > 0 ? 'ArrowRight' : 'ArrowLeft'); moveCD = 5; }
      }
    }
    // hop or duck whatever is still in our own lane
    for (const o of f.obstacles) {
      const dz = o.wz - f.dist;
      if (o.hit || laneOf(o.x) !== P.lane || Math.abs(o.x - P.x) > 1 || dz < 0) continue;
      const t = dz / spd;
      if (o.type === 'line') { if (t < 0.28 && P.slideT <= 0) key('ArrowDown'); }
      else if (P.ground && t < 0.3 && t > 0.08) key('Space');
    }
  }, 33);
})();
