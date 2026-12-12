// Gameplay recorder for the daily reel (scripts/reel.py).
// Opens a live gamians.com game, presses Play, plays it with simple inputs and saves every frame.
// Time inside the page is VIRTUAL: requestAnimationFrame / timers / performance.now / Date only move when
// we step them, one video frame at a time. So the clip is smooth at full fps even on a slow machine.
//
//   node recorder/record.mjs --slug moo-hem --orient portrait --out work/frames [--seconds 40] [--fps 30]
//   env CHROME_PATH = browser to use (else puppeteer's own Chrome)
// -> <out>/f_00000.jpg ... and <out>/meta.json
import fs from 'fs';
import path from 'path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const slug = arg('slug');
const orient = arg('orient', 'landscape');
const OUT = arg('out', 'work/frames');
const SECONDS = +arg('seconds', 40);
const DEADLINE = +arg('deadline', 0);        // wall-clock seconds from start; past it, stop and keep the frames so far
const T_START = Date.now();
const FPS = +arg('fps', 30);
const SITE = arg('site', 'https://gamians.com');
if (!slug) { console.error('--slug is required'); process.exit(2); }

let puppeteer;
try { puppeteer = (await import('puppeteer')).default; } catch { puppeteer = (await import('puppeteer-core')).default; }
const tall = orient === 'portrait';
const W = tall ? 540 : 1280, H = tall ? 960 : 720, DSF = tall ? 2 : 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ virtual clock (runs in every frame)
const VCLOCK = `(() => {
  if (window.__vt) return;
  let now = 0, tid = 1;
  const startWall = Date.now();
  const RealDate = Date;
  const raf = [], timers = new Map();
  performance.now = () => now;
  function VDate(...a) {
    if (!(this instanceof VDate)) return new RealDate(startWall + now).toString();
    return a.length ? new RealDate(...a) : new RealDate(startWall + now);
  }
  VDate.prototype = RealDate.prototype;
  VDate.now = () => startWall + now;
  VDate.parse = RealDate.parse; VDate.UTC = RealDate.UTC;
  window.Date = VDate;
  window.requestAnimationFrame = cb => { const id = tid++; raf.push([id, cb]); return id; };
  window.cancelAnimationFrame = id => { const i = raf.findIndex(x => x[0] === id); if (i >= 0) raf.splice(i, 1); };
  const add = (cb, ms, args, rep) => { const id = tid++; ms = Math.max(rep ? 1 : 0, +ms || 0);
    timers.set(id, { t: now + ms, cb, args, rep: rep ? ms : 0 }); return id; };
  window.setTimeout = (cb, ms, ...a) => add(cb, ms, a, false);
  window.setInterval = (cb, ms, ...a) => add(cb, ms, a, true);
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  const run = (cb, args) => { try { typeof cb === 'function' ? cb(...args) : (0, eval)(String(cb)); }
    catch (e) { console.error('[vclock]', e && e.message); } };
  window.__vt = {
    advance(dt) {
      const end = now + dt;
      for (let guard = 0; guard < 5000; guard++) {
        let best = null, bid = 0;
        for (const [id, t] of timers) if (t.t <= end && (!best || t.t < best.t)) { best = t; bid = id; }
        if (!best) break;
        now = Math.max(now, best.t);
        if (best.rep) best.t += best.rep; else timers.delete(bid);
        run(best.cb, best.args);
      }
      now = end;
      const q = raf.splice(0);
      for (const [, cb] of q) run(cb, [now]);
      return q.length;
    },
    get now() { return now; }
  };
})();`;

// ------------------------------------------------------------------ browser
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  args: ['--no-sandbox', '--use-angle=' + (process.platform === 'win32' ? 'd3d11' : 'swiftshader'), '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--disable-audio-output', '--autoplay-policy=no-user-gesture-required']
});
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: DSF, isMobile: tall, hasTouch: false });
await page.evaluateOnNewDocument(VCLOCK);
await page.evaluateOnNewDocument(() => { try { speechSynthesis.speak = () => {}; } catch (e) { /* no speech here */ } });   // silent: --mute-audio does not stop speech

// ------------------------------------------------------------------ demo bot (recorder/bots/<slug>.js), optional
// A per-game autopilot that runs INSIDE the page (so it can read the game's own variables) on the virtual clock.
// It sets window.__demo = { ownsStart, inMenu(), ... } and may push trusted inputs into window.__demoQ:
//   ['key', code, 'down'|'up'|'press'], ['click', x, y], ['down', x, y], ['move', x, y], ['up', x, y]   (CSS px)
// Without a bot file the random player below is used. See recorder/bots/README.md.
const BOT_FILE = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), 'bots', `${slug}.js`);
const BOT = fs.existsSync(BOT_FILE) ? fs.readFileSync(BOT_FILE, 'utf8') : '';
if (BOT) await page.evaluateOnNewDocument(`window.__demoQ = []; try {\n${BOT}\n} catch (e) { console.error('[demo bot]', e && e.message); }`);
const demo = (expr, dflt) => page.evaluate(`(() => { try { const d = window.__demo; return ${expr}; } catch (e) { return null; } })()`)
  .then(v => (v === null || v === undefined ? dflt : v)).catch(() => dflt);
