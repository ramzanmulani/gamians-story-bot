// Sky Wings (flap-and-shoot): keeps firing, lines up with the next gap (or coins, then the next enemy, when clear),
// flaps only when the fall would take it below that line, slips past enemy shots, and fires the power when it is
// charged and enemies or a boss are around. Levels follow on by themselves. Reads the game's globals (G, bird, keys).
(() => {
  let overT = 0, runs = 0;
  const ok = () => typeof G !== 'undefined' && typeof bird !== 'undefined' && typeof newRun === 'function';
  window.__demo = {
    ownsStart: true,
    inMenu: () => !ok() || G.mode !== 'play',
    note: () => ok() ? `level ${G.level}, score ${G.score}, kills ${G.kills}, runs ${runs}` : 'loading',
  };
  function gapY(p) {                                  // middle of the safe space at (or around) this obstacle
    if (p.kind === 'spin') {
      const twin = G.pillars.find(q => q !== p && q.kind === 'spin' && !q.dead && Math.abs(q.x - p.x) < 5);
      if (twin) return (p.y + twin.y) / 2;
      return p.y + (p.y > H / 2 ? -1 : 1) * (p.L + 48);
    }
    const xx = Math.max(p.x, Math.min(p.x + p.w, bird.x)), [t, b] = pAt(p, xx);
    return (t + b) / 2 + 6;
  }
  setInterval(() => {
    if (!ok()) return;
    if (G.mode === 'home') { runs++; newRun(1); return; }
    if (G.mode === 'pause') { togglePause(); return; }
    if (G.mode === 'over') { keys.fire = false; overT = overT || performance.now(); if (performance.now() - overT > 1200) { overT = 0; runs++; newRun(G.startLevel); } return; }
    if (G.mode !== 'play') { keys.fire = false; return; }
    keys.fire = true;
    const next = G.pillars.filter(p => !p.dead && (p.kind === 'spin' ? p.x + p.L : p.x + p.w) > bird.x - bird.r)
      .sort((a, b) => a.x - b.x)[0];
    const foe = G.foes.filter(e => !e.dead && e.x > bird.x + 40).sort((a, b) => a.x - b.x)[0];
    const coin = G.coins.filter(c => !c.pil && c.x > bird.x && c.x < bird.x + 300).sort((a, b) => a.x - b.x)[0];
    let ty = H * 0.45;
    if (next && next.x - bird.x < 330) ty = gapY(next);
    else if (coin) ty = coin.y;                       // grab the coins on the way
    else if (G.boss && G.boss.state === 'fight') ty = G.boss.y;
    else if (foe) ty = foe.y;
    else if (next) ty = gapY(next);
    for (const u of G.ebullets) {                     // an enemy shot heading our way: step out of its line
      if (u.life <= 0 || u.x < bird.x - 10 || u.x > bird.x + 160) continue;
      if (Math.abs(u.y - ty) < 34) ty += u.y > bird.y ? -60 : 60;
    }
    ty = Math.max(70, Math.min(H - 70, ty));
    const t = 0.11, yp = bird.y + bird.vy * t + 0.5 * G.grav * t * t;
    if (yp > ty + 10 && bird.vy > -120) flap();
    if (G.charge >= 1 && (G.foes.some(e => !e.dead) || (G.boss && G.boss.state === 'fight'))) usePower();
  }, 1000 / 60);
})();
