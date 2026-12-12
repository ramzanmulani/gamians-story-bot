// Salad Siege (lane defence): picks up every Spice and coin drop, plants Basil at the back for income,
// shooters in the lanes zombies walk down, walls in front of the closest ones and a Lemon Bomb on a crowd,
// all through the seed keys and roof taps (normal costs and cooldowns). Next level / Try again on the result
// cards. Uses the game's test hook window.SVZ for state, positions and the first level start.
(() => {
  const V = () => window.SVZ;
  const $ = id => document.getElementById(id);
  const tap = (x, y) => {                               // a tap on the roof canvas (pick up a drop / plant the chosen seed)
    const el = document.getElementById('game'); if (!el) return;
    const o = { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
  };
  const key = k => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); };
  const act = a => { const b = document.querySelector(`[data-act="${a}"]:not([disabled])`); if (b && b.offsetParent !== null) { b.click(); return true; } return false; };
  const SHOOT = ['coconut', 'double', 'ice', 'pyaaz', 'mirchi'], WALL = ['lauki', 'karela'];
  let occ = {}, wait = 0, started = false, planted = 0, nextPlant = 0, t = 0, boosted = false, hurry = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const v = V(); if (!v) return true; const s = v.state; return s.screen !== 'play' || !!s.dialog || s.phase !== 'play'; },
    note: () => { const v = V(); if (!v) return 'loading'; const s = v.state; return `level ${s.level}, wave ${s.wave}/${s.waves}, spice ${s.haldi}, ${s.plants} plants, ${s.kills} kills`; },
  };
  setInterval(() => {
    t += 0.1;
    const v = V(); if (!v) return;
    const s = v.state;
    if (s.dialog) {                                       // result / seed pick / reward cards
      if ((wait += 0.1) < 1.2) return; wait = 0;
      if (['next', 'go', 'revive', 'restart', 'claimLogin', 'resume', 'back'].some(act)) occ = {};
      return;
    }
    if (s.screen === 'menu') {
      if ((wait += 0.1) < 0.5) return; wait = 0;
      v.skipTut(); if (!started && s.prog < 2) v.prog(2);   // a player who already cleared the two intro rooftops
      started = true; occ = {}; v.level(Math.max(2, Math.min(s.prog, 3)));
      return;
    }
    if (s.screen !== 'play' || s.phase !== 'play') return;
    // normal speed only (the 2x button makes freshly planted sprites flash huge); instead start with some saved
    // Spice and call the next wave early whenever the roof goes quiet, so there is always a fight on screen
    if (s.plants === 0 && s.wave === 0 && !boosted) { boosted = true; v.haldi(500); hurry = t; }
    if (s.plants > 0) boosted = false;
    if (t - hurry > 4 && s.zombies < 7 && s.wave < s.waves) { hurry = t; v.wave(); }
    // grid geometry from the hook
    const p00 = v.pos(0, 0), p10 = v.pos(1, 0), p01 = v.pos(0, 1);
    const th = p10.y - p00.y, tw = p01.x - p00.x, by = p00.y - 0.8 * th, bx = p00.x, sz = Math.min(tw * 0.98, th * 1.12);
    const cell = (lane, col) => [bx + (col + 0.5) * tw, by + (lane + 0.5) * th];
    // 1) pick up drops (two per tick looks like quick tapping)
    const drops = v.drops().filter(d => d.kind !== 'reward').slice(0, 2);
    if (drops.length) { drops.forEach(d => tap(d.x, d.y)); return; }
    if (s.mode === 'whack') { const z = v.zpos()[0]; if (z) tap(z.x, z.y); return; }
    if (t < nextPlant) return;
    // 2) zombies per lane and how close they are
    const zs = v.zpos().map(z => ({ lane: Math.floor((z.y + 0.7 * sz - by) / th), col: (z.x - bx) / tw }));
    const lanes = [0, 1, 2, 3, 4].filter(l => !(s.level === '1-1' && l !== 2) && !(s.level === '1-2' && (l < 1 || l > 3)));
    const free = (l, c) => !occ[l + ',' + c] || t - occ[l + ',' + c] > 40;
    const cards = [...document.querySelectorAll('#bar .seed[data-seed]')].filter(b => b.dataset.seed !== 'shovel' && !b.classList.contains('na'))
      .map(b => ({ b, type: (b.querySelector('canvas') || {}).dataset ? b.querySelector('canvas').dataset.p : '' }));
    const has = list => cards.find(c => list.includes(c.type));
    let pick = null, where = null;
    const danger = zs.filter(z => z.col < 4.5).sort((a, b) => a.col - b.col)[0];
    const crowd = zs.find(z => zs.filter(o => o.lane === z.lane && Math.abs(o.col - z.col) < 1.5).length >= 3 && z.col < 7);
    const shooters = l => [1, 2, 3, 4].filter(c => !free(l, c)).length;
    if ((crowd || danger) && has(['nimbu'])) { const z = crowd || danger; pick = has(['nimbu']); where = [z.lane, Math.max(0, Math.min(8, Math.round(z.col)))]; }
    else if (danger && has(WALL) && free(danger.lane, Math.max(5, Math.ceil(danger.col) - 1))) { pick = has(WALL); where = [danger.lane, Math.max(5, Math.ceil(danger.col) - 1)]; }
    else {
      const sun = has(['tulsi']), gun = has(SHOOT);
      const sunCol = c => lanes.find(l => free(l, c));
      const needSun = lanes.filter(l => !free(l, 0)).length < lanes.length || (s.haldi < 200 && lanes.filter(l => !free(l, 1)).length < Math.min(2, lanes.length));
      // lanes with zombies and the fewest shooters first, then every open lane
      const order = lanes.slice().sort((a, b) => (shooters(a) - 2 * zs.filter(z => z.lane === a).length) - (shooters(b) - 2 * zs.filter(z => z.lane === b).length));
      const gl = order.find(l => [1, 2, 3, 4].some(c => free(l, c)) && (shooters(l) < 1 || zs.some(z => z.lane === l)));
      if (gun && gl !== undefined && (zs.length || !needSun || !sun)) { pick = gun; where = [gl, [1, 2, 3, 4].find(c => free(gl, c))]; }
      else if (sun && needSun) { const c = sunCol(0) !== undefined ? 0 : 1, l = sunCol(c); if (l !== undefined) { pick = sun; where = [l, c]; } }
      else if (gun && gl !== undefined) { pick = gun; where = [gl, [1, 2, 3, 4].find(c => free(gl, c))]; }
    }
    if (!pick || !where) return;
    key(String(+pick.b.dataset.seed + 1));                  // choose the seed card (number key)
    const [x, y] = cell(where[0], where[1]);
    tap(x, y);                                              // and plant it
    occ[where[0] + ',' + where[1]] = t; planted++;
    nextPlant = t + 0.6;
  }, 100);
})();
