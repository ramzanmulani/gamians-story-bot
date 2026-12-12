// Bow Bro (room-by-room archer): the hero shoots by itself while standing still, so the bot plays the classic
// rhythm: plant and shoot for a moment, then dash a few steps to a safer spot away from the monsters, and
// repeat. When a room is clear it picks a skill, greets the angel / devil, walks through the open gate and on
// to the next room. Damage is switched off (the game's own test switch) so the reel never shows a death screen.
// Uses the game's test hook window.VeerTeer (state, god, skipTut); dialogs go through their data-act buttons.
(() => {
  const T = 44, COLS = 9, ROWS = 13, DOORC = 4;
  let runs = 0, wait = 0, mode = 'shoot', modeT = 0, goal = null, room = 0;
  const held = {};
  const V = () => window.VeerTeer;
  const key = (k, down) => { if (!!held[k] === down) return; held[k] = down;
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true })); };
  const steer = (dx, dy) => { const m = Math.hypot(dx, dy) || 1, x = dx / m, y = dy / m;
    key('ArrowLeft', x < -0.38); key('ArrowRight', x > 0.38); key('ArrowUp', y < -0.38); key('ArrowDown', y > 0.38); };
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  const enemies = s => s.ens.map(t => { const m = /@(-?\d+),(-?\d+)/.exec(t); return m ? { x: +m[1], y: +m[2] } : null; }).filter(Boolean);
  // next waypoint on the shortest walkable path (walls and water block) from the hero to a grid cell
  function nextStep(s, gc, gr) {
    const free = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !'12'.includes(s.grid[r * COLS + c]);
    const hc = Math.max(0, Math.min(COLS - 1, Math.floor(s.hero.x / T))), hr = Math.max(0, Math.min(ROWS - 1, Math.floor(s.hero.y / T)));
    const prev = new Map([[hr * COLS + hc, -1]]), q = [hr * COLS + hc];
    while (q.length) { const i = q.shift(), c = i % COLS, r = (i / COLS) | 0; if (c === gc && r === gr) break;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (r + dr) * COLS + c + dc;
        if (free(c + dc, r + dr) && !prev.has(n)) { prev.set(n, i); q.push(n); } } }
    let i = gr * COLS + gc; if (!prev.has(i)) return null;
    while (prev.get(i) !== hr * COLS + hc && prev.get(i) !== -1) i = prev.get(i);
    return { x: (i % COLS) * T + T / 2, y: ((i / COLS) | 0) * T + T / 2 };
  }
  // a nearby open cell that keeps a good distance from every monster
  function safeSpot(s, ens) {
    let best = null, bs = -1e9;
    for (let k = 0; k < 24; k++) {
      const c = (Math.random() * COLS) | 0, r = 3 + ((Math.random() * (ROWS - 3)) | 0);
      if ('12'.includes(s.grid[r * COLS + c])) continue;
      const x = c * T + T / 2, y = r * T + T / 2;
      const d = Math.min(...ens.map(e => Math.hypot(e.x - x, e.y - y)), 400);
      const sc = Math.min(d, 190) - 0.5 * Math.hypot(x - s.hero.x, y - s.hero.y);
      if (sc > bs) { bs = sc; best = { c, r }; }
    }
    return best;
  }
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const v = V(); if (!v) return true; const s = v.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const v = V(); if (!v) return 'loading'; const s = v.state; return `run ${runs}, room ${s.room}, ${s.kind}, enemies ${s.enemies}, ${s.dialog || mode}`; },
  };
  setInterval(() => {
    const v = V(); if (!v) return;
    const s = v.state; wait++;
    if (s.dialog) {
      steer(0, 0);
      if (wait < 8) return;                                     // let each card show for a moment
      wait = 0;
      const d = s.dialog, card = document.getElementById('card');
      if (d === 'skill' || d === 'angel' || d === 'devil') { const c = card && card.querySelectorAll('.skc'); if (c && c.length) c[(Math.random() * c.length) | 0].click(); else act('npcLeave'); }
      else if (d === 'revive') act('reviveNo');
      else if (d === 'over') { runs++; act('again'); }
      else if (d === 'victory') { runs++; act('nextCh'); }
      else if (d === 'pause') act('resume');
      else act('back');
      return;
    }
    if (s.screen === 'menu') { if (wait > 6) { wait = 0; runs++; v.skipTut(); v.god(true); act('play'); } return; }
    if (s.screen !== 'play' || !s.hero || s.trans || s.dead) { steer(0, 0); return; }
    v.god(true);
    if (s.room !== room) { room = s.room; mode = 'shoot'; modeT = 6; }
    const ens = enemies(s), h = s.hero;
    if (s.enemies > 0 && ens.length) {
      const near = Math.min(...ens.map(e => Math.hypot(e.x - h.x, e.y - h.y)));
      modeT--;
      if (mode === 'shoot' && (modeT <= 0 || near < 60)) { mode = 'move'; modeT = 4 + ((Math.random() * 3) | 0); goal = safeSpot(s, ens); }
      else if (mode === 'move' && modeT <= 0) { mode = 'shoot'; modeT = 8 + ((Math.random() * 5) | 0); }
      if (mode === 'move' && goal) { const p = nextStep(s, goal.c, goal.r); if (p && Math.hypot(p.x - h.x, p.y - h.y) > 6) { steer(p.x - h.x, p.y - h.y); return; } }
      steer(0, 0); return;                                    // planted: the bow fires on its own
    }
    // room clear: visit the angel / devil, then out through the gate
    if (s.npc && !s.npc.done) { steer(s.npc.x - h.x, s.npc.y - h.y); return; }
    if (!s.clear || s.pendLv > 0 || s.door < 1) { steer(0, 0); return; }
    if (Math.abs(h.x - (DOORC * T + T / 2)) < 10 && h.y < T * 1.2) { steer(0, -1); return; }
    const p = nextStep(s, DOORC, 0);
    if (p) steer(p.x - h.x, (Math.abs(p.x - h.x) < 8 && p.y < h.y) ? -1 : p.y - h.y); else steer(DOORC * T + T / 2 - h.x, -1);
  }, 100);
})();
