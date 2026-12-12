// Flip Out (side-view stunt bike): rides each level with the game's own riding helper (throttle, balance in
// the air, waits for moving platforms and swinging axes), keeps going from a checkpoint after a crash, and
// moves on to the next level from the results card.
// Uses the game's test hook window.BulletStunt (state, start, autopilot, skipTut); cards use data-act buttons.
(() => {
  let wait = 0, levels = 0;
  const B = () => window.BulletStunt;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const b = B(); if (!b) return true; const s = b.state; return s.screen !== 'play' || !!s.dialog || s.crashCard; },
    note: () => { const b = B(); if (!b) return 'loading'; const s = b.state; return `level ${s.level + 1}, x ${s.x}/${s.finishX}, flips ${s.flips}, ${s.dialog || (s.crashed ? 'crashed' : 'riding')}`; },
  };
  setInterval(() => {
    const b = B(); if (!b) return;
    const s = b.state; wait++;
    b.autopilot(true);
    if (s.screen !== 'play') { if (wait > 5) { wait = 0; b.skipTut(); act('play'); } return; }
    if (s.tut >= 0) b.skipTut();
    if (s.dialog) {
      if (wait < 12) return;                                  // let the results / card show for a moment
      wait = 0;
      if (s.dialog === 'results') { levels++; act('next'); }
      else if (s.dialog === 'pause') act('resume');
      else act('cpCont');
      return;
    }
    if (s.crashCard) { if (wait > 6) { wait = 0; act('cpCont'); } return; }
    wait = 0;
  }, 100);
})();
