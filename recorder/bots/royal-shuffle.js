// Royal Shuffle (solitaire, classic Klondike): plays the best move the game's own hint finds about three
// times a second (flips, builds, foundations, draws), presses Auto-finish when the game offers it, enjoys the
// win dance, then deals again; a stuck deal also gets a fresh one. Uses the game's test hook window.PattaMahal.
(() => {
  let deals = 0, wins = 0, idle = 0, wait = 0;
  const H = () => window.PattaMahal;
  const deal = h => { deals++; idle = 0; h.start('klondike'); };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const h = H(); if (!h) return true; const s = h.state; return s.screen !== 'play' || (!!s.dialog && !s.cel); },
    note: () => { const h = H(); if (!h) return 'loading'; const s = h.state; return `deal ${deals}, wins ${wins}, moves ${s.moves}, score ${s.score}`; },
  };
  setInterval(() => {
    const h = H(); if (!h) return;
    const s = h.state;
    if (s.screen !== 'play') { if (++wait > 2) { wait = 0; deal(h); } return; }
    if (s.tut >= 0) h.endTutorial();
    if (s.dialog) {
      if (++wait < 6) return;                       // let the card show for a moment
      wait = 0;
      if (s.dialog === 'result') { wins++; deal(h); } else if (/moves/i.test(s.dialog)) deal(h); else h.closeDialogs();
      return;
    }
    if (s.won || s.cel) return;                     // win dance playing
    if (s.moves > 350) { deal(h); return; }          // going round the stock with no progress
    const auto = document.getElementById('bAuto');
    if (auto && !auto.classList.contains('hidden') && auto.offsetParent) { auto.click(); return; }
    const a = h.hint();
    if (a && h.perform(a)) { idle = 0; return; }
    if (++idle > 12) deal(h);                         // nothing left to try and no pop-up came: new deal
  }, 340);
})();
