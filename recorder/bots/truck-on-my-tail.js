// Truck On My Tail (3D chase: a truck hunts your car through traffic): plays endless runs. Picks the lane with
// the longest clear road, grabs pickups and ramps, swerves out of the truck's lane when it honks and charges,
// burns nitro on clear stretches, drops traps when the truck is close behind, and races again after a crush.
// The game keeps its state private, so the bot adds a tiny read-only hook line to the game script before it runs
// (in the recorder's browser only) and steers like a finger dragged on the screen.
(() => {
  const SIG = 'function newGame(';
  const HOOK = 'window.__tomt={get G(){return G},get state(){return state},trap(){useTrap()},endless(){startEndless()}};';
  new MutationObserver((recs, obs) => {             // patch the inline game script before the browser runs it
    for (const s of document.querySelectorAll('script:not([src])')) {
      if (s.__seen) continue; s.__seen = true;
      const t = s.textContent;
      if (t.includes(SIG) && t.includes('"use strict";')) { s.textContent = t.replace('"use strict";', '"use strict";' + HOOK); obs.disconnect(); return; }
    }
  }).observe(document, { childList: true, subtree: true });

  const LANES = [-5.25, -1.75, 1.75, 5.25], RAIL = 7.7;
  let lane = 2, down = false, wait = 0, trapT = 0, runs = 0;
  const T = () => window.__tomt;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = T(); return !h || h.state !== 'play'; },
    note: () => { const h = T(), g = h && h.G; return g ? `${h.state}, ${Math.round(g.p.y)} m, hearts ${g.p.hearts}, truck gap ${Math.round(g.truck.gap)}, runs ${runs}` : 'loading'; },
  };
  const finger = (type, x) => {
    const cv = document.getElementById('cv'); if (!cv) return;
    const cx = innerWidth * (0.5 + x / (2 * (RAIL - 0.6)));
    cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', clientX: cx, clientY: innerHeight * 0.7, bubbles: true }));
  };
  const laneScore = (g, i, cur) => {
    const p = g.p, tr = g.truck, x = LANES[i];
    let clear = 120;
    for (const c of g.traffic) if (!c.dead && Math.abs(c.x - x) < 2 && c.y > p.y - 3) clear = Math.min(clear, c.y - c.l / 2 - p.y);
    for (const s of g.statics) if ((s.k === 'cone' || s.k === 'rock') && Math.abs(s.x - x) < 2 && s.y > p.y - 2) clear = Math.min(clear, s.y - p.y);
    let v = clear;
    for (const s of g.statics) if (s.k === 'ramp' && Math.abs(s.x - x) < 1.5 && s.y > p.y && s.y - p.y < clear) v += 25;   // ramps = big jumps
    for (const it of g.items) if (Math.abs(it.x - x) < 1.5 && it.y > p.y && it.y - p.y < Math.min(70, clear)) v += 18;
    for (const r of g.rocks) if (Math.abs(r.tx - x) < 2.2) v -= 80;
    if (!tr.dead && tr.state !== 'cruise' && Math.abs(tr.x - x) < 2.8) v -= 90;     // honk = it is about to charge this lane
    const a = Math.min(i, cur), b = Math.max(i, cur);                           // a car right beside us blocks the move
    for (let j = a; j <= b; j++) if (j !== cur) for (const c of g.traffic) if (!c.dead && Math.abs(c.x - LANES[j]) < 2 && Math.abs(c.y - p.y) < c.l / 2 + 3.5) v -= 120;
    return v - Math.abs(i - cur) * 4;
  };
  setInterval(() => {
    const h = T(); if (!h || !h.G) return;
    const g = h.G, st = h.state;
    if (st !== 'play') {
      if (down) { finger('pointerup', 0); down = false; }
      if ((wait += 100) < 700) return;
      wait = 0;
      const again = document.getElementById('againBtn');
      if (st === 'over' && again) again.click(); else h.endless();
      runs++;
      return;
    }
    if (g.intro > 0 || g.crushed) return;
    const p = g.p;
    const cur = Math.max(0, Math.min(3, Math.round((p.x + 5.25) / 3.5)));   // the lane we are in now
    const sc = [0, 1, 2, 3].map(i => laneScore(g, i, cur));
    let best = lane;
    for (let i = 0; i < 4; i++) if (sc[i] > sc[best] + 6) best = i;
    lane = best;
    finger(down ? 'pointermove' : 'pointerdown', LANES[lane]); down = true;
    g.nitroHeld = sc[lane] > 60 && p.nitro > 8;        // nitro only with open road ahead
    const tr = g.truck;
    if ((trapT -= 100) <= 0 && !tr.dead && tr.gap < 22 && Math.abs(tr.x - p.x) < 2.2) { h.trap(); trapT = 2500; }
  }, 100);
})();
