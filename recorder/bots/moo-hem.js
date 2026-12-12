// Moo-Hem (3D bull rampage): picks the juiciest thing nearby (more points, closer, more in front), holds the
// throttle and steers smoothly toward it, charges when lined up, ground-pounds crowds, goes into rage when the
// meter is full and backs off walls it gets stuck on. Starts and restarts by itself.
// The game is a module script, so it reads window.__game and plays with held key events.
(() => {
  let runs = 0, stuckT = 0, backT = 0, slamT = 0, t = 0;
  const held = {};
  const G = () => window.__game;
  const $ = id => document.getElementById(id);
  const ev = (type, k) => dispatchEvent(new KeyboardEvent(type, { key: k, code: k === ' ' ? 'Space' : k.length === 1 ? 'Key' + k.toUpperCase() : k + 'Left' }));
  const hold = (k, on) => { if (!!held[k] !== on) { held[k] = on; ev(on ? 'keydown' : 'keyup', k); } };
  const tap = k => { ev('keydown', k); ev('keyup', k); };
  const release = () => ['w', 's', 'a', 'd', 'Shift'].forEach(k => hold(k, false));
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const g = G(); return !g || g.state !== 'play'; },
    note: () => { const g = G(); return g ? `run ${runs}, level ${g.level + 1}, score ${g.score}, hp ${Math.round(g.bull.hp)}` : 'loading'; },
  };
  setInterval(() => {
    const g = G(); if (!g) return;
    t += 100;
    if (g.state !== 'play') {
      release();
      if ($('howto') && $('howto').style.display === 'flex') { $('gotit').click(); return; }
      if (t % 2000 < 100) { const b = [$('again'), $('play')].find(e => e && e.offsetParent); if (b) { runs++; b.click(); } }
      return;
    }
    const b = g.bull, x = b.pos.x, z = b.pos.z;
    // stuck against a wall: reverse for a moment while turning, then go again
    stuckT = Math.abs(b.speed) < 3 && held.w ? stuckT + 100 : 0;
    if (stuckT > 600) { backT = 700; stuckT = 0; }
    if (backT > 0) { backT -= 100; hold('w', false); hold('Shift', false); hold('s', true); hold('a', true); hold('d', false); return; }
    hold('s', false);
    let best = null, bs = -1;
    for (const p of g.props) {
      if (p.state !== 'idle' || p.type === 'cop' || !p.pos) continue;
      const dx = p.pos.x - x, dz = p.pos.z - z, d = Math.hypot(dx, dz);
      const v = (p.val || 10) / (d + 6) * (1.6 - Math.abs(wrap(Math.atan2(dx, dz) - b.yaw)) / Math.PI);
      if (v > bs) { bs = v; best = { dx, dz, d }; }
    }
    if (!best) { hold('w', true); hold('a', true); hold('d', false); return; }
    const diff = wrap(Math.atan2(best.dx, best.dz) - b.yaw);
    hold('w', true);
    hold('a', diff > 0.12); hold('d', diff < -0.12);
    hold('Shift', Math.abs(diff) < 0.35 && best.d < 40 && b.stam > 0.3);
    tap('e');                                                  // rage, the moment the meter is full
    // a crowd close by: jump and slam down on it
    slamT -= 100;
    const crowd = g.props.filter(p => p.state === 'idle' && p.pos && Math.hypot(p.pos.x - x, p.pos.z - z) < 10).length;
    if (crowd >= 4 && slamT <= 0 && b.ground) { tap(' '); slamT = 4000; setTimeout(() => tap(' '), 350); }
  }, 100);
})();
