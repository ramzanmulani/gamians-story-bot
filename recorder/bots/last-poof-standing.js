// Last Poof Standing (top-down battle royale): drops from the plane straight away, picks up a rifle kit,
// then hunts the nearest rival: walks toward it, circles it at fighting range with the sights on it and
// fires in bursts, heals when hurt. After the match it goes straight into the next one.
// Uses the game's test hook window.GullyRoyale; moves with held WASD keys and aims / fires with the mouse.
(() => {
  let matches = 0, wait = 0, held = {}, firing = false, strafe = 1, strafeT = 0, kit = false, lastHeal = 0;
  let lastX = 0, lastY = 0, lastPosT = 0, dodgeA = 0, dodgeT = 0;
  const H = () => window.GullyRoyale;
  const Q = (...a) => window.__demoQ.push(a);
  const key = (k, on) => { if (!!held[k] === on) return; held[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k, key: k, bubbles: true })); };
  const stop = () => { ['KeyW', 'KeyA', 'KeyS', 'KeyD'].forEach(k => key(k, false)); if (firing) { firing = false; Q('up', 640, 360); } };
  const steer = (dx, dy) => {                                   // hold the keys for the direction (8-way)
    const d = Math.hypot(dx, dy) || 1, x = dx / d, y = dy / d;
    key('KeyD', x > 0.38); key('KeyA', x < -0.38); key('KeyS', y > 0.38); key('KeyW', y < -0.38);
  };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog || !!s.over; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return s.me ? `match ${matches}, alive ${s.alive}, kills ${s.kills}, hp ${Math.round(s.me.hp)}, ${s.me.state}, ${s.dialog || s.phase}` : s.screen; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; wait++;
    if (s.screen !== 'play' || !s.me) { stop(); if (wait > 5) { wait = 0; matches++; kit = false; h.start('solo'); } return; }
    if (s.dialog) {
      stop();
      if (wait < 12) return;                                    // let the card show for a moment
      wait = 0;
      if (s.dialog === 'revive') h.act('reviveNo');
      else if (s.dialog === 'results') { matches++; kit = false; h.act('again'); }
      else h.closeDialogs();
      return;
    }
    const me = s.me;
    if (s.over || !me.alive) { stop(); return; }
    if (me.state === 'plane') { if (wait > 8) { wait = 0; h.jump(); } return; }
    if (me.state === 'fall') { if (wait > 10) { wait = 0; h.land(); } return; }
    if (!kit) { kit = true; h.give('ar', 2); }
    wait = 0;
    if (me.hp < 45 && performance.now() - lastHeal > 6000) { lastHeal = performance.now(); stop(); h.act('heal'); return; }
    const g = me.guns[me.cur];
    if (g && g.mag === 0) { if (firing) { firing = false; Q('up', 640, 360); } h.act('reload'); }
    const e = h.nearestEnemy();
    if (!e) { stop(); return; }
    const dx = e.x - me.x, dy = e.y - me.y, now = performance.now();   // world direction to the rival
    if (now > strafeT) { strafe = -strafe; strafeT = now + 1200 + Math.random() * 1200; }
    // stuck on a tree, rock or wall: walk off sideways for a moment
    if (now > lastPosT + 700) {
      const moved = Math.hypot(me.x - lastX, me.y - lastY);
      if (moved < 12 && Object.values(held).some(Boolean)) { dodgeA = Math.random() * 6.28; dodgeT = now + 900; strafe = -strafe; }
      lastX = me.x; lastY = me.y; lastPosT = now;
    }
    if (now < dodgeT) steer(Math.cos(dodgeA), Math.sin(dodgeA));
    else if (e.d > 420) steer(dx, dy);                          // close in
    else if (e.d < 170) steer(-dx + -dy * strafe, -dy + dx * strafe);   // too close: back off while circling
    else steer(-dy * strafe + dx * 0.35, dx * strafe + dy * 0.35);      // circle in, sights on the rival
    const onScreen = e.sx > 20 && e.sx < 1260 && e.sy > 20 && e.sy < 700;
    if (onScreen) Q('move', Math.round(e.sx), Math.round(e.sy));
    const want = onScreen && e.d < 560 && !(g && g.mag === 0);
    if (want && !firing) { firing = true; Q('down', Math.round(e.sx), Math.round(e.sy)); }
    else if (!want && firing) { firing = false; Q('up', Math.round(e.sx), Math.round(e.sy)); }
  }, 100);
})();
