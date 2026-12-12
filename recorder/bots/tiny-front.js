// Tiny Front (top-down toy soldier battle over zones A B C): starts a quick match through the test hook
// window.__TF and plays the objective like a player: runs to the next zone it does not own, holds it, and
// fights on the way. The game's auto-aim picks the nearest enemy in front, the bot holds the trigger while a
// soldier is in range, circles around close enemies, keeps clear of tanks and lobs grenades at them (and at
// groups), and side-steps when it gets stuck on scenery. Movement keys are held for a while (8 directions, camera relative), not toggled.
(() => {
  const T = () => window.__TF;
  let holdT = 0, keysOn = [], last = null, still = 0, dodge = 0, dodgeA = 0, circle = 1, nadeT = 3, endT = 0;
  const vis = id => { const e = document.getElementById(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const t = T(); return !t || t.game.state !== 'play' || t.player.dead || vis('pausew') || vis('mbrief'); },   // respawn wait is cut too
    note: () => { const t = T(); if (!t) return 'loading'; const s = t.stats || {};
      return `${t.game.state}, tickets ${t.tickets[0]}-${t.tickets[1]}, zones ${t.ZONES.map(z => z.owner).join('/')}, kills ${s.kills}, caps ${s.caps}, deaths ${s.deaths}`; },
  };
  const setKeys = (t, list) => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) t.keys[k] = list.includes(k); keysOn = list; };
  // world direction -> held keys (camera relative, snapped to 8 directions)
  const keysFor = (t, a) => {
    const c = Math.cos(t.cam.yaw), s = Math.sin(t.cam.yaw), wx = Math.sin(a), wz = Math.cos(a);
    const ix = wx * c - wz * s, iy = -wx * s - wz * c, l = [];
    if (iy > 0.38) l.push('KeyW'); if (iy < -0.38) l.push('KeyS'); if (ix > 0.38) l.push('KeyD'); if (ix < -0.38) l.push('KeyA');
    return l;
  };
  setInterval(() => {
    const t = T(); if (!t) return;
    if (vis('pausew')) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyP', key: 'p' })); return; }
    if (t.game.state !== 'play') {                  // menu or result card: a new quick match
      setKeys(t, []); t.hold.f1 = t.hold.f2 = false;
      if ((endT += 0.1) > (t.game.state === 'result' ? 1.2 : 0.3)) { endT = 0; t.startMatch({}); }
      return;
    }
    endT = 0;
    const P = t.player;
    if (P.dead) { setKeys(t, []); t.hold.f1 = false; return; }
    const foes = t.units.filter(u => u.team !== P.team && !u.dead && u.active !== false && !(u.dance > 0));
    let near = null, nd = 1e9, crowd = 0, tank = null, td = 1e9;
    for (const u of foes) { const d = Math.hypot(u.x - P.x, u.z - P.z);
      if (u.kind === 'soldier') { if (d < nd) { nd = d; near = u; } if (d < 22) crowd++; }
      else if (d < td) { td = d; tank = u; } }
    t.hold.f1 = nd < 24;                             // rifle only at soldiers (bullets bounce off armour)
    // grenades: at a vehicle in throwing range, or into a group of soldiers
    if ((nadeT -= 0.1) <= 0 && ((tank && td > 7 && td < 22) || (crowd >= 2 && nd > 7 && nd < 20))) { t.hold.f2 = true; nadeT = 3 + Math.random() * 3; } else t.hold.f2 = false;
    // stuck on a wall, rock or tree: side-step for a moment
    if (last && keysOn.length) { const m = Math.hypot(P.x - last.x, P.z - last.z); still = m < 0.15 ? still + 1 : 0; }
    last = { x: P.x, z: P.z };
    if (still >= 4) { still = 0; dodge = 0.9; dodgeA = P.face + (Math.random() < 0.5 ? 1.8 : -1.8); holdT = 0; }
    if (dodge > 0) { dodge -= 0.1; setKeys(t, keysFor(t, dodgeA)); return; }
    if ((holdT -= 0.1) > 0) return;                  // keep the same keys for a little while
    holdT = 0.35;
    const zone = t.ZONES.find(z => z.owner !== P.team) || t.ZONES[1];
    const zd = Math.hypot(zone.x - P.x, zone.z - P.z), toZone = Math.atan2(zone.x - P.x, zone.z - P.z);
    let a;
    const hurt = P.hp < P.maxHp * 0.35, home = t.ZONES.filter(z => z.owner === P.team).sort((p, q) => Math.hypot(p.x - P.x, p.z - P.z) - Math.hypot(q.x - P.x, q.z - P.z))[0];
    if (hurt && near && nd < 16 && home) a = Math.atan2(home.x - P.x, home.z - P.z);   // low health: fall back to a zone we hold
    else if (tank && td < 13) a = Math.atan2(P.x - tank.x, P.z - tank.z) + circle * 0.7;   // keep clear of tank shells
    else if (near && nd < 9) { if (Math.random() < 0.15) circle = -circle; a = Math.atan2(near.x - P.x, near.z - P.z) + circle * (nd < 5 ? 2.2 : 1.5); }   // circle close enemies
    else if (zd > 4) a = toZone;                     // head for the zone, shooting on the way
    else if (near && nd < 26) { setKeys(t, []); return; }   // on the zone with enemies near: stand and fight
    else a = toZone + Math.PI / 2 * circle + (zd < 2 ? Math.PI / 2 : 0);   // stroll around inside the zone
    setKeys(t, keysFor(t, a));
  }, 100);
})();
