"""Daily gameplay reel: record a gamians.com game being played -> vertical reel -> Instagram Reel, Facebook Page Reel, Threads.

    python scripts/reel.py [--slug moo-hem] [--dry-run]     (DRY_RUN=1: make reel-<slug>.mp4, publish nothing)

Fully automatic, new games included: the line-up comes from the live site (same as the spotlight), the gameplay is
recorded on the spot by recorder/record.mjs (virtual clock, so it is smooth even on a slow runner), the liveliest
stretch is cut out, and title, "play free" and an end card with the game's poster go on top, with fresh music.
"""

from __future__ import annotations

import argparse
import io
import json
import math
import os
import random
import re
import shutil
import subprocess
import time
import wave
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from common import LOG, REPO_ROOT, env_flag, http_request, read_json, require_env, write_json
from spotlight import (FOLLOW_IG, GRAPH, SITE, THREADS, _font, _graph, _wrap, captions, game_info, pick, post_facebook,
                       site_games, threads_token)

STATE = REPO_ROOT / "state" / "reel.json"
WORK = REPO_ROOT / "work"
W, H, FPS = 1080, 1920, 30
CLIP_SEC = 14
CUTS = (3, 2, 1)                       # the 3 liveliest bits, best first; if the 3rd is dull, 2 longer bits; else one 14 s bit
MIN_MOTION = 1.5                       # measured 12-10: real play 1.9-9.3; menus that got posted 0.6-0.9; idle game ~0
MIN_MOTION_BOT = 0.5                   # a demo bot (recorder/bots) really plays and says when it is on a menu, so calm
                                       # board / puzzle games (small moves) still count; a frozen screen is ~0
# Runner recording times (no GPU): light 2D games 1-4 min, heavy 3D 10-22 min (sky-squadron 995 s, scrap-happy 1302 s).
# So each game gets a deadline: the recorder stops there and keeps what it has, instead of being killed with nothing.
RECORD_MAX = 18 * 60                   # one game's recording, at most
RECORD_MIN = 4 * 60                    # don't start a game with less time than this left
RECORD_GRACE = 150                     # browser start/close on top of the deadline; past it the recorder is stuck and killed
TIME_BUDGET = 40 * 60                  # all recording in one run; keeps the 55-min job clear of its own timeout
MIN_FRAMES = (CLIP_SEC + 4) * FPS      # a cut-short recording still needs this much footage
END_SEC = 2.5
TOP, BOTTOM = 330, 230                 # title band and "play free" band; the game sits between them
GOLD, INK = (255, 210, 31), (26, 13, 0)

LABELS = ["GAME OF THE DAY", "WAIT FOR IT...", "PURE CHAOS", "FREE GAME ALERT", "TRY NOT TO LAUGH", "CAN YOU BEAT THIS?",
          "ZERO DOWNLOADS", "PLAY THIS NOW"]


# ---------------------------------------------------------------- recording

def orientation(slug: str) -> str:
    page = http_request("GET", f"{SITE}/games/{slug}/").text
    m = re.search(r'data-orient="(\w+)"', page)
    return m.group(1) if m else "landscape"


def record(slug: str, orient: str, seconds: int, deadline: int) -> Path:
    out = WORK / slug
    node = shutil.which("node")
    if not node:
        raise RuntimeError("node is not installed (needed for the gameplay recorder)")
    cmd = [node, str(REPO_ROOT / "recorder" / "record.mjs"), "--slug", slug, "--orient", orient,
           "--out", str(out), "--seconds", str(seconds), "--fps", str(FPS), "--deadline", str(deadline)]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=deadline + RECORD_GRACE)
    if r.returncode != 0:
        raise RuntimeError(f"recorder failed: {(r.stderr or r.stdout).strip()[-400:]}")
    LOG.info(r.stdout.strip() + (f" [{r.stderr.strip().splitlines()[-1]}]" if "deadline" in r.stderr else ""))
    return out


