// Paw Rivals: plays the rooftop campaign as the cat. Reads the game's snapshot hook (window.pawRivals),
// works out a good throw (wind, gravity, cover) with a small simulation, moves and jumps out of the way of
// incoming food, uses special attacks when there is energy, and presses Next Level / Retry on result cards.
(() => {
  const $ = id => document.getElementById(id);
  const snap = () => { try { return window.pawRivals && window.pawRivals.snapshot(); } catch (e) { return null; } };
  const key = (k, type) => document.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
  const tap = k => { key(k, 'keydown'); key(k, 'keyup'); };
  const W = { normal: [1, 450], heavy: [.95, 490], triple: [1, 450], bomb: [.91, 430], frost: [1.08, 420], bounce: [1.03, 450], rage: [1.09, 410] };
  const GROUND = 510;
  let held = null, heldUntil = 0, t = 0, throws = 0, nextShot = 0;
  const hold = (k, sec) => { if (held && held !== k) key(held, 'keyup'); if (held !== k) key(k, 'keydown'); held = k; heldUntil = t + sec; };
  const visible = id => $(id) && !$(id).hidden;
  // where a throw lands: simple copy of the game's flight (wind pushes x, gravity pulls y)
  function score(me, foe, bars, wind, type, a, p) {
    const [sm, g] = W[type] || W.normal, sp = (225 + p * 6.7) * sm;
    let x = me.x + 76, y = me.y - 73, vx = Math.cos(a * Math.PI / 180) * sp, vy = -Math.sin(a * Math.PI / 180) * sp;
    const tx = foe.x, ty = foe.y - 42;
    for (let i = 0; i < 900; i++) {
      const dt = 1 / 120; vx += wind * dt; vy += g * dt; x += vx * dt; y += vy * dt;
      if (bars.some(b => b.hp > 0 && x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 6 && y < GROUND)) return 400 + Math.abs(x - tx);
      if (((x - tx) / 34) ** 2 + ((y - ty) / 48) ** 2 < 1) return 0;
      if (y >= GROUND || x > 1300) break;
    }
    return Math.hypot(x - tx, (y - ty) * .65);
  }
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = snap(); return !s || s.state !== 'battle' || visible('overlay'); },
    note: () => { const s = snap(); return s ? `${s.state}, level ${s.level}, cat ${Math.round(s.fighters.cat.hp)} dog ${Math.round(s.fighters.dog.hp)}, ${throws} throws` : 'loading'; },
  };
  setInterval(() => {
    t += 0.1;
    const s = snap(); if (!s) return;
    if (held && t >= heldUntil) { key(held, 'keyup'); held = null; }
    if (visible('overlay')) { if (t > nextShot) { $('modalPrimary').click(); nextShot = t + 1.5; } return; }
    if (s.state === 'lobby') { $('play').click(); return; }
    if (visible('coach') && $('coachSkip') && !$('coachSkip').hidden) $('coachSkip').click();
    if (s.state !== 'battle' || s.paused) return;
    const me = s.fighters.cat, foe = s.fighters.dog;
    // dodge: a dog shot coming down near us -> jump, or run away from it
    const danger = s.shots.find(p => p.owner === 'dog' && p.vx < 0 && Math.abs(p.x - me.x) < 260 && p.y > 200);
    if (danger && me.jumps === 0) {
      if (Math.random() < .5) tap('r'); else { const dir = danger.x > me.x + 40 ? 'a' : 'd'; hold(dir, .35); tap('shift'); }
    } else if (!held && Math.random() < .25) hold(Math.random() < .5 ? 'a' : 'd', .3 + Math.random() * .5);   // shuffle about
    else if (me.jumps === 0 && Math.random() < .06) tap('r');                     // hop now and then
    if (t < nextShot || me.cooldown > 0) return;
    // pick an attack: rage special when ready, else a paid one now and then
    const order = ['normal', 'heavy', 'triple', 'bomb', 'frost', 'bounce'];
    let type = 'normal';
    if (me.rage && !me.rageUsed && !me.rageCasting) { tap('g'); type = 'rage'; }
    else {
      const paid = { heavy: 35, triple: 45, bomb: 50, frost: 30, bounce: 40 };
      const ok = Object.keys(paid).filter(k => me.energy >= paid[k]);
      if (ok.length && Math.random() < .5) type = ok[Math.floor(Math.random() * ok.length)];
      tap(String(order.indexOf(type) + 1));
    }
    let best = { v: 1e9, a: 48, p: 65 };
    for (let a = 26; a <= 78; a += 4) for (let p = 35; p <= 100; p += 3) {
      const v = score(me, foe, s.barricades, s.wind, type, a, p);
      if (v < best.v) best = { v, a, p };
    }
    const set = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('angle', Math.round(best.a + (Math.random() - .5) * 3));
    set('power', Math.round(best.p + (Math.random() - .5) * 3));
    tap(' '); throws++;
    nextShot = t + 0.7 + Math.random() * 0.6;
  }, 100);
})();
