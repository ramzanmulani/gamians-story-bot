// Pool Rascals (8-ball vs the computer): on its turn the bot asks the game's own shot planner for a good shot,
// turns the cue onto it by dragging around the cue ball, pulls the power bar and strikes. Rematches after a result.
// Uses the game's hook window.PoolPePool; the planner gets the live table through a thin wrapper on aiThink.
(() => {
  const H = () => window.PoolPePool;
  let live = null, plan0 = null, busy = false, shots = 0, endT = 0, matchKey = '';
  const later = (ms, f) => setTimeout(f, ms);
  const ptr = (type, x, y) => { const c = document.getElementById('game');
    c.dispatchEvent(new PointerEvent(type, { pointerId: 3, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 })); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || s.over; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `${s.state}, turn ${s.turn}, my shots ${shots}, on table ${s.onTable ? s.onTable.length : 0}`; },
  };
  const wrap = setInterval(() => {                    // note the live balls and rules each time the planner runs
    if (typeof window.aiThink !== 'function' || window.aiThink.__w) return;
    plan0 = window.aiThink;
    window.aiThink = function (B, R, ...rest) { live = { B, R, key: matchKey }; return plan0.call(this, B, R, ...rest); };
    window.aiThink.__w = true; clearInterval(wrap);
  }, 50);
  function myShot(h) {
    busy = true;
    const s = h.state, key = matchKey;
    if (!live || live.key !== key || !plan0) {        // first shot of a match: let the game plan and strike in one go
      h.autoShot(3); shots++; later(400, () => { busy = false; }); return;
    }
    const d = window.runGen(plan0(live.B, live.R, 3, Math.random, 2600, 1));
    if (d.place && s.bih) { live.B[0].x = d.place.x; live.B[0].y = d.place.y; }
    const cue = h.toScreen(0), R = 100, a0 = s.aim, da = Math.atan2(Math.sin(d.ang - a0), Math.cos(d.ang - a0));
    const steps = Math.max(8, Math.min(26, Math.round(Math.abs(da) * 18)));
    const at = a => [cue.x + Math.cos(a) * R, cue.y + Math.sin(a) * R];
    let p = at(a0); ptr('pointerdown', p[0], p[1]);
    for (let i = 1; i <= steps; i++) later(i * 33, () => { const q = at(a0 + da * i / steps); ptr('pointermove', q[0], q[1]); });
    later(steps * 33 + 60, () => {
      const q = at(d.ang); ptr('pointerup', q[0], q[1]);
      const pw = h.layout().pw, x = pw.x + pw.w / 2, y0 = pw.y + 4, n = 12;   // pull the power bar down
      later(250, () => {
        ptr('pointerdown', x, y0);
        for (let i = 1; i <= n; i++) later(i * 33, () => ptr('pointermove', x, y0 + d.pow * pw.h * 0.92 * i / n));
        later(n * 33 + 250, () => {
          h.shoot(d.ang, d.pow, d.sx, d.sy); ptr('pointerup', x, y0 + d.pow * pw.h * 0.92);
          shots++; later(400, () => { busy = false; });
        });
      });
    });
  }
  // Broadcast-style camera, only in this recorder's browser: the canvas is zoomed toward the action (the rolling
  // balls, or the cue ball while aiming) and pans smoothly. Inputs use game coordinates, so aiming is unaffected.
  const cam = { x: 640, y: 360, z: 1 }; let prev = null, ct = 0;
  setInterval(() => {
    const h = H(), cv = document.getElementById('game'); if (!h || !cv) return;
    const s = h.state; ct += 1 / 30;
    let fx = innerWidth / 2, fy = innerHeight / 2, z = 1;
    if (s.screen === 'play' && !s.dialog) {
      const bs = h.balls(), mv = bs.filter(b => b.on && prev && prev[b.id] && Math.hypot(b.x - prev[b.id].x, b.y - prev[b.id].y) > 0.6);
      prev = {}; bs.forEach(b => { prev[b.id] = b; });
      const pts = (mv.length ? mv : bs.filter(b => b.on && b.id === 0)).map(b => h.toScreen(b.id));
      if (pts.length) { fx = pts.reduce((a, p) => a + p.x, 0) / pts.length; fy = pts.reduce((a, p) => a + p.y, 0) / pts.length; }
      if (!mv.length && s.state === 'aim') { fx += Math.cos(s.aim) * 120; fy += Math.sin(s.aim) * 120; }
      z = (mv.length ? 1.6 : 1.35) + 0.05 * Math.sin(ct * 0.7);
    }
    const k = 0.07; cam.x += (fx - cam.x) * k; cam.y += (fy - cam.y) * k; cam.z += (z - cam.z) * k;
    const W = innerWidth, Hh = innerHeight;
    const tx = Math.min(0, Math.max(W - W * cam.z, W / 2 - cam.x * cam.z)), ty = Math.min(0, Math.max(Hh - Hh * cam.z, Hh / 2 - cam.y * cam.z));
    cv.style.transformOrigin = '0 0'; cv.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${cam.z.toFixed(4)})`;
  }, 1000 / 30);
  setInterval(() => {
    const h = H(); if (!h || busy) return;
    const s = h.state;
    if (s.screen !== 'play' || s.over || s.dialog) {
      if (!endT) endT = performance.now();
      if (performance.now() - endT > (s.screen === 'play' ? 2500 : 300)) {
        endT = 0; h.skipTutorial(); h.closeDialogs(); h.start({ mode: 'vs', type: '8', venue: 0 }); matchKey = String(performance.now());
      }
      return;
    }
    endT = 0;
    if (s.state === 'aim' && s.turn === 0) { busy = true; later(500, () => { try { myShot(h); } catch (e) { busy = false; } }); }
  }, 100);
})();
