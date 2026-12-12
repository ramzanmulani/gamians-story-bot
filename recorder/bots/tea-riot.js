// Tea Riot (lane battle card game): builds real pushes, taking turns between the two lanes: a tank at the
// back, support troops behind it, swarms at the bridge, a building in the middle for defence, and damage spells
// on the enemy tower once the push gets there. Each battle starts in the double-chai last minute and both sides
// get extra chai, so there is a lot going on. Starts the next battle after each result.
// Uses the game's test hook window.GullyWars (state, start, skipCount, setTime, setChai, deploy, skipTut, closeDialogs).
(() => {
  const TANK = /^(pehelwan|doodh|body|rickshaw)$/, BACK = /^(aunty|bhutta|chaiwala|tantrik|sadhu|kite)$/;
  const SWARM = /^(cricket|pigeon|dabba)$/, BUILD = /^(tyres|stall)$/, HIT = /^(mirchi|holi|monsoon)$/;
  const COST = { pehelwan: 5, cricket: 3, aunty: 3, doodh: 4, bhutta: 3, pigeon: 3, tyres: 3, mirchi: 4, dabba: 2, lathi: 2,
    chaiwala: 4, rickshaw: 4, stall: 5, tantrik: 5, laddoo: 2, kite: 4, holi: 4, sadhu: 4, monsoon: 4, body: 6 };
  let battles = 0, cards = 0, endAt = 0, lane = 3.5, pushAt = -99, tank = false;
  const H = () => window.GullyWars;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'battle' || !!s.dialog || s.phase === 'end'; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `battle ${battles}, crowns ${s.crowns}, towers ${s.towers}, cards ${cards}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state, now = performance.now() / 1000;
    if (s.screen !== 'battle' || s.phase === 'end' || s.phase === 'revive' || s.dialog === 'result') {
      if (!endAt) endAt = now;
      if (s.screen !== 'battle' || now - endAt > 2.5) { endAt = 0; h.start(); battles++; tank = false; pushAt = -99; }
      return;
    }
    endAt = 0;
    if (s.dialog) { h.closeDialogs(); return; }
    if (s.tut) h.skipTut();
    if (s.phase === 'count') { h.skipCount(); h.setTime(64); return; }   // straight into the last minute: double chai
    h.setChai(Math.min(10, Math.max(s.chai[0], s.chai[1]) + 1));   // demo pace: both sides get chai faster, so more clashes
    const tw = s.towers, chai = Math.min(10, s.chai[0] + 1);
    if (now - pushAt > 8) {                                  // a new push, in the other lane (both lanes stay busy)
      lane = lane < 9 ? 14.5 : 3.5;
      tank = false; pushAt = now;
    }
    const enemy = lane < 9 ? (tw[4] ? [3.5, 6.5] : [9, 3.2]) : (tw[5] ? [14.5, 6.5] : [9, 3.2]);
    const hand = s.hand.map((id, slot) => ({ id, slot, cost: COST[id] || 4 })).filter(c => c.cost <= chai);
    const pick = re => hand.find(c => re.test(c.id));
    let c = null, x = lane, y = 20;
    if (!tank && (c = pick(TANK))) { y = 20.5; tank = true; pushAt = now; }
    else if (tank && (c = pick(BACK))) y = 22;
    else if (tank && now - pushAt > 4 && (c = pick(HIT))) { [x, y] = enemy; }
    else if ((c = pick(SWARM))) y = 18;
    else if (chai >= 5 && (c = pick(BACK))) y = 19.5;
    else if (chai >= 6 && (c = pick(BUILD))) { x = 9; y = 21.5; }
    else if (chai >= 8 && hand.length) {                     // nearly full chai: never waste it
      c = hand.find(k => !/^(lathi|laddoo)$/.test(k.id)) || hand[0];
      if (HIT.test(c.id) || c.id === 'lathi') [x, y] = enemy; else if (c.id === 'laddoo') y = 12; else y = 19.5;
    }
    if (c && h.deploy(c.slot, x + (Math.random() - 0.5), y)) cards++;
  }, 700);
})();
