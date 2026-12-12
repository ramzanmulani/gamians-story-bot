// Bug Off! (3D kitchen flyer): flies with the game's own autopilot, which hunts the bug most dangerous to the
// cake, leads moving targets, swaps to the right weapon for crowds and bosses, and steers clear of walls.
// The bot starts each level with that pilot switched on, picks a perk card between waves, goes to the next
// level after a win and replays after a loss. Uses the game's own test hook window.__BO (G, startGame, pickPerk).
(() => {
  const B = () => window.__BO;
  let endT = 0, cardT = 0, runs = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const b = B(); if (!b || !b.G) return true; const s = b.G.state; return !(s === 'play' || s === 'clear') || !!b.G.paused; },
    note: () => { const b = B(); if (!b || !b.G) return 'loading'; const G = b.G; return `level ${G.level || 1}, wave ${G.wave}, score ${G.score}, kills ${G.kills}, cake ${Math.round(G.cake)}%`; },
  };
  setInterval(() => {
    const b = B(); if (!b || !b.G || !b.ready) return;
    const G = b.G;
    G.forceAuto = true;
    const hint = document.getElementById('mhint'); if (hint) hint.hidden = true;   // no mouse-steering tip over the autopilot
    if (G.paused) { G.paused = false; const p = document.getElementById('pause'); if (p) p.hidden = true; return; }
    if (G.state === 'menu') { runs++; b.startGame(1); return; }
    if (G.state === 'cards') { cardT += 100; if (cardT > 900) { cardT = 0; b.pickPerk(Math.floor(Math.random() * 3)); } return; }
    if (G.state === 'over' || G.state === 'win') {
      endT += 100; if (endT < 1500) return; endT = 0;
      const lv = G.level || 1, n = b.LEVELS.length;
      runs++; b.startGame(G.state === 'win' ? (lv >= n ? 1 : lv + 1) : lv); return;
    }
    if (G.state === 'play' && !G.auto) G.auto = true;
  }, 100);
})();
