// Turret Top (rail shooter on a truck): swings the turret smoothly onto the nearest threat (enemy rockets first,
// then the boss core, then bots), fires in bursts so the gun never overheats, fires rockets at big targets,
// and goes on to the next district. Uses the game's test hook window.__TT and its own aim maths.
(() => {
  const H = () => window.__TT;
  const v = () => new THREE.Vector3();
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let tgt = null, idle = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); return !h || h.G.state !== 'play'; },
    note: () => { const h = H(); return h ? `district ${h.G.lv + 1}, score ${h.G.score}, kills ${h.G.kills}, armour ${Math.round(h.TRUCK.armor)}` : 'loading'; },
  };
  // pick what to shoot: incoming rockets, the boss core, then the closest bot that can be seen
  function pickTarget(h) {
    const cam = camera.position, list = [];
    for (const Q of h.PROJ) if (Q.kind === 'rocket' && Q.m) list.push({ p: Q.m.position.clone(), w: 0.4 });
    if (h.G.boss && h.G.boss.P && h.G.boss.P.core) list.push({ p: h.G.boss.P.core.getWorldPosition(v()), w: 0.6, big: true });
    for (const B of h.BOTS) {
      if (B.dead || (B.kind === 'window' && B.rise < 1)) continue;
      list.push({ p: botCenter(B, v()), w: 1, B, big: B.kind === 'boss' || B.kind === 'getaway' || B.kind === 'buggy' });
    }
    let best = null, bd = 1e9;
    for (const t of list) {
      const dist = t.p.distanceTo(cam); if (dist > 95) continue;
      // can the gun actually see it? a clear line counts much more than a bot behind a wall or a car
      const hit = h.castShot(new THREE.Ray(cam.clone(), t.p.clone().sub(cam).normalize()), dist + 2);
      const clear = t.B ? hit.kind === 'bot' && hit.B === t.B : hit.t >= dist - 1.5;
      const d = dist * t.w * (clear ? 1 : 3);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  setInterval(() => {
    const h = H(); if (!h) return;
    const G = h.G, T = h.TRUCK, I = h.INP;
    if (G.state === 'menu') { h.startLevel(Math.max(0, Math.min(h.SAVE.unlock - 1, h.LEVELS.length - 1))); return; }
    if (G.state === 'menuEnd') {                       // result card: next district after a win, same one after a loss
      h.startLevel(G.won && G.lv < h.LEVELS.length - 1 ? G.lv + 1 : G.lv); return;
    }
    if (G.state === 'pause') { pause(false); return; }
    if (G.state !== 'play') { I.fire = false; return; }
    tgt = pickTarget(h);
    const dt = 1 / 30;
    let wantYaw, wantPitch;
    if (tgt) {
      const d = tgt.p.clone().sub(camera.position);
      wantYaw = wrap(Math.atan2(d.x, d.z) - T.heading);
      wantPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      idle = 0;
    } else {                                          // nothing to shoot: look down the road, scanning a little
      idle += dt; wantYaw = Math.sin(idle * 0.6) * 0.5; wantPitch = 0.02;
    }
    const ey = wrap(wantYaw - I.yaw), ep = wantPitch - I.pitch;
    const rate = 3.6 * dt;                            // smooth, human-speed turret swing
    I.yaw += Math.max(-rate, Math.min(rate, ey * 0.5));
    I.pitch += Math.max(-rate, Math.min(rate, ep * 0.5));
    // pull the trigger when the crosshair is really on something worth shooting
    const look = h.castShot(h.aimRay(0), 120);
    const onTarget = tgt && (look.kind === 'bot' || look.kind === 'core' || look.kind === 'rocket' || (Math.abs(ey) < 0.03 && Math.abs(ep) < 0.03));
    if (T.over > 0 || T.heat > 0.85) I.fire = false;  // let the barrel cool instead of overheating
    else if (onTarget) I.fire = true;
    else if (T.heat < 0.3) I.fire = false;
    if (onTarget && tgt.big && T.rockCd <= 0) I.rocket = true;
  }, 1000 / 30);
})();
