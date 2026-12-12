// Monkey Boing (endless jumper): picks the highest platform it can still reach on each bounce (springs preferred,
// crumbling ones avoided), steers toward it, throws bananas at crows, nets and aunties above, and starts a new
// climb after a fall. Uses the game's test hook window.BandarJump for screens; the run object (platforms, monkey)
// is picked up the first time the game looks up its own 'avoidX' field.
(() => {
  let G = null, dirNow = 0, runs = 0;
  Object.defineProperty(Object.prototype, 'avoidX', {
    configurable: true,
    get() { if (this && this.plats && this.mon) G = this; return undefined; },
    set(v) { Object.defineProperty(this, 'avoidX', { value: v, writable: true, configurable: true, enumerable: true }); if (this.plats) G = this; },
  });
  const H = () => window.BandarJump;
  const WW = 360, GRAV = 1450, MAXVX = 330;
  const wdx = (a, b) => { let d = a - b; if (d > WW / 2) d -= WW; else if (d < -WW / 2) d += WW; return d; };
  const kev = (type, key) => window.dispatchEvent(new KeyboardEvent(type, { key, code: key === ' ' ? 'Space' : key, bubbles: true }));
  const steer = d => { if (d === dirNow) return; if (dirNow) kev('keyup', dirNow < 0 ? 'ArrowLeft' : 'ArrowRight'); if (d) kev('keydown', d < 0 ? 'ArrowLeft' : 'ArrowRight'); dirNow = d; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.phase === 'over'; },
    note: () => { const s = H() && H().state; return s ? `run ${runs}, ${s.m} m, best ${s.best}` : 'loading'; },
  };
  function tick() {
    requestAnimationFrame(tick);
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play' || s.dialog) {
      steer(0);
      if (s.dialog === 'revive' || s.dialog === 'over' || s.screen !== 'play') { h.closeDialogs(); runs++; h.start(false); }
      else h.closeDialogs();
      return;
    }
    if (s.tut) h.endTutorial();
    if (!G || G.phase !== 'play') { steer(0); return; }
    const m = G.mon;
    if (m.boost) { steer(0); return; }
    // the highest platform still reachable on this bounce
    const vy = m.vy, apex = m.y + (vy > 0 ? vy * vy / (2 * GRAV) : 0), tUp = vy > 0 ? vy / GRAV : 0;
    let best = null, bestScore = -1e9;
    for (const p of G.plats) {
      if (p.state !== 0 || p.k === 'break') continue;
      if (p.y > apex - 8 || (vy <= 0 && p.y > m.y)) continue;
      const tFall = vy > 0 ? tUp + Math.sqrt(2 * (apex - p.y) / GRAV) : (Math.sqrt(vy * vy + 2 * GRAV * (m.y - p.y)) + vy) / GRAV;
      const dx = Math.abs(wdx(p.x + p.w / 2, m.x)) - p.w / 2;
      if (dx > MAXVX * tFall * 0.8) continue;
      const score = p.y + (p.k === 'spring' ? 260 : 0) + (p.k === 'vanish' ? -60 : 0) - dx * 0.15;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (best) {
      const dx = wdx(best.x + best.w / 2, m.x), stop = m.vx * Math.abs(m.vx) / (2 * 1600);
      const err = dx - stop, dead = Math.max(6, best.w / 2 - 14);
      steer(err > dead ? 1 : err < -dead ? -1 : 0);
    } else steer(0);
    // something nasty above: throw a banana (the game aims it)
    if (G.throwCD <= 0 && G.haz.some(z => z.on && !z.dead && !z.torn && !z.gone && z.k !== 'hole' && (z.y || z.hy || 0) - m.y > -10 && (z.y || z.hy || 0) - m.y < 360)) {
      kev('keydown', ' '); kev('keyup', ' ');
    }
  }
  requestAnimationFrame(tick);
})();
