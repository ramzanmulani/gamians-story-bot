// Snow Way Out (3D snowball capture-the-flag): starts a match and hands the player's kid to the game's own
// team-mate brain (hunts the nearest rival, throws with lead, dodges by jumping, scoops snow, runs for the
// enemy flag and carries it home), while the camera swings smoothly behind the kid like a player looking around.
// Uses the game's test hook window.__SW (G, ME, look, startGame) and its shared globals (botUpd, playerUpd).
(() => {
  const H = () => window.__SW;
  let endAt = 0, hooked = false, matches = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.G.state !== 'play' || h.G.paused; },
    note: () => { const h = H(); return h && h.ME ? `match ${matches}, flags ${h.G.score.join('-')}, bonks ${h.G.stats.bonks}, time ${Math.round(h.G.time)}` : 'loading'; },
  };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  setInterval(() => {
    const h = H(); if (!h) return;
    if (!hooked && typeof playerUpd === 'function') { hooked = true; window.playerUpd = () => {}; }   // the brain moves the kid, not the keyboard
    const G = h.G, now = performance.now();
    if (G.state === 'menu') { matches++; h.startGame(); return; }
    if (G.state === 'end') { if (!endAt) endAt = now; if (now - endAt > 2500) { endAt = 0; matches++; h.startGame(); } return; }
    if (G.paused && typeof pauseGame === 'function') { pauseGame(false); return; }
    const me = h.ME; if (!me) return;
    if (me.human) { me.human = false; me.ai.role = Math.random() < 0.5 ? 'attack' : 'hunt'; }
    // camera: ease the look direction to sit behind the kid
    const want = me.yaw - Math.PI, d = wrap(want - h.look.yaw);
    h.look.yaw += d * 0.12;
    h.look.pitch += (-0.14 - h.look.pitch) * 0.1;
  }, 16);
})();
