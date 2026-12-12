// Brush Rush (zombie town, Hero Mode): plays each mission as the running hero. Runs to the zombie that is
// closest to a fleeing townsperson, bonks it, jumps and ground-pounds into crowds, casts a quake / freeze /
// wind power on big groups, steers around buildings, and goes on to the next mission after the bus leaves.
// Uses the game's own hook window.__BR (GAME, HERO, CH, PAINT, heroBonk, heroTop, commitStroke, startMission).
(() => {
  let mi = 0, wait = 0, powerT = 3000, side = 1, sideT = 0;
  const B = () => window.__BR;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const b = B(); return !b || b.GAME.state !== 'play'; },
    note: () => { const b = B(), g = b && b.GAME; return g ? `${g.state}, mission ${g.mi + 1}, saved ${g.saved}, lost ${g.lost}, downs ${g.st && g.st.downs}, stomps ${g.st && g.st.stomps || 0}` : 'loading'; },
  };
  const zombie = o => o.K.z && o.alive && !o.sink && !o.under && !o.yeet;
  setInterval(() => {
    const b = B(); if (!b || !b.HERO) return;
    const G = b.GAME, H = b.HERO, st = G.state;
    if (st === 'end' || st === 'boot' || st === 'loading') { H.jx = H.jy = 0; return; }
    if (st !== 'play') {                               // title / mission list / result: start (next) mission as the hero
      if ((wait += 50) < 600) return;
      wait = 0;
      if (st === 'result' && G.won) mi = Math.min(mi + 1, 9);
      b.startMission(mi, true);
      return;
    }
    const c = H.c; if (!c || H.ko > 0) { H.jx = H.jy = 0; return; }
    const zs = b.CH.filter(zombie), folks = b.CH.filter(o => !o.K.z && !o.K.hero && o.alive);
    const d = (a, o) => Math.hypot(a.x - o.x, a.z - o.z);
    let tgt = null, best = 1e9;
    for (const z of zs) {                              // the zombie most likely to grab someone, weighted by how far we must run
      let threat = 30; for (const p of folks) threat = Math.min(threat, d(z, p));
      const s = threat + d(z, c) * 0.5;
      if (s < best) { best = s; tgt = z; }
    }
    let goal = tgt;
    if (H.inside && H.inside.I && H.inside.I.door) {   // wandered indoors: head back out of the door
      const D = H.inside.I.door; goal = D.ax === 'x' ? { x: D.u, z: D.w + D.s } : { x: D.w + D.s, z: D.u };
    }
    if (!goal) { H.jx = H.jy = 0; return; }
    const dist = d(goal, c), crowd = zs.filter(z => d(z, c) < 2.6).length;
    // powers: a quake line, a freeze or a gust through the biggest nearby group, every few seconds
    powerT -= 50;
    if (powerT <= 0 && tgt && b.PAINT.v > 35 && d(tgt, c) < 9) {
      const near = zs.filter(z => d(z, tgt) < 2.5);
      if (near.length >= 3) {
        const k = ['quake', 'freeze', 'wind', 'quake'][Math.floor(Math.random() * 4)];
        const a = Math.atan2(tgt.z - c.z, tgt.x - c.x) + Math.PI / 2, pts = [];
        for (let i = -4; i <= 4; i++) pts.push({ x: tgt.x + Math.cos(a) * i * 0.35, z: tgt.z + Math.sin(a) * i * 0.35 });
        b.PAINT.v -= 30; b.commitStroke(k, pts, 0.6); powerT = 3500 + Math.random() * 2500;
      }
    }
    if (tgt && dist < 1.3) b.heroBonk();
    if (crowd >= 3 && !H.air && Math.random() < 0.08) H.wantJump = true;     // jump in ...
    if (H.air && c.y - (c.gy || 0) > 0.9 && crowd >= 2) b.heroBonk();         // ... and slam down: ground-pound
    // steer: straight at the goal, or the nearest open direction round a wall
    const a0 = Math.atan2(goal.z - c.z, goal.x - c.x);
    let a = a0;
    if ((sideT -= 50) <= 0) { side = Math.random() < 0.5 ? 1 : -1; sideT = 1500; }
    for (const off of [0, 0.5, 1, 1.5, 2.1]) {
      const ok = s => b.heroTop(c.x + Math.cos(a0 + s * off) * 0.7, c.z + Math.sin(a0 + s * off) * 0.7) <= c.y + 0.9;
      if (ok(side)) { a = a0 + side * off; break; }
      if (ok(-side)) { a = a0 - side * off; break; }
    }
    const k = dist < 0.6 ? 0.3 : 1, dx = Math.cos(a) * k, dz = Math.sin(a) * k;
    const sy = Math.sin(H.yaw), cy = Math.cos(H.yaw);
    H.jx = dx * cy - dz * sy;                          // world direction -> camera-relative stick
    H.jy = -dx * sy - dz * cy;
  }, 50);
})();
