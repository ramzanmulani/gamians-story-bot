// Jet Set Boom (vertical plane shooter): starts a stage through the test hook window.VimaanStrike, skips the
// tutorial and turns on the game's own pilot (follows the nearest enemy, weaves through bullets, bombs when
// boxed in), with a gun upgrade every few seconds up to level 4.
// After a clear it flies the next stage; after a crash it retries the same one.
(() => {
  let stage = 0, endT = 0, playT = 0;
  const H = () => window.VimaanStrike;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || s.over || (!!s.dialog && s.dialog !== 'pause'); },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `stage ${s.stage}, score ${s.score}, hearts ${s.hearts}, power ${s.power}${s.boss ? ', boss ' + Math.round(s.bossHp) : ''}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play') { h.closeDialogs(); h.start('stage', stage); endT = 0; playT = 0; return; }
    if (s.over || s.dialog === 'results' || s.dialog === 'revive') {   // run finished: next stage or retry
      if ((endT += 0.1) < 1) return;
      if (s.cleared) stage = ((s.stage | 0) + 1) % 21;   // wraps well inside the stage list
      h.closeDialogs(); h.start('stage', stage); endT = 0; playT = 0;
      return;
    }
    endT = 0;
    if (s.dialog) { h.closeDialogs(); return; }       // pause or tip popups
    if (s.tut >= 0) h.skipTutorial();
    h.bot(true);
    // the pilot does not chase power-up pickups, so give the guns a step up now and then (bigger shots on screen)
    if ((playT += 0.1) > 6 && s.power < 4 && Math.round(playT * 10) % 60 === 0) h.power(s.power + 1);
  }, 100);
})();
