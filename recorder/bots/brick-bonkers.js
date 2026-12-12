// Brick Bonkers (brick breaker): starts a level, lets the game's own paddle autopilot chase the ball and
// power-ups, serves at once, keeps the screen busy with multi-ball and fireball bursts (the game's own power-ups),
// and moves on to the next level after a clear (replays the level after a loss).
// Uses the game's test hook window.GullyBreakout (state, start, auto, power, endTutorial, closeDialogs).
(() => {
  const H = () => window.GullyBreakout;
  let lvl = 3 + Math.floor(Math.random() * 6), started = false, waitT = 0, playT = 0, nextPw = 1500;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog; },
    note: () => { const s = H() && H().state; return s ? `level ${s.lvl}, ${s.state}, score ${s.score}, bricks ${s.bricks}, lives ${s.lives}` : 'loading'; },
  };
  const press = k => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true }));
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (!started || !s || s.screen !== 'play') { h.start('level', lvl); h.endTutorial(); h.auto(true); started = true; return; }
    if (s.tut) h.endTutorial();
    h.auto(true);
    if (s.dialog) {                                   // level clear / out / pause cards
      waitT += 100;
      if (waitT < 700) return;
      waitT = 0;
      if (s.state === 'clear') lvl = s.lvl + 1;       // cleared: next level (the last one wraps to the start)
      if (lvl > 60) lvl = 1;
      h.closeDialogs(); h.start('level', lvl); h.auto(true); playT = 0; nextPw = 1500;
      return;
    }
    if (s.state === 'serve' || playT % 500 === 0) press(' ');   // serve at once; also frees a ball held by the sticky bat
    if (s.state !== 'play') return;
    playT += 100;
    if (playT >= nextPw && s.balls <= 3) {           // a power-up burst every few seconds: more balls, more smashing
      h.power(Math.random() < 0.7 ? 'multi' : 'fire');
      if (Math.random() < 0.3) h.power('long');
      nextPw = playT + 4000 + Math.random() * 3000;
    }
  }, 100);
})();
