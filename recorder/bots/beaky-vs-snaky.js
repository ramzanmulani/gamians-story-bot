// Beaky vs Snaky (kingfisher): flies to flowers and sips them, dives on fish near the surface, and backs off from
// snakes that are losing patience, coiling hidden snakes and diving hawks. Goes level to level; restarts after game over.
// The game keeps its state private, so before its script runs we add one line to it that exposes a read handle
// (window.__bvs); the bot then steers the game's own pointer target, like a mouse would.
(() => {
  const HOOK = 'window.__bvs={G,pointer,startDive,spotPos,get bird(){return bird},get W(){return W},get H(){return H}};';
  new MutationObserver((ms, mo) => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.tagName === 'SCRIPT' && !n.src && n.textContent.includes('function resetBird')) {
        n.textContent = n.textContent.replace(/requestAnimationFrame\(frame\);\s*\}\)\(\);\s*$/, `requestAnimationFrame(frame);${HOOK}})();`);
        mo.disconnect();
      }
    }
  }).observe(document, { childList: true, subtree: true });

  let overAt = 0, dives = 0;
  const V = () => window.__bvs;
  const d = (a, b, x, y) => Math.hypot(a - x, b - y);
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const v = V(); return !v || v.G.state !== 'play'; },
    note: () => { const v = V(); return v ? `level ${v.G.level}, score ${v.G.score}, lives ${v.G.lives}, ${dives} dives` : 'loading'; },
  };
  setInterval(() => {
    const v = V(); if (!v) return;
    const { G, pointer } = v, b = v.bird, W = v.W, H = v.H;
    if (G.state === 'paused') { document.getElementById('resumeBtn').click(); return; }
    if (G.state !== 'play') {                         // start card or game over: play again after a beat
      if (!overAt) overAt = performance.now();
      if (G.state === 'menu' || performance.now() - overAt > 1800) { document.getElementById(G.state === 'menu' ? 'startBtn' : 'againBtn').click(); overAt = 0; }
      return;
    }
    overAt = 0;
    if (b.dead || b.dive) return;
    const river = 0.79 * H, c = G.cfg;
    const reach = s => (s.cobra ? 215 : 165) + 25;
    // snakes that are about to strike: stay out of their reach
    const danger = G.snakes.filter(s => s.state !== 'moving' && s.spot &&
      (s.state === 'coil' || s.state === 'strike' || (s.state === 'hidden' && s.patience > c.patience * 0.55)));
    const unsafe = (x, y) => danger.some(s => { const p = v.spotPos(s.spot); return d(x, y, p.x, p.y) < reach(s); });
    let tx = null, ty = null;
    const near = danger.find(s => { const p = v.spotPos(s.spot); return d(b.x, b.y, p.x, p.y) < reach(s) + 30; });
    if (near) {                                       // flee straight away from it
      const p = v.spotPos(near.spot), L = d(b.x, b.y, p.x, p.y) || 1;
      tx = b.x + (b.x - p.x) / L * 220; ty = b.y + (b.y - p.y) / L * 220;
    }
    const pr = G.predator;
    if (!near && pr && (pr.state === 'lock' || pr.state === 'dive')) {   // hawk locked on: slide sideways
      const side = b.x < W / 2 ? 1 : -1;
      tx = b.x + side * 200; ty = Math.min(b.y, river - 120);
    }
    if (tx === null) {
      const needFish = G.lvlM < (c.goalFish || 0) || G.energy < 45 || c.ch === 'fishrush';
      const fish = G.fish.filter(f => f.state === 'swim' && f.depth < 0.4 && f.tdepth < 0.5)
        .map(f => ({ f, x: f.nx * W + f.dir * f.speed * 0.4 })).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
      const flowers = G.flowers.filter(f => f.state === 'open' && !unsafe(f.hnx * W, f.hny * H))
        .sort((p, q) => (d(b.x, b.y, p.hnx * W, p.hny * H) - (p.golden ? 150 : 0)) - (d(b.x, b.y, q.hnx * W, q.hny * H) - (q.golden ? 150 : 0)));
      if (fish && (needFish || !flowers.length)) {
        tx = fish.x; ty = river - 230;
        if (Math.abs(fish.x - b.x) < 28 && b.y < river - 150 && !unsafe(b.x, river - 40)) { v.startDive(); dives++; return; }
      } else if (flowers.length) {
        const f = flowers[0]; tx = f.hnx * W - 18 * b.face; ty = f.hny * H + 4;
      } else {                                        // nothing safe to sip: wait above a fish for it to rise
        const any = G.fish.filter(f => f.state === 'swim').sort((p, q) => Math.abs(p.nx * W - b.x) - Math.abs(q.nx * W - b.x))[0];
        tx = any ? any.nx * W + any.dir * any.speed * 0.4 : W * 0.5; ty = river - 230;
      }
    }
    pointer.x = Math.max(30, Math.min(W - 30, tx)); pointer.y = Math.max(40, Math.min(river - 20, ty));
    pointer.active = true; G.usingKeys = false;
  }, 60);
})();
