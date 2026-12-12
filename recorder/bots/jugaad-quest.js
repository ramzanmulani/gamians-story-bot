// Jugaad Quest (top-down action RPG): makes a level 5 wrestler hero with two computer buddies, starts in the
// Mango Grove and clears it camp by camp: walks to the next camp, closes in, swings, uses Ground Slam and
// Mace Tornado on crowds, drinks chai when hurt, then takes on the boss and moves east to the next zone.
// Drives the game's own input object (IN: thumbstick, attack button, key presses) and reads G / P / S.
(() => {
  let stuckT = 0, detour = 0, detourA = 0, lastX = 0, lastY = 0, started = false;
  const ok = () => typeof G !== 'undefined' && typeof IN !== 'undefined' && typeof startGame === 'function';
  window.__demo = {
    ownsStart: true,
    inMenu: () => !ok() || G.mode !== 'play' || !P || (typeof dlgOpen !== 'undefined' && dlgOpen) || (typeof panelOpen !== 'undefined' && panelOpen),
    note: () => ok() && S && P ? `zone ${G.zi}, level ${S.lvl}, kills ${S.kills}, hp ${Math.round(P.hp)}/${P.mhp}, foes ${G.en.filter(e => !e.dead).length}` : 'loading',
  };
  const stick = (x, y) => { const l = Math.hypot(x, y) || 1; IN.joy.on = true; IN.joy.x = x / l; IN.joy.y = y / l; };
  const stop = () => { IN.joy.on = false; IN.joy.x = IN.joy.y = 0; };
  setInterval(() => {
    if (!ok()) return;
    if (G.mode !== 'play' || !S || !P) {
      if (started) return;
      started = true;
      const s = newSave('pehelwan', 'Bholu Jr');
      s.flags.intro = 1; s.zone = 1; s.buddies = true;
      startGame(0, s);
      gainXp(xpNext(1) + xpNext(2) + xpNext(3) + xpNext(4));          // a seasoned hero: both skills unlocked
      while (S.pts > 0) spendPoint(S.pts % 2 ? 'STR' : 'VIT');
      P.hp = P.mhp; derive();
      return;
    }
    if (typeof dlgOpen !== 'undefined' && dlgOpen) { closeDlg(); return; }
    if (typeof panelOpen !== 'undefined' && panelOpen) { closePanel(); return; }
    IN.atkHeld = false;
    if (P.down) { stop(); return; }
    if (P.hp < P.mhp * 0.4 && S.chai > 0 && P.chaiCd <= 0) IN.pressed.add('KeyQ');
    const live = G.en.filter(e => !e.dead);
    let e = null, bd = 1e12;
    for (const x of live) { const d = dist2(x.x, x.y, P.x, P.y) * (x.st === 'chase' ? 0.6 : 1); if (d < bd) { bd = d; e = x; } }
    let tx, ty;
    if (e && bd < 560 * 560) {                         // fight: close in, swing, skills on crowds
      const A = CLASSES[S.cls].atk, d = Math.sqrt(dist2(e.x, e.y, P.x, P.y));
      tx = e.x; ty = e.y;
      if (d < A.range + e.r + 8) { IN.atkHeld = true; tx = null; }
      const crowd = live.filter(x => dist2(x.x, x.y, P.x, P.y) < 170 * 170).length;
      if (crowd >= 2 || e.boss) { IN.pressed.add('Digit1'); if (crowd >= 3 || e.boss) IN.pressed.add('Digit2'); }
    } else if (e) {                                    // walk to the nearest camp that still has foes
      tx = e.x; ty = e.y;
    } else {                                           // zone clear: head for the east exit
      const ex = G.map.exits.find(x => x.side === 'e');
      if (ex) { tx = ex.x + 40; ty = ex.y; }
    }
    if (tx == null) { stop(); return; }
    // simple unstick: if we barely moved while walking, side-step for a moment
    const moved = Math.hypot(P.x - lastX, P.y - lastY); lastX = P.x; lastY = P.y;
    if (detour > 0) { detour -= 50; stick(Math.cos(detourA), Math.sin(detourA)); return; }
    stuckT = moved < 1.5 ? stuckT + 50 : 0;
    const a = Math.atan2(ty - P.y, tx - P.x);
    if (stuckT > 500) { stuckT = 0; detour = 600; detourA = a + (Math.random() < 0.5 ? 1.6 : -1.6); }
    stick(Math.cos(a), Math.sin(a));
  }, 50);
})();
