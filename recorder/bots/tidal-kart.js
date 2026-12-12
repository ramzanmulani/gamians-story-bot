// Tidal Kart (3D kart racer): starts a quick race from the menu, skips the fly-over after a moment and
// hands the wheel to the game's own racing line driver (the same one the rival karts use: it follows the
// curves, dodges traps and grabs item boxes). After the finish it races again.
// Uses the game's test hook window.__tk (ev = read the game's variables, auto = autopilot on).
(() => {
  let races = 0, wait = 0;
  const T = () => window.__tk;
  const st = () => { try { return T().ev('state'); } catch (e) { return 'loading'; } };
  const el = id => document.getElementById(id);
  const shown = id => { const e = el(id); return !!e && !e.hidden; };
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const s = st(); return !['count', 'race', 'finished'].includes(s) || shown('results'); },
    note: () => { const s = st(); if (!T() || s === 'loading') return 'loading'; try { return `race ${races}, ${s}, lap ${T().ev('player.lap')}, place ${T().ev('ranking.indexOf(player)+1')}`; } catch (e) { return s; } },
  };
  setInterval(() => {
    if (!T()) return;
    const s = st(); wait++;
    T().auto(true);
    if (s === 'menu') {                                       // easy rivals (the menu's own setting), so the run up front is visible
      if (wait > 5 && el('startBtn')) { const e = document.querySelector('#diff [data-d="0"]'); if (e) e.click(); wait = 0; races++; el('startBtn').click(); }
      return;
    }
    if (s === 'intro') { if (wait > 8) { wait = 0; T().ev('endIntro()'); } return; }
    if (s === 'paused') { el('resumeBtn').click(); return; }
    if (s === 'finished' && shown('results')) { if (wait > 25) { wait = 0; races++; el('againBtn').click(); } return; }
    if (s === 'finished' && wait > 60) { wait = 0; T().ev('finishShown=0; showResults()'); }   // the results card is slow to come: call it
    if (s === 'race' || s === 'count') wait = 0;
  }, 100);
})();
