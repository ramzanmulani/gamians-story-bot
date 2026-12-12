// Breathless Raiders (tag-team raid sport): on our raids it chants, crosses the baulk line, hunts the loosest
// defender, slaps or toe-touches, jumps or ducks the tackles it sees coming, mashes out of holds and runs home.
// On defence it closes in with the nearest defender and tackles when the timing ring turns gold.
// Uses the game's own test hook window.KabaddiKings (state, start, act, chant, joy, _dbg).
(() => {
  const K = () => window.KabaddiKings;
  const BAULK = 3.75;
  let tgt = null, strikeCd = 0, endT = 0, matches = 0;
  const hyp = Math.hypot;
  window.__demo = {
    ownsStart: true,
    inMenu: () => { const k = K(); if (!k) return true; const s = k.state; return s.screen !== 'play' || !!s.dialog || s.phase === 'end'; },
    note: () => { const k = K(); if (!k) return 'loading'; const s = k.state; return `match ${matches}, ${s.phase}, score ${s.score}, clock ${s.clock}`; },
  };
  function raid(k, G, R) {
    const r = R.r, ds = R.ds, L = k._dbg.IN[R.def].filter(e => e.st !== 'fall' && !e.out);
    k.chant(true);
    if (R.hold) { k.act('tap'); return; }
    // a tackle is coming: jump an ankle/thigh hold, duck a chain
    for (const e of L) {
      if (!e.tk || e.feint) continue;
      const close = e.tk === 'lunge' || (e.tk === 'wind' && e.tkW - e.tkT < 0.12);
      if (close && hyp(e.x - r.x, e.y - r.y) < 2.4 && !r.act && r.cd <= 0) { k.act(e.tkType === 'chain' ? 'duck' : 'jump'); return; }
    }
    const depth = r.y * ds;
    const escape = R.tch.length >= 2 || (R.tch.length >= 1 && R.t < 14) || R.t < 7 || (R.bonus && R.tch.length);
    let tx, ty;
    if (!R.baulk) { tx = r.x * 0.7; ty = (BAULK + 0.4) * ds; }
    else if (escape) {
      // run home through the widest gap
      let best = r.x, bs = -1e9;
      for (let cx = -3.2; cx <= 3.21; cx += 1.6) {
        let m = 9; for (const e of L) m = Math.min(m, hyp(e.x - (r.x + cx) / 2, e.y - (r.y - 0.6 * ds) / 2));
        const sc = m - Math.abs(cx - r.x) * 0.15; if (sc > bs) { bs = sc; best = cx; }
      }
      tx = best; ty = -1 * ds;
    } else {
      if (!tgt || tgt.out || R.tch.includes(tgt) || tgt.st === 'fall') {
        tgt = L.filter(e => !R.tch.includes(e)).sort((a, b) => hyp(a.x - r.x, a.y - r.y) - hyp(b.x - r.x, b.y - r.y))[0] || null;
      }
      if (!tgt) { tx = r.x; ty = -1 * ds; }
      else {
        const dx = r.x - tgt.x, dy = r.y - tgt.y, d = hyp(dx, dy) || 1;
        tx = tgt.x + dx / d * 1.5; ty = tgt.y + dy / d * 1.5;
        if (ty * ds < 0.8) ty = 0.8 * ds;
        if (d < 2.1 && strikeCd <= 0 && !r.act) { k.act(d > 1.4 ? 'toe' : 'hand'); strikeCd = 0.7; }
      }
    }
    // keep a little space from defenders we are not attacking
    let vx = tx - r.x, vy = ty - r.y; const dl = hyp(vx, vy) || 1; vx /= dl; vy /= dl;
    for (const e of L) { if (e === tgt) continue; const ex = r.x - e.x, ey = r.y - e.y, d = hyp(ex, ey); if (d < 1.3 && d > 0.01) { vx += ex / d * (1.3 - d); vy += ey / d * (1.3 - d); } }
    if (depth < 0.2 && !R.entered) vy = ds;   // step straight in first
    k.joy(vx, vy);
  }
  function defend(k, G, R) {
    const r = R.r, a = G.act, D = k._dbg;
    if (R.hold) { k.act('tap'); return; }
    if (!a || a.tk || a.st === 'fall') { k.joy(0, 0); return; }
    const d = hyp(a.x - r.x, a.y - r.y);
    // close in once the raider is deep or has touched someone; otherwise hold the line
    if ((R.tch.length || r.y * R.ds > BAULK - 0.3) && d > 1.2) k.joy(r.x - a.x, r.y - a.y); else k.joy(0, 0);
    if (G.tkCD > 0 || D.ringPhase() < 0.8) return;
    const partner = D.chainPartner(a);
    if (partner && d < 2.0 && hyp(partner.x - r.x, partner.y - r.y) < 2.4) k.act('chain');
    else if (d < 1.4) k.act('thigh');
    else if (d < 2.15) k.act('ankle');
  }
  setInterval(() => {
    const k = K(); if (!k) return;
    strikeCd -= 0.05;
    const s = k.state, G = k._dbg.G;
    if (s.screen !== 'play' || !G) { k.endTutorial(); k.closeDialogs(); k.start('quick'); matches++; return; }
    if (s.dialog) { k.closeDialogs(); if (G.over) { k.start('quick'); matches++; } return; }
    if (G.phase === 'intro') { k.skipIntro(); return; }
    if (G.phase === 'end') { endT += 0.05; if (endT > 2.5) { endT = 0; k.closeDialogs(); k.start('quick'); matches++; } return; }
    endT = 0;
    const R = G.R;
    if (G.phase !== 'raid' || !R) { k.joy(0, 0); return; }
    if (R.ph !== 'live' && !R.hold) { k.joy(0, 0); k.chant(false); return; }
    if (R.att === 0) raid(k, G, R); else { k.chant(false); defend(k, G, R); }
  }, 50);
})();
