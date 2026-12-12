// Ghat Dash Rally (3D escape race): starts the escape mode and hands the wheel to the game's own driver, which
// follows the road, slows for bends, dodges goons and punches the ones riding alongside. If the ride gets stuck it
// puts itself back on the road; after the finish card it races again. Uses the game's own hook window.__GD.
(() => {
  let runs = 0, doneAt = 0, slowFor = 0;
  const D = () => window.__GD;
  const $ = id => document.getElementById(id);
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const d = D(); return !d || !['play', 'count'].includes(d.G.state) || d.G.paused; },
    note: () => { const d = D(); return d ? `${d.G.mode}, run ${runs}, state ${d.G.state}, takedowns ${d.G.kos}, lives ${d.G.lives}, t ${Math.round(d.G.t)}` : 'loading'; },
  };
  setInterval(() => {
    const d = D(); if (!d) return;
    const G = d.G;
    if (G.paused) { $('resume').click(); return; }
    if (G.state === 'menu') {                        // wait for the rides to load, then start an escape
      if ($('go').disabled) return;
      d.setMode('gang'); $('go').click(); runs++; return;
    }
    if (G.state === 'done') {                        // finish card: a short look, then race again
      if (!doneAt) doneAt = performance.now();
      if (performance.now() - doneAt > 2200) { $('again').click(); runs++; doneAt = 0; }
      return;
    }
    doneAt = 0;
    G.auto = true;                                   // the game's own driver takes over (count-down and race)
    if (G.state === 'play' && d.car.spd < 1.5) {
      slowFor += 0.25;
      if (slowFor > 2.5) { window.__demoQ.push(['key', 'KeyR', 'press']); slowFor = 0; }   // stuck: back on the road
    } else slowFor = 0;
  }, 250);
})();
