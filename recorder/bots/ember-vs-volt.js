// Ember vs Volt (stick-figure fighter): starts a versus match against the CPU and lets player one fight
// with the game's own sharp CPU brain (hard level) against an easy rival, so it blocks, parries, uses powers and finishers.
// A fresh match with a random rival and stage follows each result. Uses window.EmberVolt (game, AIController,
// ROSTER, STAGE_KEYS, beginMatch).
(() => {
  let matches = 0, endAt = 0;
  const E = () => window.EmberVolt;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const STILL = ['menu', 'paused', 'results', 'ladder'];
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const e = E(); return !e || STILL.includes(e.game.phase); },
    note: () => {
      const e = E(); if (!e || !e.game.fighters.length) return 'loading';
      const [a, b] = e.game.fighters;
      return `match ${matches}, round ${e.game.round}, wins ${a.wins}-${b.wins}, hp ${Math.round(a.hp)}-${Math.round(b.hp)}`;
    },
  };
  const newMatch = e => {
    const p1 = pick(e.ROSTER), p2 = pick(e.ROSTER.filter(k => k !== p1));
    e.beginMatch({ mode: 'versus', p1, p2, ctrl: 'cpu', diff: 'easy', stage: pick(e.STAGE_KEYS) });
    e.game.ctrls[0] = new e.AIController(e.game.fighters[0], 'hard');   // player one fights by itself
    matches++;
  };
  setInterval(() => {
    const e = E(); if (!e) return;
    const g = e.game;
    if (g.phase === 'paused') { document.getElementById('resumeBtn')?.click(); return; }
    if (g.phase === 'menu' || g.phase === 'ladder') { newMatch(e); return; }
    if (g.phase === 'results') {                     // result card: a short look, then the next match
      if (!endAt) endAt = performance.now();
      if (performance.now() - endAt > 1200) { newMatch(e); endAt = 0; }
      return;
    }
    endAt = 0;
    if (!(g.ctrls[0] instanceof e.AIController)) g.ctrls[0] = new e.AIController(g.fighters[0], 'hard');
  }, 200);
})();
