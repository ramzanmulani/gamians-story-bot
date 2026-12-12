// Chaos Commando (side-scrolling run and gun): runs right with the trigger held, jumps over walls and gaps,
// stands its ground and lets the auto-aim clear enemy waves, throws grenades at waves and bosses, and goes
// on to the next stage. Uses the game's test hook window.CommandoGully plus normal keyboard input.
(() => {
  const H = () => window.CommandoGully;
  const held = {};
  const key = (k, down) => {
    if (!!held[k] === down) return; held[k] = down;
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  };
  const tap = k => { key(k, false); key(k, true); setTimeout(() => key(k, false), 90); };
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b) { b.click(); return true; } return false; };
  let stage = -1, pits = [], ground = null, lastX = 0, still = 0, t = 0, jumpT = 0, lastY = 0, nextGren = 3;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state; return !s || s.screen !== 'play' || !!s.dialog || s.gstate !== 'play'; },
    note: () => { const s = H() && H().state; return s ? `stage ${s.stage + 1}, score ${s.score}, kills ${s.kills}, lives ${s.lives}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; t += 0.1;
    if (s.screen !== 'play') { pits = []; Object.keys(held).forEach(k => key(k, false)); h.closeDialogs(); h.start('story', Math.max(0, (s.unlocked || 1) - 1)); return; }
    if (s.dialog) {                                   // result / game over / pause cards
      Object.keys(held).forEach(k => key(k, false));
      ['next', 'cont', 'again', 'resume', 'giveup'].some(click) || h.closeDialogs();
      return;
    }
    if (s.tut) h.skipTutorial();
    if (s.stage !== stage) { stage = s.stage; pits = []; ground = null; }
    if (s.gstate !== 'play') { key('ArrowRight', false); return; }
    key('x', true);                                   // trigger held the whole time; auto-aim picks the target
    const fight = s.lock || (s.boss && !s.boss.dead);
    if (fight) {
      // hold the ground in a wave; shuffle a little so the hero dodges bullets
      const ph = Math.floor(t / 1.2) % 4;
      key('ArrowRight', ph === 1); key('ArrowLeft', ph === 3);
      if (t > nextGren) { tap('c'); nextGren = t + 2.5 + Math.random() * 2; }
    } else { key('ArrowLeft', false); key('ArrowRight', true); }
    // stuck on a wall or crate: jump it. Gaps: remember where the hero dropped below the ground and jump
    // before that spot next time, like a player who learnt the level
    if (Math.abs(s.x - lastX) < 1 && held.ArrowRight && !fight) still++; else still = 0;
    if (jumpT <= 0 && Math.abs(s.y - lastY) < 2) ground = s.y;
    if (ground !== null && s.y > ground + 40 && !pits.some(p => Math.abs(p - s.x) < 60)) pits.push(s.x);
    const gapAhead = pits.some(p => p - 40 - s.x > -10 && p - 40 - s.x < 45);
    lastX = s.x;
    if (jumpT > 0) { jumpT -= 0.1; if (jumpT <= 0) key('z', false); }
    else if (still >= 3 || gapAhead || (!fight && Math.random() < 0.04)) { key('z', true); jumpT = gapAhead ? 0.5 : 0.35; still = 0; }
    lastY = s.y;
  }, 100);
})();
