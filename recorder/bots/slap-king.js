// Slap King (turn-based slap duel): stops the power meter near the centre for big slaps, braces on time when
// the rival swings (ignoring fakes), uses power-ups now and then, and climbs the ladder fight after fight.
// Uses the game's own test hook window.__tk (G, player, enemy, startFight, onAction, usePower).
(() => {
  const T = () => window.__tk;
  let aimTol = 0.05, braceLead = 0, fights = 0;
  const el = id => document.getElementById(id);
  const visible = id => { const e = el(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const t = T(); if (!t) return true; const m = t.G.mode; return m === 'menu' || m === 'result' || m === 'intro'; },
    note: () => { const t = T(); if (!t) return 'loading'; const r = t.G.run || {}; return `fight ${fights}, stage ${(r.i || 0) + 1}, mode ${t.G.mode}, hp ${Math.round(t.player.hp)} vs ${Math.round(t.enemy.hp)}`; },
  };
  setInterval(() => {
    const t = T(); if (!t) return;
    const G = t.G, me = t.player;
    if (G.paused && visible('scrPause')) { el('scrPause').querySelector('button') && el('scrPause').querySelector('button').click(); return; }
    if (G.mode === 'menu') { fights++; t.startFight(Math.min(t.save.unlocked || 0, 9)); return; }
    if (G.mode === 'result') { const b = el('resNext'); if (b && !b.hidden) { fights++; b.click(); } else { fights++; t.startFight(0); } return; }
    if (G.mode === 'intro') { if (G.t > 0.6) t.onAction(0); return; }
    if (G.mode === 'aim' && G.att === me && !G.meter.stopped && G.meter.alpha > 0.5) {
      if (!me.usedTurn && me.inv && me.inv.length && Math.random() < 0.02) {   // a power-up now and then
        const idx = me.hp < me.maxHp * 0.5 && me.inv.includes('pizza') ? me.inv.indexOf('pizza') : me.inv.findIndex(k => k !== 'pizza');
        if (idx >= 0) t.usePower(me, idx);
      }
      if (Math.abs(G.meter.pos - 0.5) * 2 < aimTol) { t.onAction(0); aimTol = 0.03 + Math.random() * 0.2; }
      return;
    }
    if (G.mode === 'swing') {
      const r = G.ring;
      if (r && r.def === me && !r.locked && !r.done && !r.fake && r.t >= r.T - r.win.perfect * braceLead) {
        t.onAction(0); braceLead = 0.3 + Math.random() * 0.9;   // mostly perfect, sometimes just good
      }
      return;
    }
    if (G.mode === 'replay' && G.t > 2.5) t.onAction(0);   // let the slow-motion KO replay show, then move on
  }, 16);
})();