const drainQ = async () => {
  const q = await page.evaluate(() => (window.__demoQ || []).splice(0)).catch(() => []);
  for (const [kind, a, b] of q) {
    try {
      if (kind === 'key') await (b === 'down' ? page.keyboard.down(a) : b === 'up' ? page.keyboard.up(a) : page.keyboard.press(a));
      else if (kind === 'click') await page.mouse.click(a, b);
      else if (kind === 'down') { await page.mouse.move(a, b); await page.mouse.down(); }
      else if (kind === 'move') await page.mouse.move(a, b);
      else if (kind === 'up') { await page.mouse.move(a, b); await page.mouse.up(); }
    } catch (e) { errors.push('[demoQ] ' + String(e.message).slice(0, 80)); }
  }
};
const cdp = await page.createCDPSession();
const errors = [];
page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));

const step = async (n = 1) => { for (let i = 0; i < n; i++) await page.evaluate(d => window.__vt && window.__vt.advance(d), 1000 / FPS).catch(() => 0); };
// real time for loading (images, audio decode) while game time crawls forward
const settle = async (sec) => { for (let i = 0; i < sec * FPS; i++) { if (BOT) await drainQ(); await step(1); await sleep(10); } };

// Buttons the player can see and use. Text is read without leading emoji/icons ("🖌 Play" -> "Play"), and
// checkVisibility also sees position:fixed buttons (offsetParent is null for those).
const PAGE_HELPERS = `(() => {
  window.__btns = (sel, locked) => [...document.querySelectorAll(sel || 'button, [role=button], .btn, a')].filter(b => {
    if (!locked && (b.disabled || /\\b(lock|locked|disabled)\\b/i.test(b.className || ''))) return false;
    if (b.checkVisibility ? !b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : !b.offsetParent) return false;
    const r = b.getBoundingClientRect();
    return r.width > 8 && r.height > 8;   // below the fold counts: tall menus scroll, and click() still works
  });
  window.__txt = b => (b.textContent || '').trim().replace(/\\s+/g, ' ').replace(/^[^\\p{L}\\p{N}]+/u, '');
  // a menu, level select or game-over screen: 3+ buttons with words on them, locked ones too (a game's HUD has icons or 1-2)
  window.__menu = () => window.__btns('button, [role=button], .btn', true).filter(b => /[a-z]{3}/i.test(window.__txt(b))).length >= 3;
})();`;
const clickWords = async (re) => page.evaluate((src, helpers) => {
  if (!window.__btns) (0, eval)(helpers);
  const rx = new RegExp(src, 'iu');
  const bs = window.__btns().filter(b => rx.test(window.__txt(b)));
  bs.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight);
  if (bs[0]) { bs[0].click(); return window.__txt(bs[0]).slice(0, 30); }
  return '';
}, re.source, PAGE_HELPERS).catch(() => '');
const inMenu = () => page.evaluate(helpers => { if (!window.__btns) (0, eval)(helpers); return window.__menu(); }, PAGE_HELPERS).catch(() => false);
// words on the button that starts the actual game, on a title screen or a mode / level / plane picker
const START = /^(play|start|go\b|take ?off|launch|fly|ride|drive|race|fight|battle|deploy|ready|quick (race|play|match)|level 1\b|stage 1\b|mission 1\b|1(?!\d)|easy|normal|classic|endless|let'?s \w+|tap to (play|start)|new game|begin|jump in|continue)/;

const url = `${SITE}/games/${slug}/play/`;
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.addStyleTag({ content: '[hidden]:not([hidden=until-found i]){display:none!important}' }).catch(() => {});
await settle(3);
const botStart = BOT && await demo('d && d.ownsStart', false);   // the bot gets itself into the game
let clicked = botStart ? '(bot)' : '';
// daily gifts / welcome popups first
for (let i = 0; i < 3 && !botStart; i++) {
  const took = await clickWords(i ? /^(back|close|ok\b|okay|done|skip|no thanks)/ : /^(grab|claim|collect|ok\b|okay|nice!|thanks|awesome|got it|yay|cool!|skip)/);
  if (!took) break;
  await settle(1);
}
if (!botStart) clicked = await clickWords(START);
if (!clicked) clicked = await page.evaluate(helpers => {   // else the biggest button in the middle of the screen
  if (!window.__btns) (0, eval)(helpers);
  const bs = window.__btns('button, [role=button], .btn').filter(b => {
    const r = b.getBoundingClientRect();
    return r.top > innerHeight * 0.25 && r.bottom < innerHeight * 0.95 && !/shop|how|help|setting|sound|music|share|online|credits?|leader|rank/i.test(b.textContent || '');
  });
  bs.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight);
  if (bs[0]) { bs[0].click(); return '~' + window.__txt(bs[0]).slice(0, 30); }
  return '';
}, PAGE_HELPERS).catch(() => '');
if (!clicked) { await page.mouse.click(W / 2, H * 0.6); clicked = '(tap)'; }
// mode / level / plane pickers can come one after another: keep pressing the start button while a menu shows
for (let i = 0; i < 4 && !botStart; i++) {
  await settle(1.5);
  if (!(await inMenu())) break;
  const c = await clickWords(START);
  if (!c) break;
  clicked += ' > ' + c;
}
await settle(1);

