// Brew Boss (chai stall tycoon): taps the stall in quick bursts to keep the hot-chai combo going, sells each
// idle business, buys the cheapest counter it can afford, hires managers and upgrades when the money is there,
// and taps the VIP when one shows up. A street event (rain rush / cricket) is started early so the reel has one.
// Uses the game's test hook window.ChaiTycoon (state, play, endTutorial, event, vipPos, tab) and its buttons.
(() => {
  let taps = 0, t = 0, evented = false;
  const H = () => window.ChaiTycoon;
  const q = (s) => [...document.querySelectorAll(s)];
  const cv = () => document.getElementById('scene');
  const tap = (x, y) => window.__demoQ.push(['click', x, y]);
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || !!s.dialog; },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `cash ${Math.round(s.cash)}, levels ${s.levels.filter(Boolean).join('/')}, taps ${taps}, event ${s.event}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state; t++;
    if (s.screen !== 'play') { h.play(); return; }
    if (s.dialog) {                                         // welcome back / trophy / city cards: take the main button
      const b = document.querySelector('#card [data-act="collect"], #card [data-act="back"], #card .btn.green');
      if (b) b.click(); else h.close();
      return;
    }
    if (s.tutorial >= 0) h.endTutorial();
    if (!evented && t > 25) { evented = true; h.event(Math.random() < 0.5 ? 'rain' : 'cricket'); }
    const c = cv().getBoundingClientRect();
    if (s.event === 'vip' && t % 3 === 0) { const p = h.vipPos(); tap(p[0], p[1]); return; }
    if (t % 10 < 7) {                                       // a burst of taps on the stall, then a short look at the list
      const k = Math.min(c.height / 300, c.width / 380), v = h.vipPos();      // scene scale; the stall sits at (116, 140)
      tap(v[0] + (116 - 332) * k + (Math.random() - 0.5) * 40, v[1] + (140 - 225) * k + (Math.random() - 0.5) * 30); taps++;
      return;
    }
    if (s.tab !== 'b') { h.tab('b'); return; }
    if (t % 50 === 9) { h.tab('m'); return; }               // now and then look for a manager or upgrade to buy
    if (t % 50 === 39) { h.tab('u'); return; }
    const idle = q('#list .ico.idle')[0];
    if (idle) { idle.click(); return; }
    const open = q('#list .row.lock .buy:not(.no)')[0];     // a new business we can open: always worth it
    if (open) { open.click(); return; }
    const buys = q('#list .buy:not(.no)');
    if (buys.length) buys[Math.floor(Math.random() * buys.length)].click();
  }, 140);
  setInterval(() => {                                       // on the managers / upgrades tab: buy what we can, then go back
    const h = H(); if (!h || h.state.screen !== 'play' || h.state.dialog) return;
    const tab = h.state.tab;
    if (tab === 'm' || tab === 'u') {
      const b = q(`#list [data-act^="${tab === 'm' ? 'hire' : 'upg'}:"]:not(.no)`)[0];
      if (b) b.click(); else h.tab('b');
    }
  }, 900);
})();
