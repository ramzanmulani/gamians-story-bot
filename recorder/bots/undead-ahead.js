// Undead Ahead (sniper): looks over the street, scopes in on a zombie, tracks it for a moment, fires,
// enjoys the bullet cam on a good hit, scopes out and picks the next one. Goes from mission to mission and
// retries a failed one. Uses the game's test hook window.Nishana (aimAt tracks a zombie with lead and drop)
// plus normal keys (E = scope, Space = fire).
(() => {
  const H = () => window.Nishana;
  const press = k => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }));
  };
  let phase = 'look', t = 0, camT = 0, shots = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.over; },
    note: () => { const s = H() && H().state; return s ? `mission ${s.prog.join('/')}, kills ${s.kills}, heads ${s.heads}, ${shots} shots` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, dt = 0.05;
    if (s.dialog) {                                   // win / fail / pause cards: the green button (next / retry)
      const b = document.querySelector('#card [data-act="next"]') || document.querySelector('#card [data-act="retry"]') ||
        document.querySelector('#card [data-focus]') || document.querySelector('#card .btn.green:not([disabled])');
      if (b) b.click(); else press('Escape');
      phase = 'look'; t = 0; return;
    }
    if (s.screen !== 'play') { h.skipTut(); h.start(0, Math.max(0, s.prog[0] || 0)); phase = 'look'; t = 0; return; }
    if (s.tut) h.skipTut();
    if (s.over) return;
    if (s.cam) { camT += dt; if (camT > 2.2) press(' '); return; }   // let the bullet cam play, skip long ones
    camT = 0; t += dt;
    if (phase === 'look') {                           // short glance over the scene, then pick a target
      if (s.scoped) press('e');
      if (t > 0.5 && h.aimAt(0)) { press('e'); phase = 'track'; t = 0; }
    } else if (phase === 'track') {                   // follow the zombie through the scope, steady the shot
      if (!h.aimAt(0)) { phase = 'look'; t = 0; return; }
      if (t > 0.55 + Math.random() * 0.3) { if (s.ammo > 0) { press(' '); shots++; } else press('r'); phase = 'after'; t = 0; }
    } else if (phase === 'after') {
      // stay on the scope a beat; quick follow-up if there are more zombies close together
      if (t > 0.5) { phase = s.ents > 2 && Math.random() < 0.5 ? 'track' : 'look'; t = 0; if (phase === 'track') h.aimAt(0); }
    }
  }, 50);
})();
