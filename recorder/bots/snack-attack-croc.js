// Snack Attack Croc (hungry croc): starts a run and switches on the game's own hunting autopilot (chases the
// nearest snack it can eat, skips mines), skips the tutorial, sets off one golden rush per run as a highlight,
// and starts a new run after the croc is caught. Uses the game's test hook window.__mm (state, auto, rush).
(() => {
  const H = () => window.__mm;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); };
  let runs = 0, playT = 0, rushed = false, last = 0;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = H() && H().state(); return !s || s.mode !== 'play' || !!s.dlg; },
    note: () => { const s = H() && H().state(); return s ? `run ${runs}, level ${s.lvl}, score ${s.score}, hp ${s.hp}` : 'loading'; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    let s; try { s = h.state(); } catch (e) { return; }
    const now = performance.now(), dt = last ? now - last : 0; last = now;
    if (s.dlg === 'revive') { act('revNo'); return; }
    if (s.dlg === 'over' || (s.mode !== 'play' && s.mode !== 'dead')) { act('again'); runs++; playT = 0; rushed = false; return; }
    if (s.dlg) { act(s.dlg === 'pause' ? 'resume' : 'back'); return; }
    if (s.mode !== 'play') return;
    if (s.tut) act('tutSkip');
    h.auto(true);
    playT += dt;
    if (!rushed && playT > 9000) { rushed = true; h.rush(); }   // one golden rush per run: the big moment
  }, 200);
})();
