// Hooked and Cooked (fishing): casts with a strong swing, sends the lure down and drifts it to find fish,
// then reels while watching the line tension (lets go when it turns red, reels again when it slackens),
// lands the catch and casts again. New trip when the casts run out. Uses the game's test hook
// window.MachliMaster for state plus normal keyboard input (Space = cast / reel, arrows = steer the lure).
(() => {
  const H = () => window.MachliMaster;
  const held = {};
  const key = (k, down) => {
    if (!!held[k] === down) return; held[k] = down;
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  };
  const release = () => Object.keys(held).forEach(k => key(k, false));
  const click = a => { const b = document.querySelector(`.dlg [data-act="${a}"], [data-act="${a}"]`); if (b) { b.click(); return true; } return false; };
  let aimT = 0, aimFor = 0, steer = 0, steerT = 0, caught = 0, lastHaul = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.phase === 'end'; },
    note: () => { const s = H() && H().state; return s ? `phase ${s.phase}, fish ${caught}, haul ${s.haul}, casts left ${s.casts}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play') { release(); h.start('trip'); return; }
    if (s.dialog) {                                    // trip over, line saver, new fish cards: move on
      release();
      if (s.dialog === 'saver') { click('saverNo'); return; }
      ['again', 'resume'].some(click) || h.closeDialogs();
      return;
    }
    if (s.tut !== null && s.tut >= 0) h.skipTutorial();
    if (s.haul !== lastHaul) { caught++; lastHaul = s.haul; }
    if (s.phase === 'end') { release(); h.start('trip'); return; }
    const dt = 0.05;
    if (s.phase === 'aim') {                           // hold to swing the power meter, let go near the top
      if (!held[' ']) { key(' ', true); aimT = 0; aimFor = 0.6 + Math.random() * 0.25; }
      else { aimT += dt; if (aimT >= aimFor) key(' ', false); }
      return;
    }
    if (s.phase === 'sink' || s.phase === 'wait' || s.phase === 'rise') {
      key(' ', s.phase === 'sink' && Math.random() < 0.85);   // dive fast, the odd pause
      steerT -= dt;                                    // drift the lure side to side to cross more fish
      if (steerT <= 0) { steer = [-1, 0, 1][Math.floor(Math.random() * 3)]; steerT = 0.6 + Math.random() * 0.8; }
      key('ArrowLeft', steer < 0); key('ArrowRight', steer > 0);
      return;
    }
    key('ArrowLeft', false); key('ArrowRight', false);
    if (s.phase === 'fight') {                         // reel, but ease off before the line goes red
      if (s.tension > 0.84) key(' ', false);
      else if (s.tension < 0.68) key(' ', true);
      return;
    }
    key(' ', false);
  }, 50);
})();
