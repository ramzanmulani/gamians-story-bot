// Tiffin Tower (stacking): taps when the sliding box lines up with the stack, so most drops are perfect
// (streaks make the box grow again) with the odd small slice like a real player. Builds one tall tower
// and restarts if the tower ever falls. Uses the game's test hook window.TiffinTower.
(() => {
  const H = () => window.TiffinTower;
  let aim = 0, wait = 0.4, last = 0, drops = 0, prev = null;
  const pickAim = () => { aim = Math.random() < 0.85 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.screen() !== null || h.state !== 'play'; },
    note: () => { const h = H(); return h ? `height ${h.score}, perfects ${h.perfects}, ${drops} drops` : 'loading'; },
  };
  function tick(t) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    const h = H(); if (!h) return;
    if (h.state !== 'play' || h.screen() !== null) {
      if (h.G.demo || h.screen() === 'sMenu' || h.state === 'over' || h.state === 'reveal' || h.state === 'won') {
        h.tut(true);                                   // skip the first-run tutorial
        if (h.state !== 'dying') { h.start('classic', 0); wait = 0.5; pickAim(); }
      } else if (h.state === 'paused') document.getElementById('pResume').click();
      return;
    }
    if (wait > 0) { wait -= dt; return; }
    const s = h.slab(); if (!s) return;
    const err = s.delta - aim, step = s.speed * Math.max(dt, 1 / 60);
    // tap when the box is on the spot, or would pass it before the next frame (the box speeds up as it grows)
    const crossed = prev !== null && Math.sign(prev) !== Math.sign(err) && Math.abs(prev - err) < step * 1.5;
    prev = err;
    if (Math.abs(err) < Math.max(1.2, step * 0.5) || crossed) {
      h.drop(); drops++; pickAim(); prev = null; wait = 0.25 + Math.random() * 0.35;
    }
  }
  requestAnimationFrame(tick);
})();
