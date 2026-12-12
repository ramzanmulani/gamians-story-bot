// Big House Brawl (base raid strategy): goes straight to Attack, queues a fresh army in the barracks so the next
// raid is ready by the time this one ends, then drops its troops in quick waves of five round the edge of the
// enemy base and watches them smash it. From the result card it returns home and raids again.
// The game has no test hook: it reads the DOM (HUD, troop bar, result sheet) and taps the battlefield with
// trusted clicks through window.__demoQ; screen spots come from the game's own camera fit for battles.
(() => {
  let wait = 0, raids = 0, trained = false, side = 0, lastLeft = -1, pause = 0, cam = 0, sx = 0, sy = 0, sn = 0, miss = 0, last = [0, 0];
  // a fresh recorder profile has no save: start as the game's new player would, but with the army camp already
  // full (20 troops instead of the starter 8), so the first raid on the reel is a proper brawl
  try { if (!localStorage.getItem('qila_wars_v1')) { const t = Date.now(), mk = (id, type, x, y) => ({ id, type, x, y, lvl: 1, pending: 0, buildEnd: 0, stored: 0, lastT: t });
    localStorage.setItem('qila_wars_v1', JSON.stringify({ v: 1, gold: 900, mana: 900, trophies: 0, army: { sipahi: 20 }, queue: [], tut: 0, nextId: 7,
      buildings: [mk(1, 'hall', 10, 10), mk(2, 'goldmine', 6, 8), mk(3, 'manawell', 6, 12), mk(4, 'barracks', 15, 8), mk(5, 'camp', 15, 13), mk(6, 'cannon', 11, 14)] })); } } catch (e) { /* storage blocked */ }
  const $ = s => document.querySelector(s);
  const shown = s => { const e = $(s); return !!e && !e.hidden; };
  const act = a => { const b = document.createElement('button'); b.dataset.act = a; b.style.display = 'none';
    document.body.appendChild(b); b.click(); b.remove(); };
  const left = () => [...document.querySelectorAll('#troopBar .n')].reduce((a, e) => a + (parseInt(e.textContent.replace(/\D/g, ''), 10) || 0), 0);
  // grid cell -> screen point (the battle camera is fitted the same way every time)
  const toScreen = (gx, gy) => { const W = innerWidth, H = innerHeight, z = Math.min(1.3, Math.max(0.5, Math.min(W / 980, H / 620) * 1.6));
    return [((gx - gy) * 32) * z + W / 2, ((gx + gy) * 16 - 12 * 32) * z + H / 2]; };
  const inMenu = () => !shown('#battleBottom') || $('#sheet').classList.contains('open');
  window.__demo = {
    ownsStart: true,
    inMenu,
    note: () => `raid ${raids}, ${shown('#battleBottom') ? 'battle ' + ($('#bPct') || {}).textContent : 'home'}, troops left ${left()}`,
  };
  // like a player watching a raid: drag the fight to the middle of the screen, then zoom in on it (wheel)
  function closeUp() {
    cam++;
    const W = innerWidth, H = innerHeight;
    if (cam === 4 && sn) {
      const [x, y] = toScreen(sx / sn * 0.6 + 12 * 0.4, sy / sn * 0.6 + 12 * 0.4), q = window.__demoQ;
      q.push(['down', Math.round(x), Math.round(y)]);
      for (let i = 1; i <= 6; i++) q.push(['move', Math.round(x + (W / 2 - x) * i / 6), Math.round(y + (H / 2 - y) * i / 6)]);
      q.push(['up', Math.round(W / 2), Math.round(H / 2)]);
    }
    if (cam > 8 && cam <= 11) { const c = document.getElementById('cv');
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: -60, clientX: W / 2, clientY: H / 2, bubbles: true, cancelable: true })); }
  }
  setInterval(() => {
    wait++;
    if ($('#sheet').classList.contains('open')) {             // result card (or any sheet): back home after a beat
      if (wait < 25) return;
      wait = 0;
      if (document.querySelector('#sheet [data-act="home"]')) act('home'); else act('close');
      return;
    }
    if (shown('#homeBottom')) {                               // home: raid as soon as some troops are ready
      if (wait < 6) return;
      wait = 0;
      const army = parseInt(($('#arm') || {}).textContent, 10) || 0;   // shows 'ready/cap'
      if (army > 0) { raids++; trained = false; side = (Math.random() * 4) | 0; lastLeft = -1; cam = 0; sx = sy = sn = 0; act('attack'); }
      else if (!trained) { trained = true; for (let i = 0; i < 20; i++) act('tr:sipahi'); act('close'); }
      return;
    }
    if (!shown('#battleBottom')) return;
    if (!trained) { trained = true; for (let i = 0; i < 20; i++) act('tr:sipahi'); act('close'); }   // the next army trains during this raid
    const n = left();
    if (!n) { closeUp(); return; }                             // all troops out: move in close and watch the brawl
    if (n < lastLeft) { sx += last[0]; sy += last[1]; sn++; miss = 0; if (n % 5 === 0) { side++; pause = 3; } }   // landed (waves of five)
    else if (lastLeft > 0 && ++miss > 4) { side++; miss = 0; }   // this side is built up: try another
    lastLeft = n;
    if (pause > 0) { pause--; return; }
    if (wait < 2) return;
    wait = 0;
    // a spot on the grass just outside the buildings, on this wave's side (a blocked tap just drops nothing)
    const a = (side % 4) * Math.PI / 2 + Math.PI / 4 + (Math.random() - 0.5) * 1.2, r = 8.5 + Math.random() * 3;
    let gx = 12 + Math.cos(a) * r, gy = 12 + Math.sin(a) * r;
    const d = gx - gy; if (Math.abs(d) > 8) { gx -= (d - Math.sign(d) * 8) / 2; gy += (d - Math.sign(d) * 8) / 2; }   // keep it on screen
    last = [gx, gy];
    const [x, y] = toScreen(gx, gy);
    window.__demoQ.push(['click', Math.round(x), Math.round(y)]);
  }, 100);
})();
