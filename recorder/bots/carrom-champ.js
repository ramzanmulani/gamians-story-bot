// Carrom Champ: plays vs the computer like a person. Each turn it asks the game's own shot planner for a good
// shot, slides the striker there with the mouse, pulls back to aim and lets go. While coins roll and while the
// computer plays, it slowly turns the 3D table view (drag on the side), which snaps back for the next aim.
// Uses the game's hook window.CarromChamp (state, start, aiShot, toScreen, g3, shoot). Rematches after a result.
(() => {
  try {                                               // skip the first-time tutorial in this fresh browser
    const k = 'carromChamp.v1', d = JSON.parse(localStorage.getItem(k) || '{}');
    if (!d.tut) localStorage.setItem(k, JSON.stringify(Object.assign(d, { tut: true, level: 'medium' })));
  } catch (e) { /* storage blocked: the tutorial just shows */ }
  const H = () => window.CarromChamp;
  let busy = false, overT = 0, shots = 0, turnNo = -1, look = null, t = 0;
  const Q = a => window.__demoQ.push(a);
  const later = (ms, f) => setTimeout(f, ms);
    const ptr = (type, x, y) => { const c = document.getElementById('cv'); if (c) c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 })); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return !s.active || s.over || !!s.screen; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `${s.phase}, my shots ${shots}, pocketed ${s.players.map(p => p.pocketed).join('-')}`; },
  };
  function drag(pts, stepMs, done) {                  // press, glide through the points one frame apart, release
    Q(['down', pts[0][0], pts[0][1]]);
    pts.slice(1).forEach((p, i) => later((i + 1) * stepMs, () => Q(['move', p[0], p[1]])));
    later(pts.length * stepMs + 60, () => { const p = pts[pts.length - 1]; Q(['up', p[0], p[1]]); done && later(120, done); });
  }
  function myTurn(h, s) {
    busy = true;
    const plan = h.aiShot('pro'), y = s.striker.y, sx = s.striker.x;
    const aimNow = () => {                            // press ahead of the striker, pull straight back, release
      const c = Math.cos(plan.ang), n = Math.sin(plan.ang), x0 = h.state.striker.x;
      const ax = x0 + c * 150, ay = y + n * 150, pull = Math.max(0.08, plan.p) * 330, pts = [];
      for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(h.toScreen(ax - c * pull * k, ay - n * pull * k)); }
      for (let i = 0; i < 8; i++) pts.push(pts[pts.length - 1]);   // hold the aim a moment so it shows
      drag(pts, 33, () => later(500, () => {            // if the drag did not fire, take the same shot directly
        const st = h.state; if (st.phase === 'place' && st.turn === 0) h.shoot(plan.x, plan.ang, plan.p);
        shots++; busy = false;
      }));
    };
    if (Math.abs(plan.x - sx) < 6) { later(300, aimNow); return; }
    const pts = [];                                   // slide the striker along the base line first
    for (let i = 0; i <= 12; i++) pts.push(h.toScreen(sx + (plan.x - sx) * i / 12, y));
    drag(pts, 33, () => later(250, aimNow));
  }
  function camera(h, s) {                             // slow orbit of the table while it is not our aim
    const g = h.g3(); if (!g.on) return;
    const want = s.active && !s.over && !(s.phase === 'place' && s.turn === 0) && !busy;
    if (!want) { if (look) { ptr('pointerup', look.x, look.y); look = null; } return; }
    if (!look) { if (s.phase === 'replay') return; look = { x: innerWidth - 60, y: innerHeight * 0.45 }; ptr('pointerdown', look.x, look.y); return; }
    t += 1 / 30;
    const yaw = 0.6 * Math.sin(t * 0.45), tilt = 0.22 + 0.12 * Math.sin(t * 0.31);
    const dx = Math.max(-4, Math.min(4, -(yaw - g.uYaw) / 0.008)), dy = Math.max(-4, Math.min(4, (tilt - g.uTilt) / 0.005));
    look.x += dx; look.y += dy; ptr('pointermove', look.x, look.y);
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    camera(h, s);
    if (busy) return;
    if (!s.active) { h.start({ mode: 'classic', opp: 'cpu', level: 'medium' }); return; }
    if (s.over) { overT = overT || performance.now(); if (performance.now() - overT > 3000) { overT = 0; h.start({ mode: 'classic', opp: 'cpu', level: 'medium', first: 0 }); } return; }
    const g = h.g3(), settled = !g.on || (!g.snap && !g.looking && Math.abs(g.uYaw) < 0.02 && Math.abs(g.uTilt) < 0.02);
    if (s.phase === 'place' && s.turn === 0 && !s.paused && s.turnNo !== turnNo && settled) {
      turnNo = s.turnNo; busy = true;
      later(300, () => { try { myTurn(h, h.state); } catch (e) { busy = false; } });
    }
  }, 1000 / 30);
})();
