// Fort Knocks (tower defence): builds a mixed defence on the build spots that cover the most road, upgrades
// it during waves, calls waves early and runs at double speed so the road is always busy, fires the arrow rain
// and war cry when they are ready, then moves on to the next map after a win (or retries after a loss).
// Uses the game's own test hook window.KilaDefense (state, start, build, upgrade, callWave, spotXY, pathXY).
(() => {
  const K = () => window.KilaDefense;
  const ORDER = ['archer', 'cannon', 'sadhu', 'barracks', 'archer', 'rocket', 'cannon', 'sadhu', 'rocket', 'archer'];
  const COST = { archer: 70, cannon: 110, barracks: 90, sadhu: 120, rocket: 140 };
  let map = 0, ranked = null, rankedFor = '', tick = 0, maps = 0, endT = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const k = K(); if (!k) return true; const s = k.state; return s.screen !== 'play' || !!s.dialog || s.over; },
    note: () => { const k = K(); if (!k) return 'loading'; const s = k.state; return `map ${s.map + 1}, wave ${s.wave}/${s.nW}, lives ${s.lives}, gold ${s.gold}, towers ${s.towers.filter(Boolean).length}, kills ${s.kills}`; },
  };
  // spots ranked by how much road lies inside a tower's reach (screen space)
  function rank(k, s) {
    const a = k.worldXY(0, 0), b = k.worldXY(100, 0), reach = 1.35 * Math.abs(b.x - a.x);
    const road = [];
    for (let p = 0; p < 4; p++) { try { for (let f = 0.02; f < 1; f += 0.02) road.push(k.pathXY(p, f)); } catch (e) { break; } }
    const out = [];
    for (let i = 0; i < s.spots; i++) {
      const q = k.spotXY(i);
      out.push({ i, v: road.filter(r => Math.hypot(r.x - q.x, r.y - q.y) < reach).length });
    }
    return out.sort((x, y) => y.v - x.v).map(o => o.i);
  }
  const click = id => { const e = document.getElementById(id); if (e && e.offsetParent !== null) e.click(); };
  setInterval(() => {
    const k = K(); if (!k) return;
    const s = k.state; tick++;
    if (s.screen !== 'play' || (s.over && s.dialog)) {
      if (s.over) { endT++; if (endT < 4) return; if (s.won) map = Math.min(map + 1, 11); }
      endT = 0; k.closeDialogs();
      try { k.start(map, 'campaign'); } catch (e) { map = 0; k.start(0, 'campaign'); }
      k.endTutorial(); maps++; ranked = null; return;
    }
    if (s.dialog) { k.closeDialogs(); return; }
    if (s.over) return;
    const key = s.map + ':' + s.spots;
    if (!ranked || rankedFor !== key) { ranked = rank(k, s); rankedFor = key; }
    // build on the best free spot, or upgrade the weakest tower
    const built = s.towers.filter(Boolean).length;
    let want = ORDER[built % ORDER.length];
    if (s.gold < COST[want] && s.gold >= COST.archer) want = 'archer';   // never sit on gold
    const free = ranked.find(i => !s.towers[i]);
    const lv = i => +(s.towers[i] || 'x0').replace(/\D/g, '');
    const weakest = ranked.filter(i => s.towers[i] && lv(i) < 4).sort((x, y) => lv(x) - lv(y))[0];
    if (free !== undefined && (built < 5 || weakest === undefined || lv(weakest) >= 2) && s.gold >= COST[want]) k.build(free, want);
    else if (weakest !== undefined && s.gold >= 150) k.upgrade(weakest, Math.random() < 0.5 ? 0 : 1);
    // keep the road busy: call the next wave early while the current one is still marching
    if (s.wave < s.nW && s.enemies < 14 && built >= 2 && tick % 4 === 0) k.callWave();
    // double speed: more action per second of video
    const sp = document.getElementById('bSpeed');
    if (sp && sp.textContent.trim() === '1x' && tick % 4 === 0) sp.click();
    // big moments: arrow rain on the middle of the road, war cry when a crowd is in
    if (s.enemies >= 5 && tick % 10 === 0) {
      const btn = document.getElementById('bRain');
      if (btn && btn.classList.contains('ready')) {
        btn.click();
        const p = k.pathXY(0, 0.35 + Math.random() * 0.3);
        window.__demoQ.push(['click', p.x, p.y]);
      }
      const cry = document.getElementById('bCry');
      if (cry && cry.classList.contains('ready')) cry.click();
    }
  }, 500);
})();
