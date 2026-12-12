"""Viral keywords and comments for the gameplay reels.

Each game's gamians.com categories pick the hashtags / YouTube keywords, and the comment lines (first comment under
a new reel, the next-day bump comment, and the replies to viewers that engage.py posts).
Instagram counts at most 5 hashtags a post, so captions carry 5: the game's own tag, two genre tags, two discovery tags.
"""

from __future__ import annotations

import random
import re

from common import get_logger, http_request

LOG = get_logger("viral")

SITE = "https://gamians.com"

# category on gamians.com -> (Instagram hashtags, YouTube keyword phrases, a word for titles)
GENRES = {
    "action":      (["#actiongames", "#gamingclips"], ["action game", "action games online"], "action"),
    "arcade":      (["#arcadegames", "#retrogaming"], ["arcade game", "arcade games online"], "arcade"),
    "board":       (["#boardgames", "#ludo"], ["board game online", "play with friends"], "board"),
    "casual":      (["#casualgames", "#relaxinggames"], ["casual game", "games to play when bored"], "casual"),
    "funny":       (["#funnygames", "#gamingmemes"], ["funny game", "funny gameplay"], "funny"),
    "multiplayer": (["#multiplayergames", "#playwithfriends"], ["multiplayer game", "2 player games"], "multiplayer"),
    "physics":     (["#physicsgames", "#satisfying"], ["physics game", "satisfying game"], "physics"),
    "puzzle":      (["#puzzlegames", "#brainteaser"], ["puzzle game", "brain games"], "puzzle"),
    "racing":      (["#racinggames", "#cargames"], ["racing game", "car games online"], "racing"),
    "runner":      (["#runnergames", "#endlessrunner"], ["endless runner", "running game"], "runner"),
    "sports":      (["#sportsgames", "#cricketgames"], ["sports game", "sports games online"], "sports"),
    "strategy":    (["#strategygames", "#towerdefense"], ["strategy game", "tower defense game"], "strategy"),
    "3d":          (["#3dgames", "#indiegames"], ["3d game", "3d browser game"], "3D"),
}
DISCOVERY = ["#gamingreels", "#browsergames", "#freegames", "#mobilegames", "#gamersofinstagram", "#indiegames"]
YT_BASE = ["gamians", "browser game", "free online game", "no download game", "games to play when bored",
           "mobile game", "gameplay", "shorts"]


def categories(slug: str) -> list[str]:
    """The game's category slugs, in the order its page lists them ([] if the page cannot be read)."""
    try:
        page = http_request("GET", f"{SITE}/games/{slug}/").text
    except Exception as exc:  # keywords are a bonus; the reel still posts with the base tags, said out loud
        LOG.warning("%s: could not read its categories (%s); using base hashtags", slug, exc)
        return []
    seen: list[str] = []
    for c in re.findall(r'href="/category/([a-z0-9-]+)/"', page):
        if c in GENRES and c not in seen:
            seen.append(c)
    return seen


def game_tag(title: str) -> str:
    return "#" + re.sub(r"[^A-Za-z0-9]", "", title.split(":")[0]).lower()


def hashtags(title: str, cats: list[str], rnd: random.Random, n: int = 5) -> list[str]:
    tags = [game_tag(title)]
    for c in cats:
        for t in GENRES[c][0]:
            if t not in tags and len(tags) < 3:
                tags.append(t)
    for t in rnd.sample(DISCOVERY, len(DISCOVERY)):
        if len(tags) >= n:
            break
        if t not in tags:
            tags.append(t)
    return tags[:n]


def youtube_meta(info: dict, cats: list[str], caps: dict, rnd: random.Random) -> tuple[str, str, list[str]]:
    t = info["title"]
    word = GENRES[cats[0]][2] if cats else "browser"
    hooks = [f"this {word} game is pure chaos", f"free {word} game, no download", f"can you beat this {word} game?",
             f"the most chaotic {word} game", f"{word} game you can play right now"]
    title = f"{t} \U0001F3AE {rnd.choice(hooks)} #Shorts"
    if len(title) > 100:
        title = f"{t[:70]} gameplay #Shorts"
    gtags = [f"#{word.replace(' ', '').lower()}game", "#gaming"]
    desc = (f"{t}: {caps['opener']}\n\n{info['blurb']}\n\n"
            f"▶ Play {t} free in your browser: {info['url']}\nNo download, no sign-up.\n\n"
            f"{caps['closer']}\nMore free games every week: https://gamians.com\n\n"
            f"#Shorts {' '.join(gtags)} {game_tag(t)} #freegames #browsergames")
    tags = [t, f"{t} game", f"{t} gameplay"]
    for c in cats:
        tags += GENRES[c][1]
    tags += YT_BASE
    out: list[str] = []
    for x in tags:                         # unique, and YouTube caps all tags together at 500 characters
        if x.lower() not in {o.lower() for o in out} and sum(len(o) + 1 for o in out) + len(x) < 480:
            out.append(x)
    return title, desc, out


# ---------------------------------------------------------------- comments

FIRST = [  # first comment under a new reel: a hook plus the play link
    "\U0001F3AE {t} is free right here: {u}\nBet you can't beat our score. Prove it \U0001F447",
    "Your turn! \U0001F440 Play {t} free: {u}\nComment your best score, we read every one.",
    "No download, no sign-up: {u}\nHonest question: would you last 30 seconds in {t}? \U0001F602",
    "Free to play on phone or PC: {u}\nTag the friend who would rage-quit {t} first \U0001F447",
    "Play {t} now: {u}\nWhich gamians.com game should we show next? Drop a name \U0001F447",
]
BUMP = [  # one extra comment the day after, to restart the conversation
    "Day 2 challenge: beat {t} without losing once. Anyone? \U0001F3C6 {u}",
    "Still the most chaotic thing on our page. Who played {t} today? \U0001F64B",
    "Quick poll: {t} is (1) too easy (2) too hard (3) why is it so funny. Answer below \U0001F447",
    "Plot twist: the high score in {t} is still up for grabs \U0001F440 {u}",
    "Rate {t} from 1 to 10 \U0001F447 Honest answers only.",
]
REPLY = [  # replies to viewers: neutral enough for any comment, never a hard sell
    "Thanks for watching! \U0001F3AE Play it free at gamians.com, no download.",
    "\U0001F602 Glad you stopped by! Think you can beat that run?",
    "Appreciate you! New gameplay drops every day \U0001F525",
    "Haha thank you! Try it yourself, it's free in your browser \U0001F3AE",
    "You're a legend \U0001F64C Which game should we play next?",
    "Thanks! Tag a friend who needs a 5-minute break \U0001F604",
]
REPLY_QUESTION = [  # when the viewer asked something
    "Good question! It's free at gamians.com, works on phone and PC, no download \U0001F3AE",
    "Yes! Free in your browser at gamians.com, no app or sign-up needed \U0001F64C",
]


def first_comment(info: dict, rnd: random.Random) -> str:
    return rnd.choice(FIRST).format(t=info["title"], u=info["url"])


def bump_comment(title: str, url: str, rnd: random.Random) -> str:
    return rnd.choice(BUMP).format(t=title, u=url)


def reply_for(text: str, rnd: random.Random) -> str:
    return rnd.choice(REPLY_QUESTION if "?" in (text or "") else REPLY)
