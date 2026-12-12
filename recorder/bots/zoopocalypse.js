// Zoopocalypse (first-person shooter in a village): presses START MISSION, then turns toward the nearest
// infected animal it can see and fires in short bursts while strafing; with nothing in sight it walks
// (steering around huts and walls) to the current objective: slime nests to shoot, pumps / basil / shrine to
// reach. Retries or goes on after the end screen. Reads the game's own globals (P, EN, MIS, NESTS, solidAt ...)
// and sets the aim (P.yaw / P.pitch), the movement keys and the trigger.
(() => {
  let strafe = 1, strafeT = 0, stuckT = 0, lastX = 0, lastZ = 0, tick = 0, side = 1;
  const ok = () => typeof running !== 'undefined' && typeof P !== 'undefined' && typeof EN !== 'undefined' && typeof solidAt === 'function' && typeof boxes !== 'undefined';
  const menuOpen = () => { const m = document.getElementById('menu'); return !m || m.style.display !== 'none'; };
  const setKeys = (w, s, a, d) => { keys.KeyW = w; keys.KeyS = s; keys.KeyA = a; keys.KeyD = d; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const blockedAt = (x, z) => solidAt(x, P.p.y + 0.5, z) || solidAt(x, P.p.y + 1.5, z);
  // a clear line from the eye to a point (sampled every quarter metre)
  const sees = (ex, ey, ez, x, y, z) => { const d = Math.hypot(x - ex, y - ey, z - ez), n = Math.floor(d / 0.25);
    for (let i = 1; i < n - 1; i++) { const k = i / n; if (solidAt(ex + (x - ex) * k, ey + (y - ey) * k, ez + (z - ez) * k)) return false; } return true; };
  // the free heading closest to the wanted one (checks up to 3 m ahead; hut walls are thin)
  const steer = want => { for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3]) {
      const a = want + o * side, dx = -Math.sin(a), dz = -Math.cos(a);
      if (![0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 3].some(r => blockedAt(P.p.x + dx * r, P.p.z + dz * r))) return a; } return want + Math.PI; };
  // walking grid (half-metre cells) rasterised from the game's collision boxes; a breadth-first search on it
  // finds the way out of huts (the mission starts inside one) and around walls to the objective
  const CS = 0.5, HALF = 70, N = Math.round(HALF * 2 / CS);
  let grid = null, gridBoxes = -1, path = null, pathT = 0, pathGoal = '';
  const cell = (x, z) => Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / CS))) + Math.max(0, Math.min(N - 1, Math.floor((z + HALF) / CS))) * N;
  function buildGrid() {
    grid = new Uint8Array(N * N); gridBoxes = boxes.length;
    for (const b of boxes) { if (b.h < 0.6 || b.y0 > 1.6) continue;   // low kerbs and roofs do not block walking
      for (let z = Math.floor((b.z0 - 0.3 + HALF) / CS); z <= Math.floor((b.z1 + 0.3 + HALF) / CS); z++)
        for (let x = Math.floor((b.x0 - 0.3 + HALF) / CS); x <= Math.floor((b.x1 + 0.3 + HALF) / CS); x++) if (x >= 0 && z >= 0 && x < N && z < N) grid[x + z * N] = 1; }
  }
  function findPath(gx, gz) {
    if (!grid || gridBoxes !== boxes.length) buildGrid();
    const s = cell(P.p.x, P.p.z), g = cell(gx, gz), prev = new Int32Array(N * N).fill(-1), q = new Int32Array(N * N);
    let qh = 0, qt = 0, best = s, bd = 1e9; q[qt++] = s; prev[s] = s;
    while (qh < qt) { const c = q[qh++], cx = c % N, cz = (c / N) | 0, d = Math.hypot(cx - g % N, cz - ((g / N) | 0));
      if (d < bd) { bd = d; best = c; } if (c === g) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz, n = nx + nz * N;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N || prev[n] >= 0 || grid[n]) continue; prev[n] = c; q[qt++] = n; } }
    const out = []; for (let c = best; c !== s && out.length < 4000; c = prev[c]) out.push(c); return out.reverse();
  }
  // heading to the farthest path point that is still in a straight free line (smooth, not cell by cell)
  function pathHeading(g) {
    const key = Math.round(g.x) + ',' + Math.round(g.z);
    if (!path || key !== pathGoal || (pathT -= 1) <= 0) { path = findPath(g.x, g.z); pathGoal = key; pathT = 20; }
    if (!path.length) return null;
    const here = cell(P.p.x, P.p.z); const i0 = path.indexOf(here); if (i0 >= 0) path = path.slice(i0 + 1);
    for (let i = Math.min(path.length - 1, 24); i >= 0; i--) { const c = path[i], x = (c % N + 0.5) * CS - HALF, z = (((c / N) | 0) + 0.5) * CS - HALF;
      const n = Math.ceil(Math.hypot(x - P.p.x, z - P.p.z) / 0.25); let free = true;
      for (let j = 1; j < n && free; j++) if (grid[cell(P.p.x + (x - P.p.x) * j / n, P.p.z + (z - P.p.z) * j / n)]) free = false;
      if (free || i === 0) return Math.atan2(-(x - P.p.x), -(z - P.p.z)); }
    return null;
  }
  window.__demo = {
    ownsStart: true,
    inMenu: () => !ok() || !running || menuOpen(),
    note: () => ok() ? `mission ${MIS.i}, stage ${MIS.stage} ${MIS.k || ''}, st ${MIS.st}, score ${score}, kills ${kills}` : 'loading',
  };
  function goal() {
    const k = MIS.k, near = arr => arr.sort((a, b) => Math.hypot(a.x - P.p.x, a.z - P.p.z) - Math.hypot(b.x - P.p.x, b.z - P.p.z))[0];
    if (k === 'nests' && typeof NESTS !== 'undefined') { const n = near(NESTS.filter(n => n.alive).map(n => ({ x: n.pos.x, y: n.pos.y, z: n.pos.z, shoot: true }))); if (n) return n; }
    if (k === 'pumps' && typeof PUMPS !== 'undefined') { const p = PUMPS.find(p => !p.done); if (p) return { x: p.zone.x, y: 1, z: p.zone.z, stand: true }; }
    if (k === 'herbs' && typeof HERBS !== 'undefined') { const h = near(HERBS.filter(h => !h.got).map(h => ({ x: h.x, y: 1, z: h.z }))); if (h) return h; }
    if (k === 'defend' && typeof SHRINE !== 'undefined' && SHRINE) return { x: SHRINE.x, y: 1, z: SHRINE.z, stand: true };
    if (typeof VILS !== 'undefined' && k === 'rescue') { const v = near(VILS.filter(v => v.st !== 'follow' && v.st !== 'safe').map(v => ({ x: v.g.position.x, y: 1, z: v.g.position.z }))); if (v) return v; }
    return null;
  }
  setInterval(() => {
    if (!ok()) return;
    tick++;
    if (!running) {                                  // menu: start / try again / next level (needs the models loaded)
      setKeys(false, false, false, false); held = false;
      const b = document.getElementById('go');
      if (b && MIS.st !== 'done' && !/LOADING/i.test(b.textContent) && tick % 10 === 0) b.click();
      return;
    }
    if (P.dead) { held = false; setKeys(false, false, false, false); return; }
    const ex = P.p.x, ey = P.p.y + 1.6, ez = P.p.z;
    // nearest animal in clear view
    let foe = null, bd = 1e9;
    for (const e of EN) {
      if (e.dead || (e.spawnT !== undefined && e.spawnT < 1)) continue;
      const p = e.g.position, d = Math.hypot(p.x - ex, p.z - ez), y = p.y + Math.max(0.35, (e.r || 0.5) * 0.9);
      if (d < bd && d < 40 && sees(ex, ey, ez, p.x, y, p.z)) { bd = d; foe = { x: p.x, y, z: p.z }; }
    }
    // stuck against something: change the side we go around things, hop
    const moved = Math.hypot(P.p.x - lastX, P.p.z - lastZ); lastX = P.p.x; lastZ = P.p.z;
    const walking = keys.KeyW || keys.KeyA || keys.KeyD || keys.KeyS;
    stuckT = moved < 0.03 && walking ? stuckT + 1 : 0;
    keys.Space = false;
    if (stuckT > 10) { side = -side; strafe = -strafe; stuckT = 0; keys.Space = true; }
    if ((strafeT -= 1) <= 0) { strafe = -strafe; strafeT = 20 + Math.random() * 30; }
    let t = foe, shootGoal = false;
    if (!t) { const g = goal(); if (g && g.shoot && Math.hypot(g.x - ex, g.z - ez) < 26 && sees(ex, ey, ez, g.x, g.y, g.z)) { t = g; shootGoal = true; } else if (g) {
        // walk toward the objective, looking where we go
        const d = Math.hypot(g.x - ex, g.z - ez), ph = P.p.y < 0.5 ? pathHeading(g) : null, a = ph !== null ? ph : steer(Math.atan2(-(g.x - ex), -(g.z - ez)));
        P.yaw += Math.sign(wrap(a - P.yaw)) * Math.min(Math.abs(wrap(a - P.yaw)), 0.2); P.pitch += (-0.05 - P.pitch) * 0.3;
        held = false; latch = false;
        if (g.stand && d < 1.2) setKeys(false, false, false, false); else setKeys(Math.abs(wrap(a - P.yaw)) < 0.8, false, false, false);
        return;
      } }
    if (!t) { const a = steer(P.yaw + 0.03); P.yaw += wrap(a - P.yaw) * 0.2; P.pitch *= 0.8; held = false; setKeys(true, false, false, false); return; }
    // aim and fire
    const dx = t.x - ex, dz = t.z - ez, dist = Math.hypot(dx, dz);
    const err = wrap(Math.atan2(-dx, -dz) - P.yaw);
    P.yaw += Math.sign(err) * Math.min(Math.abs(err), 0.16);       // a quick hand on the mouse
    P.pitch += (Math.atan2(t.y - ey, Math.max(0.5, dist)) - P.pitch) * 0.35;
    held = Math.abs(err) < 0.09 && dist < 34 && tick % 4 !== 3;     // bursts; the release lets single-shot guns fire again
    if (!held) latch = false;
    // strafe around animals (only into free space), keep a few metres away
    const sa = P.yaw + (strafe > 0 ? -Math.PI / 2 : Math.PI / 2);
    if ([0.6, 1.2].some(r => blockedAt(P.p.x - Math.sin(sa) * r, P.p.z - Math.cos(sa) * r))) strafe = -strafe;
    if (shootGoal) setKeys(false, false, strafe < 0, strafe > 0);
    else setKeys(dist > 14 && sees(ex, ey, ez, t.x, t.y, t.z), dist < 5, strafe < 0, strafe > 0);
  }, 50);
})();