def motion_of(frames: list[Path], menu: list[int]) -> np.ndarray:
    """Movement per frame. Seconds the recorder saw a menu / game-over screen count as dead - also when it saw one
    the WHOLE time: on 12-11 Gloop Breakout (zone picker) and Monster Safari (weapons screen) were menu 36/36 s,
    their animated backgrounds scored 2.1, and they went out as reels with no gameplay in them."""
    prev, motion = None, []
    for p in frames:
        g = np.asarray(Image.open(p).convert("L").resize((96, 96)), dtype=np.float32)
        motion.append(0.0 if prev is None else float(np.abs(g - prev).mean()))
        prev = g
    m = np.array(motion)
    if menu:
        for sec, on in enumerate(menu):
            if on:
                m[max(0, sec * FPS - FPS // 2):(sec + 1) * FPS + FPS // 2] = 0.0   # a little either side: menus fade
    return m


def best_cuts(m: np.ndarray, cuts: int, n: int, skip: int) -> tuple[list[int], float]:
    """Start frames of the `cuts` liveliest n-frame bits that do not overlap (best first, the rest in time order),
    and the score of the weakest one (one dull bit makes a dull reel)."""
    alive = (m > 0.25).astype(np.float32)   # frames where something actually moved
    wins = []
    for s in range(skip, max(skip + 1, len(m) - n + 1), FPS // 4):
        wins.append((float(m[s:s + n].mean()) * float(alive[s:s + n].mean()), s))
    wins.sort(reverse=True)
    picked: list[tuple[float, int]] = []
    for sc, s in wins:
        if len(picked) == cuts:
            break
        if all(abs(s - q) >= n for _, q in picked):
            picked.append((sc, s))
    if len(picked) < cuts:
        return [], 0.0
    return [picked[0][1]] + sorted(s for _, s in picked[1:]), min(sc for sc, _ in picked)


# ---------------------------------------------------------------- graphics

def game_rect(orient: str, src_w: int, src_h: int) -> tuple[int, int, int, int, int, int]:
    """(x, y, w, h) of the game on the reel, plus the scaled size before the side crop."""
    avail = H - TOP - BOTTOM
    if orient == "portrait":
        h = avail
        w = round(h * src_w / src_h / 2) * 2
        return (W - w) // 2, TOP, w, h, w, h
    h = 920                                # landscape: big (half the screen), sides trimmed
    sw = round(h * src_w / src_h / 2) * 2
    return 0, TOP + 90, W, h, sw, h


def overlay_png(info: dict, label: str, rect, out: Path) -> Path:
    x, y, w, h = rect[:4]
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if w < W:
        d.rounded_rectangle((x - 7, y - 7, x + w + 7, y + h + 7), 30, outline=(255, 255, 255, 255), width=7)
    else:
        d.rectangle((0, y - 6, W, y), fill=(255, 255, 255, 255))
        d.rectangle((0, y + h, W, y + h + 6), fill=(255, 255, 255, 255))
    f_lab = _font(44)
    lw = d.textlength(label, font=f_lab)
    d.rounded_rectangle(((W - lw) / 2 - 32, 70, (W + lw) / 2 + 32, 146), 38, fill=GOLD)
    d.text((W / 2, 108), label, font=f_lab, fill=INK, anchor="mm")
    size = 96
    while True:
        f_t = _font(size)
        lines = _wrap(d, info["title"].upper(), f_t, 1000, 2)
        if not lines[-1].endswith("...") or size <= 56:
            break
        size -= 8
    ty = 172 if len(lines) == 1 else 160
    for l in lines:
        d.text((W / 2, ty), l, font=f_t, fill="white", anchor="ma", stroke_width=7, stroke_fill=(20, 10, 0))
        ty += int(size * 1.08)
    if w >= W:                             # landscape leaves room under the game for the funny line
        parts = re.split(r"(?<=[.!?])\s", info["blurb"].strip())
        line = parts[0]
        for p in parts[1:]:                # "One bull." alone is too short: add sentences up to ~70 chars
            if len(line) >= 40 or len(line) + len(p) > 80:
                break
            line += " " + p
        f_b = _font(50)
        by = y + h + 60
        for l in _wrap(d, line, f_b, 960, 3):
            d.text((W / 2, by), l, font=f_b, fill="white", anchor="ma", stroke_width=4, stroke_fill=(20, 10, 0))
            by += 64
    f_p = _font(54)
    cta = "PLAY FREE  >  gamians.com"
    cw = d.textlength(cta, font=f_p)
    cy = H - BOTTOM + 60
    d.rounded_rectangle(((W - cw) / 2 - 44, cy, (W + cw) / 2 + 44, cy + 96), 48, fill=GOLD)
    d.text((W / 2, cy + 48), cta, font=f_p, fill=INK, anchor="mm")
    d.text((W / 2, cy + 128), "no download  -  phone & PC  -  link in bio", font=_font(32), fill=(235, 235, 235), anchor="mm")
    im.save(out)
    return out


def poster(slug: str, fallback_url: str) -> Image.Image:
    for url in (f"{SITE}/img/thumbs2x/{slug}.jpg", fallback_url):
        try:
            return Image.open(io.BytesIO(http_request("GET", url).content)).convert("RGB")
        except Exception as exc:  # try the banner next; said in the log
            LOG.warning("poster %s: %s", url, exc)
    raise RuntimeError(f"{slug}: no poster or banner image")


def end_card(info: dict, out: Path) -> Path:
    pic = poster(info["slug"], info["image"])
    avg = pic.resize((1, 1)).getpixel((0, 0))
    bg = pic.resize((W, H)).filter(ImageFilter.GaussianBlur(50))
    bg = Image.blend(bg, Image.new("RGB", (W, H), tuple(int(c * .25) for c in avg)), .55)
    d = ImageDraw.Draw(bg)
    pw = 980
    ph = int(pw * pic.height / pic.width)
    py = 430
    d.rounded_rectangle((W / 2 - pw / 2 - 9, py - 9, W / 2 + pw / 2 + 9, py + ph + 9), 46, fill="white")
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw, ph), 38, fill=255)
    bg.paste(pic.resize((pw, ph), Image.LANCZOS), ((W - pw) // 2, py), mask)
    d.text((W / 2, 250), "YOUR TURN!", font=_font(110), fill=GOLD, anchor="mm", stroke_width=8, stroke_fill=INK)
    f_p = _font(60)
    cta = "PLAY FREE  >  gamians.com"
    cw = d.textlength(cta, font=f_p)
    cy = py + ph + 110
    d.rounded_rectangle(((W - cw) / 2 - 48, cy, (W + cw) / 2 + 48, cy + 110), 55, fill=GOLD)
    d.text((W / 2, cy + 55), cta, font=f_p, fill=INK, anchor="mm")
    d.text((W / 2, cy + 190), "Link in bio. No download, no sign-up.", font=_font(40), fill="white", anchor="mm")
    bg.save(out, "PNG")
    return out


# ---------------------------------------------------------------- music (made fresh, so no licence questions)

def music(seconds: float, rnd: random.Random, out: Path) -> Path:
    sr = 44100
    bpm = rnd.choice([118, 124, 128, 132])
    beat = 60 / bpm
    n = int(seconds * sr)
    t = np.arange(n) / sr
    mix = np.zeros(n, dtype=np.float32)
    root = rnd.choice([45, 47, 48, 50, 52])                     # A2..E3
    prog = rnd.choice([[0, 7, 9, 5], [0, 5, 7, 5], [9, 5, 0, 7], [0, 9, 5, 7]])
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)

    def add(start: float, dur: float, sig_fn):
        a = int(start * sr)
        b = min(n, a + int(dur * sr))
        if a >= n:
            return
        tt = np.arange(b - a) / sr
        mix[a:b] += sig_fn(tt).astype(np.float32)

    steps = int(seconds / (beat / 4)) + 1
    noise = np.random.default_rng(rnd.randrange(1 << 30)).uniform(-1, 1, sr).astype(np.float32)
    arp = rnd.choice([[0, 4, 7, 12], [0, 7, 12, 16], [12, 7, 4, 0], [0, 4, 7, 4]])
    for s in range(steps):
        st = s * beat / 4
        bar = int(st / (beat * 4))
        chord = root + prog[bar % 4]
        if s % 4 == 0:                                           # kick
            add(st, .25, lambda x: .9 * np.sin(2 * np.pi * (50 + 90 * np.exp(-x * 30)) * x) * np.exp(-x * 9))
        if s % 8 == 4:                                           # clap
            add(st, .18, lambda x: .35 * noise[:len(x)] * np.exp(-x * 22))
        if s % 2 == 1:                                           # hat
            add(st, .05, lambda x: .08 * noise[-len(x):] * np.exp(-x * 80))
        if s % 2 == 0:                                           # bass
            f = hz(chord)
            add(st, beat / 2, lambda x, f=f: .28 * np.sign(np.sin(2 * np.pi * f * x)) * np.exp(-x * 5))
        f = hz(chord + 24 + arp[s % 4])                          # pluck arpeggio
        add(st, beat / 3, lambda x, f=f: .13 * (2 / np.pi) * np.arcsin(np.sin(2 * np.pi * f * x)) * np.exp(-x * 10))
    fade = np.minimum(1, np.minimum(t / .3, (seconds - t) / 1.2)).clip(0, 1)
    mix = np.tanh(mix * 1.1) * fade * .8
    pcm = (mix * 32767).astype(np.int16)
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())
    return out


# ---------------------------------------------------------------- the reel

def make_reel(info: dict, label: str, rnd: random.Random, out: Path, deadline: int = RECORD_MAX) -> Path:
    slug = info["slug"]
    orient = orientation(slug)
    fdir = record(slug, orient, seconds=CLIP_SEC + 22, deadline=deadline)
    meta = json.loads((fdir / "meta.json").read_text(encoding="utf-8"))
    frames = sorted(fdir.glob("f_*.jpg"))
    if len(frames) < MIN_FRAMES:
        raise RuntimeError(f"{slug}: too slow to record here, only {len(frames) / FPS:.0f} s of footage by the deadline")
    m = motion_of(frames, meta.get("menu") or [])
    need = MIN_MOTION_BOT if meta.get("bot") else MIN_MOTION
    for cuts in CUTS:
        n = CLIP_SEC * FPS // cuts
        starts, score = best_cuts(m, cuts, n, skip=3 * FPS)
        LOG.info("%s: %d cuts of %.1fs at %s s (motion score %.2f, menu %s/%s s)", slug, cuts, n / FPS,
                 ", ".join(f"{s / FPS:.1f}" for s in starts), score, sum(meta.get("menu") or []), len(meta.get("menu") or []))
        if starts and score >= need:
            break
    else:
        raise RuntimeError(f"{slug}: not enough action in the recording (score {score:.2f}, needs {need}) - not worth posting")
    cut = fdir / "cut"                     # the chosen bits, back to back, as one numbered frame run
    cut.mkdir(exist_ok=True)
    k = 0
    for s in starts:
        for i in range(s, s + n):
            shutil.copyfile(frames[i], cut / f"f_{k:05d}.jpg")
            k += 1
    rect = game_rect(orient, meta["width"], meta["height"])
    x, y, w, h, sw, sh = rect
    ov = overlay_png(info, label, rect, WORK / f"{slug}-overlay.png")
    end = end_card(info, WORK / f"{slug}-end.png")
    total = k / FPS + END_SEC
    mus = music(total, rnd, WORK / f"{slug}-music.wav")
    crop = f",crop={w}:{h}" if sw > w else ""
    fc = (f"[0:v]split[a][b];"
          f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=28:2,eq=brightness=-0.22[bg];"
          f"[b]scale={sw}:{sh}:flags=lanczos{crop}[fg];"
          f"[bg][fg]overlay={x}:{y}[v1];[v1][1:v]overlay=0:0,format=yuv420p,setsar=1[clip];"
          f"[2:v]scale={W}:{H},format=yuv420p,setsar=1,fade=t=in:st=0:d=0.25[end];"
          f"[clip][end]concat=n=2:v=1:a=0[v]")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
           "-framerate", str(FPS), "-t", str(k / FPS), "-i", str(cut / "f_%05d.jpg"),
           "-i", str(ov),
           "-loop", "1", "-framerate", str(FPS), "-t", str(END_SEC), "-i", str(end),
           "-i", str(mus),
           "-filter_complex", fc, "-map", "[v]", "-map", "3:a",
           "-frames:v", str(int(total * FPS)),
           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-profile:v", "high", "-pix_fmt", "yuv420p",
           "-r", str(FPS), "-g", str(FPS * 2),
           "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-shortest", "-movflags", "+faststart", str(out)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {r.stderr.strip()[-600:]}")
    LOG.info("Reel made: %s (%.1f MB)", out, out.stat().st_size / 1e6)
    return out


# ---------------------------------------------------------------- publishers (video versions)

def post_ig_reel(ig_id: str, token: str, video_url: str, caption: str) -> str:
    c = _graph(http_request("POST", f"{GRAPH}/{ig_id}/media",
                            data={"media_type": "REELS", "video_url": video_url, "caption": caption,
                                  "share_to_feed": "true", "access_token": token}), "IG reel container")["id"]
    for _ in range(60):
        st = _graph(http_request("GET", f"{GRAPH}/{c}", params={"fields": "status_code,status", "access_token": token}),
                    "IG reel status")
        if st.get("status_code") == "FINISHED":
            break
        if st.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"IG could not process the reel: {st}")
        time.sleep(8)
    else:
        raise RuntimeError("IG reel still processing after 8 minutes")
    return _graph(http_request("POST", f"{GRAPH}/{ig_id}/media_publish",
                               data={"creation_id": c, "access_token": token}), "IG reel publish")["id"]


