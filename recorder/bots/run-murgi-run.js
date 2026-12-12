// Run Murgi Run (3-lane runner): looks at the obstacles coming down the road and jumps low ones, slides under
// high ones, changes lane away from walls and chargers, turns at corner walls and throws eggs at chasers.
// The game lives in a closure with no test hook, so the bot picks up its obstacle list and player object
// the moment the game creates them (one-time wrappers on Array push / Object.assign), then plays with key events.
(() => {
  try { localStorage.setItem('murgi-run-tutdone', 'true'); } catch (e) { /* tutorial then plays normally */ }
  let O = null, P = null, runs = 0, nextMove = 0, now = 0, turned = null, v = 13;
  const lastZ = new WeakMap();
  const push0 = Array.prototype.push, assign0 = Object.assign;
  Array.prototype.push = function (...a) {
    const o = a[0];
    if (!O && o && o.obj && o.def && o.dims && 'lane' in o) { O = this; Array.prototype.push = push0; }
    return push0.apply(this, a);
  };
  Object.assign = function (t, s, ...r) {
    if (!P && s && 'prevLane' in s && 'slideT' in s) { P = t; Object.assign = assign0; }
    return assign0.call(this, t, s, ...r);
  };
  const $ = id => document.getElementById(id);
  const shown = id => { const e = $(id); return !!e && !e.hidden; };
  const key = k => { dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k })); dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k })); };
  const playing = () => !shown('menu') && !shown('over') && !shown('pause') && !shown('levels') && !shown('win') && !shown('shop');
  window.__demo = {
    ownsStart: true,
    inMenu: () => !playing(),
    note: () => `run ${runs}, score ${($('score') || {}).textContent || 0}, ${O ? O.length : '-'} obstacles`,
  };
  const kind = o => o.def.turn ? 'turn' : o.dims.y0 >= 1 ? 'high' : o.dims.y1 <= 1 ? 'low' : 'block';
  setInterval(() => {
    now += 30;
    if (!playing()) {
      if (now < nextMove) return;
      nextMove = now + 1500;
      const b = ['startBtn', 'againBtn', 'resumeBtn', 'nextBtn', 'lvBack'].map($).find(e => e && e.offsetParent);
      if (b) { b.click(); runs += /start|again/.test(b.id) ? 1 : 0; }
      return;
    }
    if (!O || !P) return;
    const ahead = O.filter(o => o.obj.position.z > -30 && o.obj.position.z < 0.8);
    for (const o of ahead) {            // road speed, from how fast still obstacles come closer
      const z0 = lastZ.get(o), z1 = o.obj.position.z; lastZ.set(o, z1);
      if (z0 !== undefined && !o.def.charge && !o.def.hunt && !o.proj && z1 > z0) v += ((z1 - z0) / 0.03 - v) * 0.2;
    }
    // corner wall: turn toward its arrow once it is inside the turn window
    const wall = ahead.find(o => o.def.turn && o.obj.position.z > -20);
    if (wall && turned !== wall) { turned = wall; key(wall.dir === 'R' || (wall.dir === 'B' && Math.random() < 0.5) ? 'ArrowRight' : 'ArrowLeft'); return; }
    const near = l => ahead.filter(o => !o.def.turn && o.lane === l).sort((a, b) => b.obj.position.z - a.obj.position.z)[0];
    const o = near(P.lane);
    if (!o) return;
    const z = o.obj.position.z, k = kind(o), fast = o.def.charge || o.def.hunt;
    if (fast && z < -14 && P.eggs > 0 && Math.random() < 0.05) key('e');
    if (k === 'block' || fast) {
      if (now < nextMove || z < -(fast ? v * 1.6 : v * 0.9 + 3)) return;
      // pick the side lane whose nearest thing is passable or farthest away
      const opts = [P.lane - 1, P.lane + 1].filter(l => l >= 0 && l <= 2).map(l => {
        const n = near(l); return { l, v: !n ? 99 : kind(n) !== 'block' && !n.def.charge && !n.def.hunt ? 50 + n.obj.position.z : -n.obj.position.z };
      }).sort((a, b) => b.v - a.v);
      if (opts[0]) { key(opts[0].l < P.lane ? 'ArrowLeft' : 'ArrowRight'); nextMove = now + 250; }
    } else if (k === 'low' && z > -(v * 0.3 + 0.7) && P.grounded) key('ArrowUp');
    else if (k === 'high' && z > -(v * 0.4 + 1) && P.slideT <= 0.1) key('ArrowDown');
  }, 30);
})();
