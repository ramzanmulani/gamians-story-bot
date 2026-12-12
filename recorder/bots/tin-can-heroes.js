// Tin Can Heroes (top-down mech shooter): follows the game's own path to the nearest enemy or objective, circles
// and strafes at fighting range while the aim assist locks on and fires, adds the second weapon and the special
// ability in fights, backs off when hurt, and goes from mission to mission. Uses the game's hook window.__rr.
(() => {
  const H = () => window.__rr;
  let side = 1, t = 0, waitT = 0, mi = 0, alt = 0, abT = 4, wins = 0;
  const click = a => { const b = document.querySelector(`[data-act="${a}"]`); if (b && !b.disabled) { b.click(); return true; } return false; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state(); return s.screen !== 'play' || !!s.dlg || !!s.over; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state(); return `mission ${mi + 1}, wave ${s.wave}, score ${s.score}, hp ${s.player ? Math.round(s.player.hp) : 0}, wins ${wins}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state(), dt = 0.1; t += dt;
    if (s.screen !== 'play' || s.dlg || s.over) {
      h.stick(null); h.fire(1, false);
      if ((waitT += dt) < (s.dlg ? 1.5 : 0.4)) return;
      waitT = 0;
      if (s.dlg === 'reboot') { if (!click('rebootFree')) click('giveUp'); return; }
      if (s.dlg) { if (click('nextMission')) { mi = Math.min(29, mi + 1); wins++; } else if (!click('again')) { h.start({ mode: 'camp', mi }); h.skipTut(); } return; }
      if (s.screen !== 'play') { h.start({ mode: 'camp', mi }); h.skipTut(); }
      return;
    }
    waitT = 0;
    const n = h.near();
    if (!n || !s.player || !s.player.alive) { h.stick(null); return; }
    if (Math.random() < 0.015) side = -side;
    let dx, dy;
    if (n.hp < 0.3 && n.d < 320) { dx = -n.dx + n.dy * side * 0.5; dy = -n.dy - n.dx * side * 0.5; }   // hurt: back off
    else if (n.d > 230) { dx = n.dx; dy = n.dy; }                                                    // close in along the path
    else { const k = n.d < 130 ? -0.6 : 0.15; dx = -n.dy * side + n.dx * k; dy = n.dx * side + n.dy * k; }   // circle and strafe
    const l = Math.hypot(dx, dy) || 1; h.stick(dx / l, dy / l);
    const fight = n.d < 380;
    alt = (alt + dt) % 2.6; h.fire(1, fight && alt < 0.8);                                          // second weapon in bursts
    if (fight && (abT -= dt) <= 0) { h.ab(); abT = 7 + Math.random() * 3; }
  }, 100);
})();
