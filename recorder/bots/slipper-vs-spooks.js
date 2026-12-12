// Slipper vs Spooks (survive-the-night horde game): the weapons fire by themselves, so the bot does what a
// good player does: keeps walking in a wide, slowly turning loop so the spooks trail behind and get mowed
// down, sweeps up the glowing XP lamps on the way, and picks an upgrade at every level-up.
// After the night ends it starts the next run. Uses the game's test hook window.BhootBhagao.
(() => {
  let runs = 0, wait = 0, ang = Math.random() * 6.28, turn = 1, turnT = 0, picks = 0;
  const H = () => window.BhootBhagao;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || (!!s.dialog && s.dialog !== 'lvl') || s.ended; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `run ${runs}, time ${Math.round(s.t)} s, level ${s.lv}, kills ${s.kills}, hp ${Math.round(s.hp)}/${s.maxhp}, ${picks} picks, ${s.dialog || s.screen}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; wait++;
    if (s.screen !== 'play') { if (wait > 5) { wait = 0; runs++; h.start('normal'); h.endTut(); } return; }
    if (s.tut) h.endTut();
    if (s.dialog) {
      h.move(0, 0);
      if (s.dialog === 'lvl') {                                // level-up: think a moment, then take one of the offers
        if (wait < 8) return;
        wait = 0; picks++; h.pick(Math.random() < 0.6 ? 0 : Math.floor(Math.random() * 3)); return;
      }
      if (wait < 20) return;                                   // result / chest cards show for a moment
      wait = 0;
      if (s.dialog === 'over' || s.dialog === 'win') runs++;
      const a = s.dialog === 'over' || s.dialog === 'win' ? 'again' : s.dialog === 'pause' ? 'resume' : 'back';
      const b = document.querySelector(`[data-act="${a}"]`);
      if (b) b.click(); else h.closeDialogs();
      return;
    }
    if (s.ended) { h.move(0, 0); return; }
    wait = 0;
    if (performance.now() > turnT) { turnT = performance.now() + 5000 + Math.random() * 5000; if (Math.random() < 0.35) turn = -turn; }
    ang += turn * 0.028;                                       // a wide loop: the horde follows the tail
    const dx = Math.cos(ang), dy = Math.sin(ang);
    h.move(Math.abs(dx) > 0.38 ? Math.sign(dx) : 0, Math.abs(dy) > 0.38 ? Math.sign(dy) : 0);
  }, 100);
})();
