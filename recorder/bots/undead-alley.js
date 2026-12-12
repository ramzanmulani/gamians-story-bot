// Undead Alley (top-down zombie waves): starts a run through the test hook window.ZombieGali, turns on the
// game's own auto-aim (it shoots the nearest zombie in sight) and moves like a player kiting a horde: it holds
// one of 8 directions for a while, keeps a comfortable distance (closes in when the street is quiet, backs off
// and circles when crowded) and avoids directions it just got stuck in. Skips the wait between waves, uses a
// free revive when offered and starts again after game over.
// The game keeps its data private, so the bot notes the zombie pool when the game creates it (new Array(170))
// and reads the hero's position from where the game draws him.
(() => {
  const RealArray = window.Array;
  let zs = null, me = null, lastT = null, dir = -1, holdT = 0, stuck = new Float32Array(8), lastMe = null, still = 0, cardT = 0;
  window.Array = new Proxy(RealArray, { construct(t, a) { const r = new t(...a); if (a.length === 1 && a[0] === 170 && !zs) { zs = r; window.Array = RealArray; } return r; } });
  setTimeout(() => { window.Array = RealArray; }, 8000);           // never leave the wrapper in place
  const C2 = CanvasRenderingContext2D.prototype, tr = C2.translate, sc = C2.scale;
  C2.translate = function (x, y) { lastT = [x, y]; return tr.call(this, x, y); };
  C2.scale = function (a, b) { if (a !== b && Math.abs(a * b - 1) < 1e-6 && lastT) me = { x: lastT[0], y: lastT[1] }; return sc.call(this, a, b); };   // only the hero is squashed like this
  const H = () => window.ZombieGali;
  const KEYS = [['KeyD'], ['KeyD', 'KeyS'], ['KeyS'], ['KeyS', 'KeyA'], ['KeyA'], ['KeyA', 'KeyW'], ['KeyW'], ['KeyW', 'KeyD']];
  const down = new Set();
  const press = want => { for (const k of [...down]) if (!want.includes(k)) { down.delete(k); window.dispatchEvent(new KeyboardEvent('keyup', { code: k, key: k })); }
    for (const k of want) if (!down.has(k)) { down.add(k); window.dispatchEvent(new KeyboardEvent('keydown', { code: k, key: k })); } };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || s.over || s.state === 'inter'; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `wave ${s.wave} ${s.state}, zombies ${s.zombies}, hp ${s.hp}, score ${s.score}, kills ${s.kills}${zs ? '' : ', no pool'}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.dialog) {                                  // revive / game over / tips: free revive, else again
      press([]);
      if ((cardT += 0.1) < 0.6) return; cardT = 0;
      const b = ['revFree', 'again', 'revNo', 'resume', 'back'].map(a => document.querySelector(`[data-act="${a}"]:not([disabled])`)).find(Boolean);
      if (b) h.act(b.dataset.act); else h.close();
      return;
    }
    cardT = 0;
    if (s.screen !== 'play') { press([]); h.start('normal'); return; }
    if (s.state === 'tut') h.skipTutorial();
    const auto = document.getElementById('bAuto');
    if (auto && !auto.classList.contains('on')) h.act('auto');
    if (s.state === 'inter') h.act('nextWave');
    if (s.hp <= 0) { press([]); return; }
    if (!me) { press(['KeyS']); return; }            // the hero is only seen once he walks (squash), so take a first step
    // stuck check: the direction we held did not move us
    if (lastMe && dir >= 0) { const m = Math.hypot(me.x - lastMe.x, me.y - lastMe.y); still = m < 3 ? still + 1 : 0; if (still >= 2) { stuck[dir] = 2.5; holdT = 0; still = 0; } }
    lastMe = { x: me.x, y: me.y };
    for (let i = 0; i < 8; i++) stuck[i] = Math.max(0, stuck[i] - 0.1);
    if ((holdT -= 0.1) > 0) return;                  // keep holding: flowing movement, not jitter
    const foes = zs ? zs.slice(0, s.zombies).filter(z => !z.dead) : [];
    let near = null, nd = 1e9;
    for (const z of foes) { const d = Math.hypot(z.x - me.x, z.y - me.y); if (d < nd) { nd = d; near = z; } }
    let best = -1, bs = -1e9;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a), px = me.x + dx * 60, py = me.y + dy * 60;
      let v = 0;
      for (const z of foes) { const d = Math.hypot(z.x - px, z.y - py); if (d < 260) v -= (z.tk && z.tk.boss ? 4 : 1) * 3000 / (d * d + 400); }
      if (near) { const ta = Math.atan2(near.y - me.y, near.x - me.x), dd = Math.cos(a - ta);
        v += nd > 190 ? dd * 3 : nd < 110 ? -dd * 2 + Math.abs(Math.sin(a - ta)) : Math.abs(Math.sin(a - ta)) * 1.5; }   // close in, back off, or circle
      v -= stuck[i] * 4;
      if (i === dir) v += 1.2;                       // like to keep going the same way
      if (v > bs) { bs = v; best = i; }
    }
    dir = best; holdT = 0.3 + Math.random() * 0.3;
    press(KEYS[dir]);
  }, 100);
})();
