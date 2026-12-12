// Brains Not Today (top-down zombie survival): walks out of the base, hunts zombies, aims and shoots them,
// backs off when they get close, and loots houses and cars for ammo. Uses the game's hook window.__BNT.
(() => {
  const H = () => window.__BNT;
  const K = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const skip = new Map();                             // zombies we could not reach (behind a house): ignore a while
  let lureT = 0, endT = 0, side = 1, lastX = 0, lastZ = 0, stuck = 0, detour = 0, dAng = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || !h.G.ready || h.G.state !== 'play'; },
    note: () => { const h = H(); return h && h.P ? `day ${h.G.day}, kills ${h.G.kills}, ammo ${h.res.ammo}, hp ${Math.round(h.P.hp)}` : 'loading'; },
  };
  function steer(h, dx, dz) {                         // hold the movement keys for a direction (camera looks north)
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    h.keys.KeyD = dx > 0.38; h.keys.KeyA = dx < -0.38; h.keys.KeyS = dz > 0.38; h.keys.KeyW = dz < -0.38;
  }
  function aim(h, x, z) {                             // put the mouse over a ground point
    const v = new THREE.Vector3(x, 1, z).project(h.camera);
    h.mouse.x = (v.x + 1) / 2 * innerWidth; h.mouse.y = (1 - v.y) / 2 * innerHeight;
  }
  setInterval(() => {
    const h = H(); if (!h || !h.G.ready) return;
    const G = h.G, P = h.P;
    if (G.state === 'menu') { h.startGame(); return; }
    if (G.state === 'end') { if (!endT) endT = performance.now(); if (performance.now() - endT > 1500) { endT = 0; h.startGame(); } return; }
    if (G.state !== 'play' || !P) return;
    if (P.search) { K.forEach(k => h.keys[k] = false); h.mouse.down = false; return; }
    const now = performance.now();
    const alive = h.zombies.filter(z => !z.dead && !(skip.get(z) > now));
    const dist = o => Math.hypot(o.x - P.x, o.z - P.z);
    alive.sort((a, b) => dist(a) - dist(b));
    const z = alive[0], dz = z ? dist(z) : 1e9;
    if (Math.hypot(P.x - lastX, P.z - lastZ) < 0.05 && (h.keys.KeyW || h.keys.KeyA || h.keys.KeyS || h.keys.KeyD)) stuck++; else stuck = 0;
    lastX = P.x; lastZ = P.z;
    if (stuck > 4) { detour = 8; dAng = Math.random() * Math.PI * 2; stuck = 0; if (z && dz >= 15) skip.set(z, now + 6000); }
    // keep the streets busy: a new zombie shambles in from just off screen (moved again if it lands in a house)
    if (alive.filter(o => dist(o) < 26).length < 4 && (lureT -= 0.1) <= 0) {
      lureT = 1.6; const n = h.zombies.length; h.spawnZombie(false);
      if (h.zombies.length > n) { const nz = h.zombies[n], a = Math.random() * Math.PI * 2; nz.x = Math.max(-90, Math.min(90, P.x + Math.sin(a) * 23)); nz.z = Math.max(-90, Math.min(90, P.z + Math.cos(a) * 23)); nz.mesh.position.set(nz.x, 0, nz.z); nz.seen = { x: nz.x, z: nz.z, t: now }; }
    }
    for (const o of alive) if (o.seen && now - o.seen.t > 2500) {   // has not moved since it arrived: try another spot
      if (Math.hypot(o.x - o.seen.x, o.z - o.seen.z) < 0.3) { const a = Math.random() * Math.PI * 2; o.x = Math.max(-90, Math.min(90, P.x + Math.sin(a) * 23)); o.z = Math.max(-90, Math.min(90, P.z + Math.cos(a) * 23)); o.mesh.position.set(o.x, 0, o.z); o.seen = { x: o.x, z: o.z, t: now }; }
      else o.seen = null;
    }
    if (z && dz < 15 && h.res.ammo > 0) {             // fight: aim at the nearest zombie and keep a safe gap
      aim(h, z.x, z.z); h.mouse.down = true;
      const ax = (z.x - P.x) / dz, az = (z.z - P.z) / dz;
      if (Math.random() < 0.02) side = -side;
      if (dz < 6) steer(h, -ax + az * side * 0.6, -az - ax * side * 0.6);
      else if (dz > 11) steer(h, ax, az);
      else steer(h, az * side, -ax * side);           // strafe while shooting
    } else {
      h.mouse.down = false;
      const crates = h.crates.filter(c => !c.empty).sort((a, b) => dist(a) - dist(b));
      const car = crates.find(c => c.kind === 'car');
      const goal = h.res.ammo < 25 ? (car || crates[0]) : (z && dz < 45 ? z : crates[0]);
      if (!goal) { K.forEach(k => h.keys[k] = false); return; }
      if (goal !== z && dist(goal) < 1.8) { K.forEach(k => h.keys[k] = false); h.use(); return; }   // search it
      let gx = goal.x - P.x, gz = goal.z - P.z;
      if (detour > 0) { detour--; gx = Math.sin(dAng); gz = Math.cos(dAng); }
      steer(h, gx, gz); aim(h, P.x + gx / (Math.hypot(gx, gz) || 1) * 5, P.z + gz / (Math.hypot(gx, gz) || 1) * 5);
    }
    if (detour > 0 && z && dz < 15) detour--;
  }, 100);
})();
