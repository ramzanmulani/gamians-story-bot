// Horde Pack (top-down horde survival, backpack fires by itself): steers with a held drag stick in smooth wide
// loops so the horde trails behind into the gunfire, runs to supply crates, jumps into any nearby car and
// ploughs through the crowd until the fuel runs out, then hops out and keeps moving. Restarts after a game over.
// Uses the game's own test hook window.__hp (G, P, nearV, toggleCar).
(() => {
  const H = () => window.__hp;
  const R = 60;
  let OX = 270, OY = 600;   // stick centre, read from the window size when the stick is pressed
  let held = false, carWas = null, th = Math.random() * 6.28, dx = 0, dz = 1, lastX = 0, lastZ = 0, stuckT = 0, avoid = 0, runs = 0;
  const Q = a => window.__demoQ.push(a);
  const clickId = id => { const e = document.getElementById(id); if (e) e.click(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); const G = h && h.G; return !G || G.attract || G.state !== 'play'; },
    note: () => { const h = H(); const G = h && h.G; return G ? `run ${runs}, time ${Math.round(G.t)}s, kills ${G.kills}, level ${G.lvl}, hp ${Math.round(h.P.hp)}${h.P.car ? ', driving' : ''}` : 'loading'; },
  };
  function release() { if (held) { Q(['up', OX + dx * R, OY + dz * R]); held = false; } }
  setInterval(() => {
    const h = H(); if (!h || !h.G) return;
    const G = h.G, P = h.P;
    if (G.attract) { release(); clickId('playBtn'); runs++; return; }
    if (G.state === 'over') { release(); clickId('againBtn'); return; }
    if (G.state === 'pause') { release(); clickId('resBtn'); return; }
    if (G.state === 'level') { const b = document.querySelector('.pick'); if (b) b.click(); return; }
    if (G.state !== 'play') return;
    if (carWas !== P.car) { release(); carWas = P.car; }   // getting in or out drops the stick: press again
    // pick a goal: a car with fuel, the supply crate, or a wide loop around the horde
    let gx = null, gz = null;
    if (P.car && P.car.fuel <= 0) { h.toggleCar(); return; }
    if (!P.car) {
      if (P.near && P.near.fuel > 3) { h.toggleCar(); return; }
      const car = h.nearV().filter(v => !v.wrecked && v.fuel > 3).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
      if (car && Math.hypot(car.x - P.x, car.z - P.z) < 14) { gx = car.x; gz = car.z; }
    }
    if (gx === null && G.crate) { gx = G.crate.x; gz = G.crate.z; }
    if (avoid > 0) { avoid--; gx = null; }
    th += (P.car ? 0.09 : 0.045);
    let tx = Math.sin(th), tz = Math.cos(th);
    if (gx !== null) { const d = Math.hypot(gx - P.x, gz - P.z) || 1; tx = (gx - P.x) / d; tz = (gz - P.z) / d; }
    // blocked by a wall or parked car: turn away
    stuckT = Math.hypot(P.x - lastX, P.z - lastZ) < (P.car ? 0.15 : 0.2) ? stuckT + 1 : 0;
    lastX = P.x; lastZ = P.z;
    if (stuckT > 8) { th += 1.6 + Math.random(); stuckT = 0; avoid = 15; tx = Math.sin(th); tz = Math.cos(th); }
    // turn the stick smoothly toward the wanted direction
    dx += (tx - dx) * 0.35; dz += (tz - dz) * 0.35;
    const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
    if (!held) { OX = innerWidth / 2; OY = innerHeight * 0.62; Q(['down', OX, OY]); held = true; }
    Q(['move', OX + dx * R, OY + dz * R]);
  }, 100);
})();
