// Knuckle Sandwich (2D fighter): plays Story mode. Walks in, chains jabs into kicks, throws specials and grabs,
// blocks when the rival swings, jumps in now and then, and takes the next fight (or a free revive / retry)
// from the result cards. Reads the game's test hook window.__AF.state() and plays with the real keys.
(() => {
  const AF = () => window.__AF;
  const st = () => { try { return AF() && AF().state(); } catch (e) { return null; } };
  const ev = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const held = new Set();
  const hold = (code, on) => { if (on && !held.has(code)) { held.add(code); ev('keydown', code); } else if (!on && held.has(code)) { held.delete(code); ev('keyup', code); } };
  const tap = code => { ev('keydown', code); ev('keyup', code); };
  const act = a => { const b = document.querySelector(`[data-act="${a}"]:not([disabled])`); if (b && b.offsetParent !== null) { b.click(); return true; } return false; };
  let blockT = 0, combo = [], comboT = 0, jumpT = 0, wait = 0, hits = 0;
  const releaseAll = () => [...held].forEach(c => hold(c, false));
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = st(); return !s || s.screen !== 'fight' || !!s.dlg || s.mode === 'demo'; },
    note: () => { const s = st(); return s ? `${s.screen} ${s.mode || ''} round ${s.round}, hp ${s.hpA}-${s.hpB}, wins ${s.winsA}-${s.winsB}, ${s.hits} hits` : 'loading'; },
  };
  setInterval(() => {
    const s = st(); if (!s) return;
    if (s.dlg) {                                          // dialogs: skip tutorial, take rewards, revive, next fight
      releaseAll();
      if ((wait += 0.05) < 1) return; wait = 0;
      ['tutSkipD', 'loginClaim', 'revFree', 'revNo', 'again', 'survNext', 'resume', 'back'].some(act);
      return;
    }
    if (s.screen === 'menu') { releaseAll(); if ((wait += 0.05) > 0.6) { wait = 0; act('mode:story') || act('quick'); } return; }
    if (s.screen === 'sel') { if ((wait += 0.05) > 0.6) { wait = 0; act('selGo'); } return; }
    if (s.screen === 'vs') { if ((wait += 0.05) > 0.8) { wait = 0; act('vsGo'); } return; }
    if (s.screen !== 'fight' || s.phase !== 'fight') { releaseAll(); return; }
    const dist = Math.abs(s.xB - s.xA), to = s.xB > s.xA ? 'ArrowRight' : 'ArrowLeft', away = to === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    blockT -= 0.05; comboT -= 0.05; jumpT -= 0.05;
    // guard: the rival is swinging close by
    if (s.stB === 'move' && dist < 160 && s.stA !== 'move' && (blockT > 0 || Math.random() < 0.55)) {
      if (blockT <= 0) blockT = 0.3;
      hold(to, false); hold(away, false); hold('Space', true); combo = []; return;
    }
    hold('Space', false);
    if (s.stA === 'hit' || s.stA === 'down' || s.stA === 'ko') { combo = []; hold(to, false); return; }
    if (combo.length) {                                  // finish the chain that was started
      if (comboT <= 0) { tap(combo.shift()); comboT = 0.14; hits++; }
      return;
    }
    if (dist > 115) {
      hold(away, false);
      if (jumpT <= 0 && Math.random() < 0.04) { hold(to, true); tap('ArrowUp'); combo = ['KeyK']; comboT = 0.3; jumpT = 2; return; }   // jump-in kick
      if (dist > 260 && Math.random() < 0.03) { hold(to, false); tap('KeyL'); return; }                                            // special from range
      hold(to, true); return;
    }
    hold(to, false);
    const r = Math.random();
    if (r < 0.45) combo = ['KeyJ', 'KeyJ', 'KeyK'];
    else if (r < 0.65) combo = ['KeyJ', 'KeyK', 'KeyL'];
    else if (r < 0.75) combo = ['KeyU'];                  // grab
    else if (r < 0.85) combo = ['KeyK', 'KeyK'];
    else if (r < 0.92) combo = ['KeyL'];
    else { hold(away, true); setTimeout(() => hold(away, false), 250); return; }   // step back to bait a whiff
    comboT = 0;
  }, 50);
})();
