// Aqua Ring Toss: plans like a player who knows the toy. Every 0.3 s it tries each choice (tilt left / none /
// right, with or without one to three quick taps on the left, right or both pumps), plays the next 2.5 s forward with a copy of the
// tank's water physics, and does the one that hooks rings soonest (and never knocks hooked rings off).
// The game keeps rings and pegs private, so the bot notes the two arrays when the game itself filters / maps
// them (read only), then presses the real keys (A/D pumps, Q/E tilt). Next level on the win card.
(() => {
  const filter = Array.prototype.filter, map = Array.prototype.map;
  let rings = null, pegs = null;
  Array.prototype.filter = function (...a) { if (this.length && this[0] && this[0].wrongAt !== undefined) rings = this; return filter.apply(this, a); };
  Array.prototype.map = function (...a) { const o = map.apply(this, a); if (o.length && o[0] && o[0].x0 !== undefined && o[0].tip !== undefined) pegs = o; return o; };
  const $ = id => document.getElementById(id);
  const key = (k, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  const W = 300, H = 400, FLOOR = H - 28, R = 20, PEG_R = 3.5, G = 230, JET = 1700, MAXT = 0.24;
  const PUMPS = [{ x: 46, aim: 0.22 }, { x: W - 46, aim: -0.22 }];
  let t = 0, tiltKey = null, tiltNow = 0, tiltWant = 0, wait = 0, nextPlan = 0, lastTap = -9;
  const tilt = d => { const k = d > 0 ? 'e' : d < 0 ? 'q' : null; tiltWant = d; if (tiltKey === k) return; if (tiltKey) key(tiltKey, false); tiltKey = k; if (k) key(k, true); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => !rings || !$('win').hidden || !$('menu').hidden,
    note: () => `level ${$('lvl').textContent}, rings ${$('cnt').textContent}` + (rings ? ' ' + rings.filter(r => r.peg < 0).map(r => Math.round(r.x) + ':' + Math.round(r.y)).join(' ') : ''),
  };
  // how good a loose ring's spot is (lower is better): high up and lined up over a peg it may go on
  const spot = (r, ps) => {
    let b = 1e9;
    for (const p of ps) if (p.c < 0 || p.c === r.c) b = Math.min(b, r.y < p.tip ? Math.abs(r.x - p.x) * 0.6 + (p.tip - r.y) * 0.08 : 30 + (r.y - p.tip) * 0.25 + Math.abs(r.x - p.x) * 0.15);
    return b;
  };
  // play the tank forward: d = tilt (-1, 0, 1), pump = pumps tapped now (none, left, right or both), taps = 1-3 quick taps
  const kick = (rs, p) => { for (const r of rs) {   // a press is a pressure wave through the tank
    const dx = r.x - p.x, dy = FLOOR - r.y, dd = Math.hypot(dx, dy) || 1, k = 110 * Math.exp(-dd / 220) * (r.peg >= 0 ? 0.4 : 1);
    r.vy -= k * (0.55 + 0.45 * dy / dd); if (r.peg < 0) r.vx += k * (dx / dd) * 0.9;
  } };
  function score(d, pump, taps) {
    const rs = rings.map(r => ({ x: r.x, y: r.y, vx: r.vx, vy: r.vy, peg: r.peg, c: r.c, rest: r.y, best: 1e9 }));
    const ps = pegs.map(p => ({ x: p.x, tip: p.tip, c: p.c }));
    const dt = 1 / 60; let tl = tiltNow, val = -taps * pump.length;
    for (const p of pump) kick(rs, p);
    for (let i = 0, tt = 0; i < 150; i++, tt += dt) {
      tl += (d * MAXT - tl) * Math.min(1, dt * 6);
      const gx = G * Math.sin(tl) * 1.6, gy = G * Math.cos(tl);
      if (i % 9 === 0 && i > 0 && i / 9 < taps) for (const p of pump) kick(rs, p);
      const ts = tt < 0.15 * taps ? tt % 0.15 : tt - 0.15 * (taps - 1);
      const pow = !pump.length ? 0 : ts < 0.1 ? 0.25 + 0.75 * Math.exp(-ts * 3.2) : 0.8 * Math.exp(-(ts - 0.1) * 14);
      for (const r of rs) {
        if (r.peg === -2) continue;
        let ax = gx, ay = gy;
        if (pow > 0.01) for (const p of pump) {
          const dy = FLOOR - r.y;
          if (dy > 0) {
            const bdx = r.x - p.x, bd = Math.hypot(bdx, dy) || 1, broad = pow * 480 * Math.exp(-bd / 150);
            ay -= broad * (0.5 + 0.5 * dy / bd); ax += broad * (bdx / bd) * 0.8;
            const lat = r.x - (p.x + dy * Math.tan(p.aim)), wid = 14 + dy * 0.32, reach = wid + R * 0.6;
            if (Math.abs(lat) < reach) { const s = pow * (1 - Math.abs(lat) / reach) * (0.3 + 0.7 * Math.max(0, 1 - dy / (H * 1.1))) * JET; ay -= s; ax += s * (Math.sin(p.aim) * 0.9 + (lat / wid) * 0.3); }
          }
        }
        if (r.peg >= 0) {                           // a hooked ring: lifted too far, it slips off
          r.vy += ay * dt; r.vy *= Math.exp(-3.2 * dt); r.y = Math.min(r.rest, r.y + r.vy * dt);
          if (r.y < ps[r.peg].tip - 3) { val -= 150; r.peg = -2; }
          continue;
        }
        const py = r.y;
        r.vx += ax * dt; r.vy += ay * dt; r.vx *= Math.exp(-2.2 * dt); r.vy *= Math.exp(-1.6 * dt);
        r.x = Math.max(R + 5, Math.min(W - R - 5, r.x + r.vx * dt)); r.y = Math.max(14, Math.min(FLOOR - 5, r.y + r.vy * dt));
        for (const p of ps) {
          const dx = r.x - p.x;
          if (Math.abs(dx) < R + PEG_R && py < p.tip && r.y >= p.tip) {
            if (Math.abs(dx) <= R - PEG_R - 1.5 && (p.c < 0 || p.c === r.c)) { val += 100 - tt * 20; r.peg = -2; break; }
            r.y = p.tip - 0.5; r.vy = -Math.abs(r.vy) * 0.25; r.vx += (Math.sign(dx) || 1) * 45;
          }
        }
        if (r.peg === -1 && i % 6 === 5) r.best = Math.min(r.best, spot(r, ps));
      }
    }
    for (const r of rs) if (r.peg === -1) val -= r.best * 0.2;   // loose rings: the best spot each one reached
    return val;
  }
  setInterval(() => {
    t += 0.05;
    tiltNow += (tiltWant * MAXT - tiltNow) * Math.min(1, 0.05 * 6);
    if (!rings || !pegs) return;
    if (!$('menu').hidden) { $('closeMenu').click(); return; }
    if (!$('win').hidden) { tilt(0); if ((wait += 0.05) > 1.5) { wait = 0; $('next').click(); } return; }
    if (t < nextPlan || !rings.some(r => r.peg < 0)) return;
    nextPlan = t + 0.3;
    let best = null;
    const opts = t - lastTap > 0.5 ? [[], [0], [1], [0, 1]] : [[]];
    for (const d of [-1, 0, 1]) for (const p of opts) for (const n of (p.length ? [1, 2, 3] : [0])) {
      const v = score(d, p.map(i => PUMPS[i]), n) + (d === tiltWant ? 2 : 0);   // small bias to keep holding: smooth, not twitchy
      if (!best || v > best.v) best = { v, d, p, n };
    }
    tilt(best.d);
    if (best.p.length) {
      for (let i = 0; i < best.n; i++) for (const j of best.p) { const k = j ? 'd' : 'a'; setTimeout(() => { key(k, true); setTimeout(() => key(k, false), 100); }, i * 150); }
      lastTap = t + 0.15 * best.n;
    }
  }, 50);
})();