// ------------------------------------------------------------------ play + record
// A tiny "player": taps, swipes, held arrows and space, at random but steady intervals (seeded = repeatable).
let seed = [...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
let nextAct = 0, held = null, heldUntil = 0, swipe = null;
const menu = [];                               // per second: 1 = a menu / game-over screen was showing (reel.py skips those)
const total = Math.round(SECONDS * FPS);
const t0 = Date.now();
for (let f = 0; f < total; f++) {
  if (DEADLINE && (Date.now() - T_START) / 1000 > DEADLINE) { console.error(`deadline ${DEADLINE} s reached at frame ${f}`); break; }   // heavy 3D on a GPU-less runner
  const t = f / FPS;
  if (held && t >= heldUntil) { await page.keyboard.up(held).catch(() => {}); held = null; }
  if (BOT) await drainQ();                     // the bot plays; no random input
  else if (t >= nextAct) {
    const r = rnd();
    const x = W * (0.25 + 0.5 * rnd()), y = H * (0.35 + 0.4 * rnd());
    if (r < 0.35) await page.mouse.click(x, y).catch(() => {});
    else if (r < 0.55 && !swipe) {           // swipe, one move per frame
      const len = rnd() < 0.6 ? 45 + rnd() * 30 : W * 0.3;   // short = one tile in puzzle games
      const ang = Math.floor(rnd() * 4) * Math.PI / 2;
      swipe = { x, y, dx: Math.cos(ang) * len, dy: Math.sin(ang) * len, k: 0 };
      await page.mouse.move(x, y); await page.mouse.down();
    } else if (r < 0.8 && !held) {           // hold an arrow
      held = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD'][Math.floor(rnd() * 5)];
      heldUntil = t + 0.4 + rnd() * 0.8;
      await page.keyboard.down(held).catch(() => {});
    } else await page.keyboard.press('Space').catch(() => {});
    nextAct = t + 0.35 + rnd() * 0.6;
  }
  if (swipe) {
    swipe.k++;
    await page.mouse.move(swipe.x + swipe.dx * swipe.k / 5, swipe.y + swipe.dy * swipe.k / 5);
    if (swipe.k >= 5) { await page.mouse.up(); swipe = null; }
  }
  if (f % FPS === 0 && BOT) {                  // the bot says when it is on a menu (board games have many buttons)
    const m = await demo('d && typeof d.inMenu === "function" ? !!d.inMenu() : null', null);
    menu.push((m === null ? await inMenu() : m) ? 1 : 0);
  } else if (f % FPS === 0) {                  // popups, late menus, game over: keep it playing
    menu.push(await inMenu() ? 1 : 0);
    (await clickWords(/^(grab|claim|collect|ok\b|okay|nice!|thanks|awesome|got it|yay|cool!|skip|close)/)) ||
    (await clickWords(/(again|retry|restart|revive|next level|^next\b|^continue\b|tap to (play|start|continue))/)) ||
    (menu[menu.length - 1] && await clickWords(START));
  }
  await step(1);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88, optimizeForSpeed: true });
  fs.writeFileSync(path.join(OUT, `f_${String(f).padStart(5, '0')}.jpg`), Buffer.from(shot.data, 'base64'));
}
const files = fs.readdirSync(OUT).filter(n => n.startsWith('f_'));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({
  slug, orient, fps: FPS, frames: files.length, width: W * DSF, height: H * DSF, clicked, menu, bot: !!BOT,
  botNote: BOT ? await demo('d && d.note ? String(d.note()).slice(0, 200) : ""', '') : '',
  realSeconds: Math.round((Date.now() - t0) / 1000), errors: errors.slice(0, 5)
}, null, 1));
console.log(`${slug}: ${files.length} frames in ${Math.round((Date.now() - t0) / 1000)} s (${BOT ? 'demo bot, ' : ''}play: "${clicked}", menu ${menu.reduce((a, b) => a + b, 0)}/${menu.length} s)${errors.length ? ', page errors: ' + errors.length : ''}`);
await browser.close();
