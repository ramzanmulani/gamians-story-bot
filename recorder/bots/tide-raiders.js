// Tide Raiders (pirate ship battles): sails like a captain. Hunts the nearest enemy ship and circles it side-on
// so the cannons fire broadsides, grabs power-ups and loot between fights, steers around islands, uses the dash
// and the barrage, takes level-up upgrades, and sets sail again after sinking.
// The game hides its state, so the bot notes the ships, islands and loot lists when the game first fills them.
(() => {
  let ships = null, islands = [], loot = [], player = null, side = 1, sideT = 0, sails = 0;
  const push0 = Array.prototype.push;
  Array.prototype.push = function (a) {
    if (a && typeof a === 'object') {
      if (a.team && a.trail) { ships = this; if (a.team === 'player') player = a; }
      else if (a.cr && a.kind) islands = this;
      else if (a.ph !== undefined && a.life && a.type) loot = this;
    }
    return push0.apply(this, arguments);
  };
  const $ = id => document.getElementById(id);
  const shown = id => $(id) && !$(id).hidden;
  const key = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
  const inPlay = () => shown('hud') && !shown('menu') && !shown('over') && !shown('choose') && !shown('pause');
  window.__demo = {
    ownsStart: true,
    inMenu: () => !inPlay(),
    note: () => player ? `voyage ${sails}, level ${player.level}, hp ${Math.round(player.hp)}/${player.maxHp}` : 'loading',
  };
  const islandAhead = (x, y, a, dist) => islands.find(i => Math.hypot(x + Math.cos(a) * dist - i.x, y + Math.sin(a) * dist - i.y) < i.r + 55);
  setInterval(() => {
    if (shown('menu') || shown('over')) { const b = $(shown('menu') ? 'btnStart' : 'btnAgain'); if (b) { sails++; b.click(); } return; }
    if (shown('pause')) { $('btnResume').click(); return; }
    if (shown('choose')) { key('Digit' + (1 + Math.floor(Math.random() * 3))); return; }
    if (!inPlay() || !player || !player.alive || !ships) return;
    if (shown('btnUp')) { key('KeyU'); return; }                 // level up waiting: pick an upgrade
    const p = player, now = performance.now();
    if (now > sideT) { side = -side; sideT = now + 6000 + Math.random() * 5000; }
    let foe = null, fd = 1e9;
    for (const s of ships) if (s.team === 'enemy' && s.alive) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < fd) { fd = d; foe = s; } }
    let goal = null;
    for (const l of loot) {                                       // power-ups first, then coins and barrels close by
      const d = Math.hypot(l.x - p.x, l.y - p.y), lim = l.type === 'pw' ? 650 : (fd > p.range ? 380 : 160);
      if (d < lim && (!goal || d < goal.d)) goal = { x: l.x, y: l.y, d };
    }
    let desired;
    if (foe && fd < 1600 && !(goal && fd > p.range * 0.9)) {
      const ang = Math.atan2(foe.y - p.y, foe.x - p.x), R = p.range * 0.7;
      desired = fd > R * 1.3 ? ang + side * 0.2 : fd < R * 0.55 ? ang + side * Math.PI * 0.65 : ang + side * Math.PI / 2;
      if (p.hp < p.maxHp * 0.25 && fd < R) desired = ang + Math.PI;  // badly hurt: run for it
      if (fd < p.range * 1.2) key('KeyE');                          // barrage when it is ready
      if (fd > p.range * 1.6) key('ShiftLeft');                     // dash in
    } else if (goal) desired = Math.atan2(goal.y - p.y, goal.x - p.x);
    else if (foe) desired = Math.atan2(foe.y - p.y, foe.x - p.x);
    else desired = p.a;
    const isl = islandAhead(p.x, p.y, desired, 110 + p.len) || islandAhead(p.x, p.y, p.a, 80 + p.len);
    if (isl) { const cross = Math.cos(p.a) * (isl.y - p.y) - Math.sin(p.a) * (isl.x - p.x); desired = p.a + (cross > 0 ? -1.3 : 1.3); }
    // steer with the mouse: hold it down 300 px from the ship in the wanted direction
    const z = Math.max(0.55, Math.min(1.6, Math.min(innerWidth, innerHeight) / 370));
    const sx = innerWidth / 2 - p.vx * 0.35 * z, sy = innerHeight / 2 - p.vy * 0.35 * z;
    const cv = $('game');
    cv.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, pointerId: 1, bubbles: true,
      clientX: sx + Math.cos(desired) * 300, clientY: sy + Math.sin(desired) * 300 }));
  }, 50);
})();
