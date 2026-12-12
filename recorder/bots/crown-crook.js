// Crown Crook (3-lane temple runner): switches on the game's own autopilot (it jumps gaps, slides under
// beams, changes lane and takes the turns), skips the tutorial, takes the free revive once and starts a
// new run from the score card. Uses the game's test hook window.KhazanaRun.
(() => {
  let runs = 0, wait = 0;
  const K = () => window.KhazanaRun;
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';   // the game's buttons all go through data-act
    document.body.appendChild(b); b.click(); b.remove(); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const k = K(); if (!k) return true; const s = k.state; return s.screen !== 'play' || !!s.dialog || s.dead; },
    note: () => { const k = K(); if (!k) return 'loading'; const s = k.state; return `run ${runs}, ${s.dist} m, score ${s.score}, coins ${s.coins}`; },
  };
  setInterval(() => {
    const k = K(); if (!k) return;
    k.autopilot = true;
    const s = k.state;
    if (s.tut) { k.skipTut(); return; }
    if (++wait < 10) return;                     // give each screen a moment, like a person reading it
    if (s.dialog === 'revive') { act(document.querySelector('[data-act="revFree"]') ? 'revFree' : 'revNo'); wait = 0; return; }
    if (s.dialog === 'over') { runs++; act('again'); wait = 0; return; }
    if (s.dialog === 'pause') { act('resume'); wait = 0; return; }
    if (s.dialog) { k.closeDialogs(); wait = 0; return; }
    if (s.screen === 'menu') { runs++; k.start(); wait = 0; }
  }, 100);
})();
