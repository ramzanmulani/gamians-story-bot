// Kaboom Carts (turn-based artillery): on each of its turns it takes a moment, lets the game's own aim
// helper pick the best angle and power, sometimes switches to a stronger weapon, and fires. Plays the
// campaign battle after battle (retries a lost one) and handles the reward / revive pop-ups.
// Uses the game's test hook window.TopeYudh; menu buttons go through the game's data-act click handler.
(() => {
  let wins = 0, battles = 0, wait = 0, aimed = false;
  const T = () => window.TopeYudh;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  const has = a => { const b = document.querySelector(`[data-act="${a}"]`); return !!b && !b.disabled; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const t = T(); if (!t) return true; const s = t.state; return s.screen !== 'play' || !!s.dialog || s.over; },
    note: () => { const t = T(); if (!t) return 'loading'; const s = t.state; return `battle ${battles}, wins ${wins}, turn ${s.turn}, ${s.phase}, ${s.cur ? s.cur.name : '-'}`; },
  };
  setInterval(() => {
    const t = T(); if (!t) return;
    const s = t.state;
    wait++;
    if (s.tut) { t.skipTut(); return; }
    if (s.dialog) {
      if (wait < 12) return;                                  // let each card show for a moment
      wait = 0;
      if (s.dialog === 'result') { if (has('next')) { wins++; act('next'); } else act('again'); battles++; }
      else if (s.dialog === 'revive') act(has('reviveFree') ? 'reviveFree' : 'reviveNo');
      else if (s.dialog === 'login') { act('claimLogin'); act('back'); }
      else if (s.dialog === 'pause') act('resume');
      else act('back');
      return;
    }
    if (s.screen === 'menu') { if (wait > 8) { wait = 0; battles++; act('play'); } return; }
    if (s.screen !== 'play' || s.over || s.phase !== 'aim' || !s.cur || s.cur.ctrl !== 'human') { aimed = false; wait = 0; return; }
    if (!aimed && wait > 8) {                                 // think for a moment, then line up the shot
      aimed = true; wait = 0;
      const w = ['rocket', 'cluster', 'laddoo', 'mega', 'drill'][Math.floor(Math.random() * 5)];
      if (Math.random() < 0.35) t.aim(0, 0, w);               // now and then a special weapon it owns, for a bigger boom
      t.autoAim();
    } else if (aimed && wait > 6) { aimed = false; wait = 0; t.fire(); }
  }, 100);
})();
