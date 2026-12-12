// Scrap Happy (3D robot arena brawl): drives our robot with the game's own fighting brain at a high skill level
// (chase, lead the target, avoid the pit / saws / big hammer, attack when it would land, boost into rams, RAGE
// when the bar is full), skips most of the versus card, and goes on to the next fight of the cup after each result.
// Uses the game's test hook window.__SH (GAME, startFight, ROSTER, SAVE) and its fighting-brain class.
(() => {
  let fights = 0, resAt = 0, vsAt = 0, mine = null, wrapped = null;
  const H = () => window.__SH;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.GAME.state; return !/^(fight|count|ko)$/.test(s); },
    note: () => { const h = H(); if (!h) return 'loading'; const G = h.GAME, P = G.player, E = G.enemy;
      return `fight ${fights}, ${G.state}` + (P && E ? `, hp ${Math.round(P.hp)} vs ${Math.round(E.hp)}, round ${G.rung + 1}` : ''); },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const G = h.GAME, now = performance.now();
    if (G.state === 'title' || G.state === 'garage' || G.state === 'ladder') {   // straight into the next cup fight
      const i = Math.min(h.SAVE.rung, h.ROSTER.length - 1); G.rung = i; h.startFight(h.ROSTER[i], 'tour'); fights++; return;
    }
    if (G.state === 'result') {                                // result card: next fight (or a rematch) after a short look
      if (!resAt) resAt = now;
      if (now - resAt > 2000) { resAt = 0; const b = document.getElementById(document.getElementById('rNext').style.display === 'none' ? 'rRetry' : 'rNext'); b.click(); fights++; }
      return;
    }
    resAt = 0;
    if (G.state === 'vs') {                                    // a short look at the versus card, then a quicker countdown
      if (!vsAt) vsAt = now;
      if (now - vsAt > 700) { vsAt = 0; showScreen(null); G.state = 'count'; G.count = 2.2; }
      return;
    }
    if (G.state === 'paused') { const r = document.getElementById('pResume'); if (r) r.click(); return; }
    if (!G.player || !G.ai || G.ai === wrapped) return;
    // drive our robot right after the game reads the (empty) keyboard, using the same brain the rival uses
    const foeBrain = G.ai, P = G.player;
    mine = new AI(P, 0.9);
    wrapped = { update(dt, foe) { foeBrain.update(dt, foe); if (G.state === 'fight') mine.update(dt, G.enemy); } };   // it uses RAGE too
    G.ai = wrapped;
  }, 200);
})();
