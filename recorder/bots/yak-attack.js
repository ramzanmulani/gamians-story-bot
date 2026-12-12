// Yak Attack (3D chase): runs after the escaped animal along the mountain path, steers round goats, hops rocks,
// walls and rolling barrels, saves stamina and sprints when the runaway slows down (snack breaks, tired spells),
// and throws the lasso the moment it is close enough. After a catch it goes on to the next stage.
// Uses the game's test hook window.__YC (game, P, R, keys, obstacles, openBrief, go, jump, lasso, save, STAGES).
(() => {
  let wait = 0, stages = 0;
  const Y = () => window.__YC;
  const pathX = z => Math.sin(z * 0.011) * 13 + Math.sin(z * 0.029 + 1.1) * 5;   // the game's own path curve
  const el = id => document.getElementById(id);
  const vis = id => { const e = el(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const y = Y(); return !y || y.game.state !== 'play' || !!y.game.over; },
    note: () => { const y = Y(); if (!y || !y.P) return 'loading'; return `stage ${y.game.stage + 1}, ${y.game.state}, gap ${Math.round(y.R.z - y.P.z)} m, stamina ${y.P.stam.toFixed(2)}, ${stages} played`; },
  };
  setInterval(() => {
    const y = Y(); if (!y) return;
    const g = y.game, k = y.keys; wait++;
    if (g.state !== 'play') {
      k.KeyA = k.KeyD = k.KeyW = false;
      if (g.state === 'pause') { el('bResume').click(); return; }
      if (g.state === 'brief') { if (wait > 8) { wait = 0; y.go(); } return; }
      if (g.state === 'result') { if (wait > 22) { wait = 0; stages++; (vis('rsNext') ? el('rsNext') : el('rsAgain')).click(); } return; }
      if (wait > 6) { wait = 0; y.openBrief(Math.min(y.save.unlocked - 1, y.STAGES.length - 1)); }
      return;
    }
    wait = 0;
    const P = y.P, R = y.R; if (g.over) { k.KeyA = k.KeyD = k.KeyW = false; return; }
    const gap = R.z - P.z;
    // where to run: line up behind the runaway when close, else hold the middle of the path
    let tx = gap < 14 ? R.x : pathX(P.z + 6);
    for (const o of y.obstacles) {
      const dz = o.z - P.z; if (o.hit || dz < 0 || dz > 10) continue;
      const rr = (o.type === 'wall' ? o.w : o.r) + 0.6;
      if (!o.jump && Math.abs(o.x - tx) < rr + 0.4) tx = o.x + (tx >= o.x ? 1 : -1) * (rr + 0.6);   // swerve round a goat
      if (o.jump && P.onGround && Math.abs(o.x - P.x) < rr && dz < Math.max(2.2, P.spd * 0.33) && dz > 0.4) y.jump();
    }
    const c = pathX(P.z); tx = Math.max(c - 3.6, Math.min(c + 3.6, tx));
    k.KeyA = tx > P.x + 0.25;                               // steering left moves along +x in this game
    k.KeyD = tx < P.x - 0.25;
    // stamina: hang about 10 m back with a full tank (closer makes it bolt), then sprint the moment it stops
    // for a snack or tires out; during its panic burst save the stamina
    const slow = R.pause > 0 || (R.tired > 0 && gap < 15);
    if (P.stam < 0.04 || (R.panic > 0 && gap > 4)) k.KeyW = false;
    else if (slow || gap > 30 || (gap > 12.5 && P.stam > 0.55)) k.KeyW = true;
    else if (gap < 10) k.KeyW = false;
    // lasso as soon as the runaway is within reach
    if (gap > -1 && gap < 3.4 && Math.abs(R.x - P.x) < 2.2 && P.lassoCd <= 0) y.lasso();
  }, 50);
})();
