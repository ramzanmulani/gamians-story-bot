// Doggone Dash (3D lane runner): reads the obstacles ahead in the runner's lane, then changes lane, jumps or
// slides like a sharp player, takes every corner, shoves rivals that run alongside and runs again after the
// results. The race state is private, so the bot notes the racer / obstacle / rolling-tyre arrays when the game
// itself sorts, finds or fills them (read only), and plays with the real keys.
(() => {
  const AP = Array.prototype, find = AP.find, sort = AP.sort, push = AP.push;
  let me = null, racers = [], obs = [], movers = [];
  AP.find = function (...a) { const r = find.apply(this, a); if (r && r.isPlayer === true && r.lane !== undefined) { me = r; racers = this; } return r; };
  AP.sort = function (...a) { if (this[0] && this[0].lanes && this[0].kind && this[0].s !== undefined) obs = this; return sort.apply(this, a); };
  AP.push = function (...a) { if (a[0] && a[0].type === 'tyre' && a[0].vs !== undefined) movers = this; return push.apply(this, a); };
  const $ = id => document.getElementById(id);
  const shown = id => $(id) && !$(id).hidden;
  const LANE = 2.2;
  const press = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
  let wait = 0, turnCd = 0, actCd = 0, laneCd = 0, dodges = 0;
  const covers = (ob, lane) => ob.lanes.includes(lane);
  const laneFree = (lane, s0, s1) => !obs.some(ob => ob.s >= s0 && ob.s <= s1 && ob.lanes.includes(lane) && ob.kind !== 'high' && !(ob.kind === 'low' && ob.lanes.length === 3));
  window.__demo = {
    ownsStart: true,
    inMenu: () => shown('menu') || shown('results') || shown('pause') || !me,
    note: () => me ? `run ${Math.round(me.s)}, ${$('hPos').textContent} place, ${dodges} dodges, score ${$('hScore').textContent}` : 'loading',
  };
  setInterval(() => {
    const dt = 0.05; turnCd -= dt; actCd -= dt; laneCd -= dt;
    if (shown('pause')) { $('resume').click(); return; }
    if (shown('menu')) { if ((wait += dt) > 0.6) { wait = 0; $('start').click(); } return; }
    if (shown('results')) { if ((wait += dt) > 1.5) { wait = 0; $('again').click(); } return; }
    if (!me || me.finished || me.stunT > 0) return;
    // corners: the game shows a turn sign, swipe that way once
    if (shown('turn') && turnCd <= 0) { press(/left/i.test($('turnTxt').textContent) ? 'ArrowLeft' : 'ArrowRight'); turnCd = 1.2; return; }
    const look = 6 + me.speed * 1.1;
    // lanes walled off by a cow, cart, puddle or banana skin coming up: steer to the nearest open lane, one step at a time
    const wall = (l, s0, s1) => obs.some(ob => ob.s >= s0 && ob.s <= s1 && ob.lanes.length < 3 && ob.lanes.includes(l) && ob.kind !== 'low' && ob.kind !== 'high');
    const next = obs.find(ob => ob.s - me.s > -0.5 && ob.s - me.s < look && ob.lanes.length < 3 && ob.lanes.includes(me.lane) && ob.kind !== 'low' && ob.kind !== 'high');
    if (next && laneCd <= 0) {
      const open = [-1, 0, 1].filter(l => !wall(l, next.s - 1.5, next.s + 3)).sort((x, y) => Math.abs(x - me.lane) - Math.abs(y - me.lane));
      if (open.length) { press(open[0] < me.lane ? 'ArrowLeft' : 'ArrowRight'); laneCd = 0.25; dodges++; return; }
    }
    // hurdles, ropes and banners across the lane: jump or slide at the right moment
    for (const ob of obs) {
      const d = ob.s - me.s;
      if (d < -1) continue; if (d > look) break;
      if (!covers(ob, me.lane) || (ob.kind !== 'low' && ob.kind !== 'high')) continue;
      if (ob.kind === 'high' && d < me.speed * 0.3 + 0.7 && actCd <= 0.2) { press('ArrowDown'); actCd = 0.5; dodges++; }
      else if (ob.kind === 'low' && d < me.speed * 0.3 + 0.6 && me.y <= 0.01 && actCd <= 0) { press('ArrowUp'); actCd = 0.35; dodges++; }
      break;
    }
    for (const mv of movers) {   // rolling tyres: hop over them
      if (!mv.active || mv.down || !covers(mv, me.lane)) continue;
      const d = mv.s - me.s;
      if (d > 0 && d < (me.speed + 8) * 0.32 + 0.5 && me.y <= 0.01 && actCd <= 0) { press('ArrowUp'); actCd = 0.35; dodges++; }
    }
    // shove a rival running right next to us
    if (racers.some(o => o !== me && !o.finished && Math.abs(o.s - me.s) < 1.4 && Math.abs(o.lat - me.lat) < 2.6) && me.pushCd <= 0 && Math.random() < 0.15) press('Space');
    // drift between free lanes now and then, like a player hunting sweets
    if (laneCd <= 0 && Math.random() < 0.01) {
      const l = me.lane + (Math.random() < 0.5 ? -1 : 1);
      if (l >= -1 && l <= 1 && laneFree(l, me.s, me.s + 16)) { press(l < me.lane ? 'ArrowLeft' : 'ArrowRight'); laneCd = 1; }
    }
  }, 50);
})();