def comment_ig(media_id: str, token: str, text: str) -> str:
    """First comment under the reel (he wants the play link there too)."""
    return _graph(http_request("POST", f"{GRAPH}/{media_id}/comments",
                               data={"message": text, "access_token": token}), "IG comment")["id"]


def post_threads_video(token: str, video_url: str, text: str) -> str:
    c = _graph(http_request("POST", f"{THREADS}/me/threads",
                            data={"media_type": "VIDEO", "video_url": video_url, "text": text, "access_token": token}),
               "Threads video container")["id"]
    for _ in range(40):
        time.sleep(10)
        st = _graph(http_request("GET", f"{THREADS}/{c}", params={"fields": "status,error_message", "access_token": token}),
                    "Threads status")
        if st.get("status") == "FINISHED":
            break
        if st.get("status") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Threads could not process the video: {st}")
    return _graph(http_request("POST", f"{THREADS}/me/threads_publish",
                               data={"creation_id": c, "access_token": token}), "Threads publish")["id"]


# ---------------------------------------------------------------- main

IST = timezone(timedelta(hours=5, minutes=30))
PARTS = (11, 15, 19)                   # IST hours where the 2nd, 3rd and 4th part of the day start (4 reels a day)
MIN_GAP = timedelta(hours=3)           # a late backup slot and the next part's slot never post back to back


