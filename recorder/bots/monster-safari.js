// Monster Safari (3D jeep run): drives forward with the throttle down, picks a heading that keeps it out of
// water and off cliffs, fires rockets when monsters are close, uses nitro now and then, picks an upgrade
// after each boss and starts a new run after a wreck. The roof gun aims by itself.
// The game runs inside a closure, so everything goes through its test hook window.__MS and key events.
(() => {
  let runs = 0, t = 0;
  const M = () => window.__MS;
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const st = () => { try { return M() && M().state; } catch (e) { return null; } };
  const tap = code => { dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); dispatchEvent(new KeyboardEvent('keyup', { code, key: code })); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => st() !== 'play',
    note: () => { const m = M(); if (!m || !m.J) return 'loading'; const J = m.J;
      return `${st()}, run ${runs}, ${Math.floor((J.maxZ || 0) - (J.startZ || 0))} m, hp ${Math.round(J.hp)}`; },
  };
  // how good is driving along heading a from (x, z): forward progress, minus water and steep ground ahead
  const score = (m, J, a) => {
    let s = Math.cos(a) * 3 - Math.abs(wrap(a - J.yaw)) * 0.8, h0 = m.H(J.x, J.z);
    for (let d = 6; d <= 30; d += 6) {
      const x = J.x + Math.sin(a) * d, z = J.z + Math.cos(a) * d, h = m.H(x, z);
      if (h < -0.05) s -= 8 / (d / 6);
      if (Math.abs(h - h0) > 3.5) s -= 4 / (d / 6);
      h0 = h;
    }
    return s;
  };
  setInterval(() => {
    const m = M(); if (!m || !m.J) return;
    const s = m.state, J = m.J, k = m.keys; t += 50;
    if (s === 'menu') { if (t > 600) { runs++; m.play(0); } return; }
    if (s === 'over') { if (t % 2500 < 50) { runs++; m.startGame(); } return; }
    if (s === 'upgrade') { if (t % 900 < 50) m.chooseUp(Math.floor(Math.random() * 3)); return; }
    if (s === 'pause') { tap('KeyP'); return; }
    if (s !== 'play' || J.dead) { k.KeyW = k.KeyA = k.KeyD = false; return; }
    const help = document.getElementById('ctl'); if (help && !help.hidden) tap('KeyH');   // hide the key-help box: cleaner picture
    let best = J.yaw, bs = -1e9;
    for (let a = -1.1; a <= 1.1; a += 0.1) { const v = score(m, J, a); if (v > bs) { bs = v; best = a; } }
    const d = wrap(best - J.yaw);
    k.KeyW = true; k.KeyA = d > 0.05; k.KeyD = d < -0.05;
    if (J.rocketCd <= 0 && m.mons.some(o => !o.dead && Math.hypot(o.x - J.x, o.z - J.z) < 40)) tap('Space');
    if (J.nitroCd <= 0 && Math.abs(d) < 0.15 && Math.random() < 0.02) tap('ShiftLeft');
  }, 50);
})();
