// Bus Jam Party (parking puzzle): sends out buses whose road is clear, picking the colour the waiting
// crowd needs next, and keeps a spare stop free so the lot never jams. Presses the mission, reward and
// retry cards itself and plays level after level. Reads the game's own state (S, isFree, tapBus).
(() => {
  let taps = 0, wins = 0, wait = 0;
  const el = id => document.getElementById(id);
  const shown = id => { const e = el(id); return !!e && !e.hidden && e.offsetParent !== null; };
  const ready = () => typeof S !== 'undefined' && S && typeof tapBus === 'function';
  window.__demo = {
    ownsStart: true,
    inMenu: () => !ready() || !el('home').hidden || !el('ov').hidden || !S.started,
    note: () => ready() ? `level ${S.level}, rescued ${S.boarded}/${S.total}, ${taps} taps, ${wins} wins` : 'loading',
  };
  // how many people of each colour wait near the front, minus seats already on their way
  function need() {
    const q = S.queue, want = {}, first = {};
    q.slice(0, 16).forEach((c, i) => { want[c] = (want[c] || 0) + 1; if (first[c] == null) first[c] = i; });
    for (const b of S.buses) if (['exit', 'fly', 'parked'].includes(b.state)) want[b.color] = (want[b.color] || 0) - (b.cap - b.count);
    return { want, first };
  }
  // true when this bus stands on the road out of a bus whose colour is wanted
  const blocksWanted = (b, want) => S.buses.some(o => o.state === 'lot' && o !== b && (want[o.color] || 0) > 0 &&
    pathCells(o, S.W, S.H).some(([x, y]) => occAt(x, y) === b));
  setInterval(() => {
    if (!ready()) return;
    wait++;
    if (!el('home').hidden) { if (wait > 4) { wait = 0; el('playBtn').click(); } return; }
    if (!el('ov').hidden) {
      if (wait < 8) return;                                   // let each card show for a moment
      const b = ['mGo', 'c1', 'fR', 'tH', 'cR', 'pR'].find(shown);
      if (b) { wait = 0; if (b === 'c1') wins++; el(b).click(); }
      return;
    }
    if (paused || !S.started || S.over || S.heli || wait < 3) return;
    const free = S.bays.filter(x => x.k === 'open' && x.bus == null).length;
    if (!free) return;
    const { want, first } = need();
    let best = null, bestV = -Infinity;
    for (const b of S.buses) {
      if (b.state !== 'lot' || !isFree(b)) continue;
      const w = want[b.color] || 0, f = first[b.color] == null ? 99 : first[b.color];
      let v = (w > 0 ? 100 + Math.min(w, b.cap) * 4 : 0) - f * 3;
      if (w <= 0) v += blocksWanted(b, want) ? 40 : 0;        // clearing the road for a wanted bus is worth it
      if (w <= 0 && free < 3) v -= 500;                       // never fill the last stops with a colour nobody wants yet
      if (v > bestV) { bestV = v; best = b; }
    }
    if (best && (bestV > -400 || (free >= 2 && wait > 12))) { wait = 0; taps++; tapBus(best); }
  }, 220);
})();
