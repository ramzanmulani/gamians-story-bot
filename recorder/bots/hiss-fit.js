// Hiss Fit (snake arena): steers with the mouse toward the richest food, cuts in front of smaller snakes to trap
// them, boosts for big drops, and checks a fan of directions so it never runs its head into another body or the wall.
// The game hides its snakes and food inside a closure, so the bot notes them as the page builds them (the snake
// list is filled with push, the food is six Float32Arrays of the food limit). Uses window.NaagArena for the rest.
(() => {
  const AR = 2600, FMAX = 4500;
  let SN = null; const food = [];
  const push0 = Array.prototype.push;
  Array.prototype.push = function (...a) {          // note the snake list once, then put push back
    const o = a[0];
    if (o && typeof o === 'object' && 'isPlayer' in o && o.qx instanceof Float32Array) { SN = this; Array.prototype.push = push0; }
    return push0.apply(this, a);
  };
  const F32 = window.Float32Array;
  window.Float32Array = new Proxy(F32, { construct(t, args, nt) {
    const arr = Reflect.construct(t, args, nt === window.Float32Array ? t : nt);
    if (args[0] === FMAX && food.length < 3) { food.push(arr); if (food.length === 3) window.Float32Array = F32; }
    return arr;
  } });
  const H = () => window.NaagArena;
  let waitT = 0, boostT = 0, prey = -1, preyT = 0, runs = 0;
  const key = (k, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  let boosting = false;
  const setBoost = b => { if (b !== boosting) { boosting = b; key(' ', b); } };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || !s.alive || s.over; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `mass ${s.mass}, peak ${s.peak}, kills ${s.kills}, rank ${s.rank}, runs ${runs}`; },
  };
  const ang = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  setInterval(() => {
    const h = H(); if (!h || !SN) return;
    const s = h.state;
    if (s.screen !== 'play' || s.over || !s.alive || s.dialog) {
      setBoost(false);
      if ((waitT += 1 / 30) > (s.screen === 'play' ? 1.6 : 0.4)) { waitT = 0; runs++; h.closeDialogs(); h.start('classic'); h.endTutorial(); h.grow(70); }
      return;
    }
    waitT = 0;
    const me = SN[0], hx = me.x[0], hy = me.y[0], L = me.r * 2 + (boosting ? 300 : 220);
    const near = [];                                  // body parts of other snakes close enough to matter
    for (const o of SN) { if (o === me || !o.alive) continue;
      for (let j = 0; j < o.n; j++) { const dx = o.x[j] - hx, dy = o.y[j] - hy; if (dx * dx + dy * dy < (L + 60) * (L + 60)) near.push(o.x[j], o.y[j], o.r); }
      for (let d = 40; d <= 200; d += 40) near.push(o.x[0] + Math.cos(o.ang) * d, o.y[0] + Math.sin(o.ang) * d, o.r * 1.6); }   // where its head is going
    const risk = a => {                               // 0 = clear; else how close the first hit is along that line
      const c = Math.cos(a), n = Math.sin(a), pr = me.r + 22;
      for (let k = 1; k <= 8; k++) { const d = L * k / 8, px = hx + c * d, py = hy + n * d;
        if (px * px + py * py > (AR - 40) * (AR - 40)) return 9 - k;
        for (let i = 0; i < near.length; i += 3) { const dx = near[i] - px, dy = near[i + 1] - py, rr = pr + near[i + 2]; if (dx * dx + dy * dy < rr * rr) return 9 - k; } }
      return 0;
    };
    // what we want: trap a smaller snake nearby, else the best food (value over distance)
    let des = me.ang, boost = false;
    if ((preyT -= 1 / 30) <= 0) prey = -1;
    if (prey < 0 && s.mass > 70) {
      let bd = 380 * 380;
      SN.forEach((o, k) => { if (o === me || !o.alive || o.mass > s.mass * 0.45) return; const dx = o.x[0] - hx, dy = o.y[0] - hy, d = dx * dx + dy * dy; if (d < bd) { bd = d; prey = k; preyT = 3; } });
    }
    if (prey >= 0 && SN[prey].alive) {                // head for a point in front of its nose so it runs into us
      const o = SN[prey], d = Math.hypot(o.x[0] - hx, o.y[0] - hy), lead = Math.min(220, d * 0.8);
      des = Math.atan2(o.y[0] + Math.sin(o.ang) * lead - hy, o.x[0] + Math.cos(o.ang) * lead - hx);
      boost = d < 320 && s.mass > 90;
    } else if (food.length === 3) {
      const [fx, fy, fv] = food; let best = -1, bs = 0;
      for (let i = 0; i < s.food; i++) { const dx = fx[i] - hx, dy = fy[i] - hy, d2 = dx * dx + dy * dy; if (d2 > 700 * 700) continue;
        const turn = Math.abs(ang(Math.atan2(dy, dx) - me.ang)), sc = fv[i] / (Math.sqrt(d2) + 40) / (1 + turn * 0.8); if (sc > bs) { bs = sc; best = i; } }
      if (best >= 0) { des = Math.atan2(fy[best] - hy, fx[best] - hx); boost = fv[best] >= 4 && s.mass > 90 && Math.hypot(fx[best] - hx, fy[best] - hy) > 150; }
      else des = Math.atan2(-hy, -hx);                // nothing near: drift toward the middle
    }
    const dc = Math.hypot(hx, hy); if (dc > AR - 500) des = Math.atan2(-hy, -hx);
    let pick = des, bestCost = 1e9;
    for (const off of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4, 3.1]) {
      const a = des + off, r = risk(a); if (r === 0) { pick = a; bestCost = 0; break; }
      const cost = r * 10 + Math.abs(off); if (cost < bestCost) { bestCost = cost; pick = a; }
    }
    if (bestCost > 0) boost = false;
    if (boost) boostT = 0.5; boostT -= 1 / 30;
    setBoost(boostT > 0 && s.mass > 40);
    const cv = document.getElementById('game'), R = 260;
    const mx = innerWidth / 2 + Math.cos(pick) * R, my = innerHeight / 2 + Math.sin(pick) * R;
    cv.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: mx, clientY: my, bubbles: true }));
  }, 1000 / 30);
})();
