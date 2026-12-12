// Inkville (open-world city): starts the game, sprints to the nearest parked car, hops in and cruises the
// sketchbook streets on the game's own road route finder (window.__IV.gpsPath), keeping to its lane, slowing
// for corners and boosting on the straights, then picks a new far-off destination. Reverses out when stuck.
// Uses the game's test hook window.__IV for positions and the real keys (W/A/S/D, Shift, E) to play.
(() => {
  const V = () => window.__IV;
  const $ = id => document.getElementById(id);
  const held = new Set();
  const ev = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const hold = (code, on) => { if (on && !held.has(code)) { held.add(code); ev('keydown', code); } else if (!on && held.has(code)) { held.delete(code); ev('keyup', code); } };
  const tap = code => { ev('keydown', code); ev('keyup', code); };
  const angD = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  let path = null, k = 0, stuck = 0, backT = 0, trips = 0, wait = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const v = V(); return !v || v.G.state !== 'play' || !!v.G.paused || !!v.G.dlg; },
    note: () => { const v = V(); return v ? `${v.G.state} ${v.G.mode}, ${trips} trips, speed ${v.PC ? Math.round(Math.abs(v.PC.v) * 3.6) : 0}` : 'loading'; },
  };
  setInterval(() => {
    const v = V(); if (!v) return;
    const G = v.G, me = v.hero;
    if (G.state !== 'play') { if ((wait += 0.05) > 1 && $('go')) { wait = 0; $('go').click(); } return; }
    if (G.dlg) { v.dlgNext(); return; }
    if (G.paused) { $('resume') && $('resume').click(); return; }
    if (G.mode === 'foot') {                              // run to the nearest parked car and get in
      path = null;
      let car = null, bd = 1e9;
      for (const c of v.cars) { if (c.wreck || !c.parked) continue; const d = Math.hypot(c.x - me.x, c.z - me.z); if (d < bd) { bd = d; car = c; } }
      if (!car) return;
      const want = Math.atan2(car.x - me.x, car.z - me.z);
      v.camYaw = v.camYaw + angD(v.camYaw, want) * 0.25;  // turn the camera (and so the run direction) smoothly
      hold('KeyW', true); hold('ShiftLeft', bd > 6);
      if (bd < 3.2) { hold('KeyW', false); tap('KeyE'); }
      return;
    }
    if (G.mode !== 'car' || !v.PC) { [...held].forEach(c => hold(c, false)); return; }
    const c = v.PC;
    if (!path || k >= path.length) {                      // a new trip across town
      const P = 70, n = 8;
      let tx, tz;
      do { tx = Math.floor(Math.random() * (n + 1)) * P; tz = Math.floor(Math.random() * (n + 1)) * P; } while (Math.hypot(tx - c.x, tz - c.z) < 200);
      path = v.gpsPath(c.x, c.z, tx, tz); trips++;
      if (!path || path.length < 2) { path = null; return; }
      path.unshift([c.x, c.z]); k = 1;                     // first leg: from where the car stands to the road
    }
    if (backT > 0) { backT -= 0.05; hold('KeyW', false); hold('ShiftLeft', false); hold('KeyS', true); hold('KeyA', false); hold('KeyD', true); return; }
    // follow the route like a driver: a point 12 m ahead on the lane line (pure pursuit)
    const leg = i => { const a = path[i - 1], b = path[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, off = i > 1 ? 2.2 : 0;
      return { ax: a[0] - dz / l * off, az: a[1] + dx / l * off, ux: dx / l, uz: dz / l, l }; };
    let L = leg(k), u = (c.x - L.ax) * L.ux + (c.z - L.az) * L.uz;
    if (u > L.l - 6 && k < path.length - 1) { k++; L = leg(k); u = (c.x - L.ax) * L.ux + (c.z - L.az) * L.uz; }
    else if (u > L.l - 6) { path = null; return; }
    let look = Math.max(0, u) + 12, tx = L.ax + L.ux * Math.min(look, L.l), tz = L.az + L.uz * Math.min(look, L.l);
    if (look > L.l && k < path.length - 1) { const N2 = leg(k + 1), r = look - L.l; tx = N2.ax + N2.ux * r; tz = N2.az + N2.uz * r; }
    const diff = angD(c.h, Math.atan2(tx - c.x, tz - c.z));
    hold('KeyA', diff > 0.04); hold('KeyD', diff < -0.04);
    // speed: slow for a corner coming up, quick on the straights
    const N2 = k < path.length - 1 ? leg(k + 1) : null, turn = N2 && Math.abs(L.ux * N2.uz - L.uz * N2.ux) > 0.5, left = L.l - u;
    const want = Math.abs(diff) > 0.8 ? 7 : turn && left < 30 ? 11 : 28;
    hold('KeyW', c.v < want - 1); hold('KeyS', c.v > want + 4); hold('ShiftLeft', want > 20 && c.v > 18);
    // stuck against a wall or a car: back up a little
    stuck = Math.abs(c.v) < 1.5 && held.has('KeyW') ? stuck + 0.05 : 0;
    if (stuck > 1.5) { stuck = 0; backT = 1.2; }
  }, 50);
})();
