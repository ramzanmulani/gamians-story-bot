// String Theory (kite fight): flies the player's kite with a sharp, attacking pilot. It climbs, picks the
// nearest rival, crosses their string and pumps short hard pulls to cut it, round after round.
// The game already has a kite pilot for its own rivals; the bot hands the player's kite a skilled copy of it.
// Uses the game's own test hook window.PatangYudh (state, skipTutorial, debug()).
(() => {
  const H = () => window.PatangYudh;
  let rounds = 0, endT = 0, round = 6, relF = 0;
  const SKILL = 1;
  const pilot = () => ({ id: 'bunty', pers: 'aggressive', skill: SKILL, think: 0, gx: 0, gy: 0, wander: Math.random() * 20,
    aimTol: 0.6 - 0.3 * SKILL, react: 0.5 - 0.32 * SKILL, minRel: 0.12 + (1 - SKILL) * 0.25, maxPull: 0.7 + SKILL * 0.5,
    pump: 0, pumpOn: false, evadeT: 0, target: null, lootFocus: null });
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `round ${s.round}, cuts ${s.cuts}, score ${s.score}, time ${Math.round(s.time)}`; },
  };
  // while strings are crossed: short sharp pulls (the strongest part of a pull) with a blink of release between
  function pump() {
    requestAnimationFrame(pump);
    const h = H(); if (!h) return;
    const G = h.debug().G, me = G && G.player;
    if (!me || !me.ai || !G.penches.some(p => p.a === me || p.b === me)) return;
    me.ai.pump = 99;
    if (me.ai.pumpOn) { if (me.pullT >= 0.38) { me.ai.pumpOn = false; relF = 0; } }
    else if (++relF >= 2) me.ai.pumpOn = true;
  }
  requestAnimationFrame(pump);
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, d = h.debug();
    if (s.screen !== 'play' || !d.G || d.G.ended) {
      if (d.G && d.G.ended && s.screen === 'play') { endT += 100; if (endT < 2500) return; }
      // tour rounds 4 and 6 in turn: two rivals in the sky at once, no boss
      round = round === 4 ? 6 : 4;
      endT = 0; d.closeAll(); d.P.tut = true; d.startRun(d.tourCfg(round)); rounds++; return;
    }
    if (s.dialog) { d.closeAll(); return; }
    if (s.tut) h.skipTutorial();
    const me = d.G.player;
    if (me && !me.ai) me.ai = pilot();   // a new kite after a cut gets the pilot too
  }, 100);
})();
