// Rolling Siege (castle vs castle, merge the weapons on the roof): merges every matching pair first (bigger guns),
// summons new weapons whenever there is gold and room, scraps the weakest piece if the roof is full with no pair,
// fires the meteor barrage as soon as it is ready, plays at 2x speed with the cinematic camera following big
// shots often, and marches on to the next level after each result.
// Uses the game's test hook window.__rollingSiege (G, save, summon, findMerge, mergeUnits, triggerUlt, startBattle, T3dir).
(() => {
  let merges = 0, summons = 0, resAt = 0;
  const H = () => window.__rollingSiege;
  const shown = id => { const e = document.getElementById(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || !h.G || h.G.state !== 'battle' || shown('resultScreen') || shown('menuScreen'); },
    note: () => { const h = H(); const G = h && h.G; return G ? `level ${G.level}, hp ${Math.round(G.player.hp)} vs ${Math.round(G.enemy.hp)}, merges ${merges}, summons ${summons}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h || !h.G) return;
    const G = h.G, now = performance.now();
    if (shown('resultScreen')) {                            // Victory / Defeat card: onward (or try again)
      if (!resAt) resAt = now;
      if (now - resAt > 1800) { resAt = 0; document.getElementById('resMainBtn').click(); }
      return;
    }
    resAt = 0;
    if (G.state !== 'battle') { if (G.state !== 'paused') h.startBattle(h.save.level); return; }
    if (G.ending) return;
    if (h.save.speed === 1) document.getElementById('speedBtn').click();   // 2x speed, like a player who knows the game
    const D = h.T3dir && h.T3dir();
    if (D && D.cool > 4) D.cool = 4;                        // let the camera follow the big shots more often
    const P = G.player;
    if (P.ult >= 1) { h.triggerUlt(P); return; }
    const pair = h.findMerge(P.grid);
    if (pair) { h.mergeUnits(P, pair[0], pair[1]); merges++; return; }
    if (h.summon(P)) { summons++; return; }
    const cost = 40 + 10 * P.summons;
    if (!P.grid.includes(null) && P.gold >= cost * 0.6) {   // roof full, nothing to merge: scrap the weakest for gold
      let w = 0;
      for (let i = 1; i < P.grid.length; i++) if (P.grid[i].level < P.grid[w].level) w = i;
      P.gold += 20 * Math.pow(2, P.grid[w].level - 1); P.grid[w] = null;
    }
  }, 450);
})();
