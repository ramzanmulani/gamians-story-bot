# Demo bots

One file per game: `recorder/bots/<slug>.js`. When it exists, `record.mjs` uses it instead of the random
player, so the reel shows the game being played properly (snake eats, cards match, levels get cleared).
Players never see a bot: it is injected only into the recorder's own browser. Nothing on gamians.com changes.

## How a bot runs

- The file is injected with `evaluateOnNewDocument`, so it runs **before** the game's own scripts, in the page.
  Wait for the game to exist before touching it (poll with `setInterval`).
- Time in the page is **virtual** (the recorder steps it one video frame at a time). Use `setInterval` /
  `setTimeout` / `requestAnimationFrame` as normal: they run on game time, so the bot is deterministic.
- Top-level `let`/`const`/`function` of the game's classic `<script>`s are visible by bare name from callbacks
  (shared global scope), e.g. `typeof player !== 'undefined' && player.x`. Module scripts and IIFEs are not:
  read the DOM / canvas instead, or drive the game through its buttons.
- Input, two ways (use whichever the game accepts):
  1. Directly in the page: call the game's functions, or dispatch events
     (`window.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', code: 'ArrowLeft'}))`,
     `canvas.dispatchEvent(new PointerEvent('pointerdown', {clientX, clientY, bubbles: true}))`).
  2. Trusted browser input: push onto `window.__demoQ`, the recorder performs it before the next frame:
     `['key', 'ArrowLeft', 'down'|'up'|'press']`, `['click', x, y]`, `['down', x, y]`, `['move', x, y]`,
     `['up', x, y]` (CSS pixels of the viewport: 1280x720 landscape, 540x960 portrait).

## The `window.__demo` object

```js
window.__demo = {
  ownsStart: true,        // the bot gets past title / level select itself (recorder clicks nothing)
  inMenu() { ... },       // true while a menu / level picker / game-over screen shows (those seconds are cut)
  note() { ... },         // short status for the log, e.g. 'level 2, score 340'
};
```

If `ownsStart` is false/absent the recorder's generic start (Play / Start buttons) runs first.
With a bot, the recorder never clicks retry/continue itself: the bot must restart after a game over.

## What "good" looks like

- In-game within ~3 s of game time, playing for the whole recording (default 62 s).
- Plays like a decent human: aims, dodges, scores, wins rounds. Not a perfect robot, not a toddler.
- Restarts by itself after a game over or level end, and goes on to the next level when there is one.
- `inMenu()` honest: true on menus, false in play. A reel needs in-play seconds.
- No errors in the page console from the bot.

Test: `bash botlab.sh <slug> 24` (scratchpad helper) -> contact sheet + motion score (needs >= 0.5 with a bot).
