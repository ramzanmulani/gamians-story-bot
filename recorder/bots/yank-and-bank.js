// Yank & Bank (pull-the-pin puzzle): pulls the pins in the order of the level's known solution, one pin at a
// time with a short pause so the coins, rocks and lava can flow, then goes on to the next level (a lost level
// is tried again). Uses the game's test hook window.PinNikalo.
(() => {
  let lv = 0, wait = 0, wins = 0, tries = 0;
  const N = () => window.PinNikalo;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const n = N(); if (!n) return true; const s = n.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const n = N(); if (!n) return 'loading'; const s = n.state; return `level ${s.level + 1}, wins ${wins}, tries ${tries}, coins ${s.collected}/${s.need}`; },
  };
  const go = n => { tries++; wait = 0; n.start(lv); };
  setInterval(() => {
    const n = N(); if (!n) return;
    const s = n.state;
    if (!s.tut) n.skipTutorial();
    wait++;
    if (s.dialog) {
      if (wait < 12) return;                                    // let the result card show for a moment
      if (s.dialog === 'win') { wins++; lv = Math.min(n.count() - 1, s.level + 1); } else if (s.dialog === 'lose') lv = Math.max(0, s.level);
      n.closeDialogs(); go(n); return;
    }
    if (s.screen !== 'play') { if (wait > 5) go(n); return; }
    if (s.outcome || wait < 14) return;                         // physics still settling after the last pull
    const done = s.pulled.join(''), plan = n.wins().find(w => w.startsWith(done));
    if (plan && plan.length <= done.length) return;            // solution done: wait for the coins to land
    let pin = plan ? +plan[done.length] : -1;
    if (pin < 0 || s.pins[pin] !== 0) pin = s.pins.indexOf(0);  // off the plan: the next pin still in place
    if (pin >= 0) { n.pull(pin); wait = 0; }
  }, 100);
})();
