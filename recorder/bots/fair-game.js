// Fair Game (fairground shooting gallery): plays the timed mode. It picks a target (golden ones and
// specials first, never the no-shoot ones), glides the sights onto it like a steady hand, and fires when
// lined up. Reloads when empty, then plays again after each result card. Reads the game's own state
// (G, hitBox, HB, findHit) and uses its test hook window.MelaShooter for start and fire.
(() => {
  let tgt = null, fireAt = 0, runs = 0, wait = 0;
  const H = () => window.MelaShooter;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  const ready = () => H() && typeof G !== 'undefined';
  window.__demo = {
    ownsStart: true,
    inMenu: () => { if (!ready() || !G) return true; const s = H().state; return s.screen !== 'play' || !!s.dialog || s.over; },
    note: () => { if (!ready() || !G) return 'loading'; const s = H().state; return `run ${runs}, score ${s.score}, hits ${s.hits}/${s.shots}, ${s.dialog || s.screen}`; },
  };
  const alive = t => t && G.tg.includes(t) && t.st === 0 && t.up >= 0.9 && !t.safe;
  function pick() {
    let best = null, bv = -Infinity;
    for (const t of G.tg) {
      if (!alive(t)) continue;
      hitBox(t);
      if (HB.x < 30 || HB.x > L.WW - 30 || HB.y < 40 || HB.y > L.counterY - 20) continue;
      const d = Math.hypot(HB.x - G.aimX, HB.y - G.aimY);
      const v = (t.gold ? 400 : 0) + (['rocket', 'ravan', 'lantern', 'star', 'kite'].includes(t.type) ? 200 : 0) - d;
      if (v > bv) { bv = v; best = t; }
    }
    return best;
  }
  setInterval(() => {
    if (!ready()) return;
    const h = H(), s = h.state; wait++;
    if (!s || s.screen !== 'play') { if (wait > 6) { wait = 0; runs++; h.skipTut(); h.start('time'); } return; }
    if (s.dialog) {
      if (wait < 30) return;                                  // let the card show for a moment
      wait = 0;
      if (s.dialog === 'revive') act('noRevive');
      else if (s.dialog === 'results') { runs++; act('again'); }
      else act(s.dialog === 'pause' ? 'resume' : 'close');
      return;
    }
    if (s.tut >= 0) h.skipTut();
    if (s.over || G.intro > 0.55) return;
    wait = 0;
    if (!alive(tgt)) { tgt = pick(); fireAt = 0; }
    if (!tgt) return;
    hitBox(tgt);
    const dx = HB.x - G.aimX, dy = HB.y - G.aimY, d = Math.hypot(dx, dy);
    const k = Math.min(1, 28 / Math.max(d, 1)) * 0.45 + 0.2;  // ease in: fast across the stall, slow on the mark
    G.aimX += dx * Math.min(1, k); G.aimY += dy * Math.min(1, k);
    if (d < 10 || (d < 26 && Math.random() < 0.04)) {         // now and then a hasty shot: a human misses sometimes
      if (!fireAt) fireAt = performance.now() + 60;
      const hit = findHit(G.aimX, G.aimY, 0);
      if (performance.now() >= fireAt && G.reload <= 0 && !(hit && hit.safe)) { h.fire(); fireAt = performance.now() + 260; }
    }
  }, 40);
})();