def already_posted(state: dict, now: datetime) -> str:
    """Why this slot should not post ('' = go): this part of today (IST) already has a reel, or one went out < 3 h ago."""
    part = lambda t: (t.astimezone(IST).date(), sum(t.astimezone(IST).hour >= h for h in PARTS))
    for p in reversed(state.get("posted") or []):
        at = datetime.fromisoformat(p["at"])
        if now - at < MIN_GAP:
            return f"a reel went out at {p['at']}, under {MIN_GAP.seconds // 3600} h ago"
        if part(at) == part(now):
            return f"this part of the day already has its reel ({p['at']})"
        if now - at > timedelta(days=1):
            break
    return ""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--slug", default="")
    a = ap.parse_args()
    dry = a.dry_run or env_flag("DRY_RUN")
    import yaml
    cfg_all = yaml.safe_load((REPO_ROOT / "config.yaml").read_text(encoding="utf-8")) or {}
    rc = cfg_all.get("reel", {})
    exclude = set(rc.get("exclude", []))

    state = read_json(STATE, {})
    # four reels a day, one per part (IST); each part has a backup slot because GitHub starts scheduled runs hours late.
    # REEL_SCHEDULED, not GITHUB_EVENT_NAME: GitHub ignores a step's override of GITHUB_*, so story-started runs
    # (workflow_dispatch, auto=true) skipped this check and posted 4 reels in one half on 12-12.
    if (os.environ.get("REEL_SCHEDULED") == "1" or os.environ.get("GITHUB_EVENT_NAME") == "schedule") and not dry:
        why = already_posted(state, datetime.now(timezone.utc))
        if why:
            LOG.info("%s: nothing to do in this slot.", why)
            return 0
    # games the simple player cannot drive (tutorial locks, menus it cannot pass) twice in a row are dropped
    dropped = {k for k, v in state.get("skipped", {}).items() if isinstance(v, dict) and v.get("n", 0) >= 2}
    games = site_games(exclude | dropped)
    rnd = random.Random()
    WORK.mkdir(exist_ok=True)
    reel = info = None
    tries = [a.slug] if a.slug else []
    t_start = time.monotonic()
    while not reel and len(tries) <= 5 and TIME_BUDGET - (time.monotonic() - t_start) >= RECORD_MIN:
        slug = tries[-1] if a.slug else pick(state, games)
        if not a.slug:
            tries.append(slug)
        info = game_info(slug)
        label = rnd.choice([l for l in LABELS if l != state.get("last_label")])
        out = REPO_ROOT / f"reel-{datetime.now(timezone.utc):%Y%m%d-%H%M}-{slug}.mp4"
        try:
            left = TIME_BUDGET - (time.monotonic() - t_start)
            reel = make_reel(info, label, rnd, out, deadline=int(min(RECORD_MAX, left)))
            state["last_label"] = label
            state.get("skipped", {}).pop(slug, None)
        except Exception as exc:  # a game that will not record well is skipped, said out loud; the next one goes
            LOG.error("%s: %s", slug, exc)
            old = state.setdefault("skipped", {}).get(slug)
            n = (old.get("n", 0) if isinstance(old, dict) else 0) + 1
            state["skipped"][slug] = {"n": n, "why": str(exc)[:200]}
            if a.slug:
                return 1
        finally:
            if not env_flag("KEEP_WORK"):
                shutil.rmtree(WORK / slug, ignore_errors=True)
    if not reel:
        write_json(STATE, state)
        return 1
    caps, state["last_opener"] = captions(info, rnd, state.get("last_opener", -1))
    import more_platforms as mp
    bs_text = mp.bluesky_text(caps["opener"], caps["closer"], info["url"])
    import viral
    cats = viral.categories(info["slug"])      # genre-matched hashtags, YouTube keywords and comment lines
    tags = viral.hashtags(info["title"], cats, rnd)
    caps["instagram"] = (f"{caps['opener']}\n\n{info['blurb']}\n\n{caps['closer']}\n"
                         f"Play it: gamians.com/games/{info['slug']} (link in bio)\n\n{FOLLOW_IG}\n\n{' '.join(tags)}")
    caps["facebook"] = f"{caps['facebook']}\n\n{' '.join(tags[:3])}"
    if len(caps["threads"]) + len(tags[1]) < 489:  # Threads turns one tag into the post's topic
        caps["threads"] = f"{caps['threads']}\n\n{tags[1]}"
    c0_style, ig_comment = viral.styled_comment(0, info["title"], info["url"], viral.genre_word(cats), rnd)
    import youtube as yt
    yt_title, yt_desc, yt_tags = viral.youtube_meta(info, cats, caps, rnd)
    yt_comment = rnd.choice(viral.STYLES[c0_style]).format(t=info["title"], u=info["url"], g=viral.genre_word(cats))
    if dry:
        for k, v in caps.items():
            print(f"--- {k} ---\n{v}\n")
        print(f"--- categories ---\n{cats}\n\n--- instagram first comment ---\n{ig_comment}\n")
        print(f"--- youtube title ---\n{yt_title}\n\n--- youtube description ---\n{yt_desc}\n\n--- youtube tags ---\n{yt_tags}\n\n--- youtube comment ---\n{yt_comment}\n")
        if yt.ready():                     # read-only: sign in and name the channel
            try:
                LOG.info("YouTube channel check: %s", yt.channel_check())
            except Exception as exc:
                LOG.error("YouTube channel check FAILED: %s", exc)
        last_ig = next((p["instagram"] for p in reversed(state.get("posted") or []) if p.get("instagram")), None)
        if os.environ.get("IG_ACCESS_TOKEN") and last_ig:  # read-only. Reading is NOT proof of posting: posting needs
            # instagram_manage_comments, which 12-12 showed missing ([10] no permission) while reading worked.
            try:
                got = _graph(http_request("GET", f"{GRAPH}/{last_ig}/comments",
                                          params={"limit": "1", "access_token": os.environ["IG_ACCESS_TOKEN"]}), "IG comments")
                LOG.info("IG comments readable on the last reel (%d shown); posting them is only proven by a real run",
                         len(got.get("data", [])))
            except Exception as exc:
                LOG.error("IG comment check FAILED: %s", exc)
        print(f"--- bluesky ---\n{bs_text}\n")
        if mp.bluesky_ready():                 # read-only: sign in and ask whether a video upload would be accepted
            try:
                LOG.info("Bluesky video check: %s", mp.bluesky_video_check())
            except Exception as exc:  # a dry run reports it; the real run would skip Bluesky the same way
                LOG.error("Bluesky video check FAILED: %s", exc)
        return 0

    from common import load_config
    from fb_api import FacebookClient
    import host
    import threads_api
    cfg = load_config()
    ig_id, token = require_env("IG_USER_ID"), require_env("IG_ACCESS_TOKEN")
    video_url = host.publish_file(reel, repo_slug=host.repo_slug(), token=require_env("GITHUB_TOKEN"),
                                  pages_origin=cfg["account"]["pages_origin"], retention_hours=48,
                                  wait_sec=int(cfg.get("hosting", {}).get("pages_wait_sec", 240)))
    targets = rc.get("targets", {"instagram": True, "facebook": True, "threads": True, "bluesky": True, "youtube": True})
    only = [t.strip() for t in (os.environ.get("ONLY_TARGETS") or "").split(",") if t.strip()]
    if only:
        targets = {k: (k in only and v) for k, v in targets.items()}
    jobs = {
        "instagram": lambda: post_ig_reel(ig_id, token, video_url, caps["instagram"]),
        "facebook": lambda: FacebookClient.resolve(token, prefer_ig_user_id=ig_id).publish_reel(reel, caption=caps["facebook"]),
    }
    th = threads_token(token, refresh=True) if targets.get("threads") else None
    if th:
        jobs["threads"] = lambda: post_threads_video(th, video_url, caps["threads"])
    if mp.bluesky_ready():                     # quiet skip when the account's keys are not saved
        jobs["bluesky"] = lambda: mp.post_bluesky_video(reel, bs_text, f"{info['title']} gameplay: {info['blurb']}")
    if yt.ready():                         # quiet skip until CONNECT-YOUTUBE.bat has saved the keys
        jobs["youtube"] = lambda: yt.post_short(reel, yt_title, yt_desc, yt_tags, yt_comment)
    done, failed = {}, {}
    for k, fn in jobs.items():
        if not targets.get(k, False):
            continue
        try:
            got = fn()
            if isinstance(got, dict):          # youtube: the video id plus how its comment went
                for kk, vv in got.items():
                    (failed if kk.endswith("_failed") else done)[kk.replace("_failed", "")] = vv
                got = got["youtube"]
            done[k] = got
            LOG.info("%s reel posted: %s", k, done[k])
            if k == "youtube":
                LOG.info("youtube comment: %s", done.get("yt_comment") or "FAILED " + failed.get("yt_comment", ""))
        except Exception as exc:  # one platform failing must not stop the others; reported below
            failed[k] = str(exc)
            LOG.error("%s FAILED: %s", k, exc)
            continue
        if k == "instagram":
            try:                                # the reel is up either way; a failed comment is reported, not fatal
                done["ig_comment"] = comment_ig(done[k], token, ig_comment)
                LOG.info("instagram comment posted: %s", done["ig_comment"])
            except Exception as exc:
                failed["ig_comment"] = str(exc)
                LOG.error("instagram comment FAILED: %s", exc)
        if k == "threads":
            try:                                # same first comment as Instagram, under the Threads post
                done["th_comment"] = threads_api.reply(th, done[k], ig_comment)
                LOG.info("threads comment posted: %s", done["th_comment"])
            except Exception as exc:
                failed["th_comment"] = str(exc)
                LOG.error("threads comment FAILED: %s", exc)
    if done:
        state.setdefault("posted", []).append({"at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                                               "slug": info["slug"], "c0_style": c0_style, **done, **({"failed": failed} if failed else {})})
        state["posted"] = state["posted"][-200:]
    write_json(STATE, state)
    return 0 if done else 1


if __name__ == "__main__":
    raise SystemExit(main())
