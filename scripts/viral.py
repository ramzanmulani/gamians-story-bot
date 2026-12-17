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
            f"{caps['closer']}\nMore free games every week: https://gamians.com\n"
            f"Subscribe: https://gamians.com/youtube\nInstagram: https://gamians.com/instagram\n\n"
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

# Our own comments under each reel come in STYLES, so no two in a row read alike. {t} game, {u} play link,
# {g} genre word. Every post gets 3 over its first days: at posting, day 2, day 4, each in a different style.
STYLES = {
    "gameplay": [
        "Good gameplay! \U0001F3AE Play {t} free at gamians.com",
        "Clean run! \U0001F44C Try {t} yourself: {u}",
        "That was smooth \U0001F60E Free to play at gamians.com, no download.",
        "Peak {g} gameplay right there \U0001F3AE {u}",
        "This is what a perfect {t} run looks like \U0001F525 Your turn: gamians.com",
    ],
    "hype": [
        "\U0001F525\U0001F525\U0001F525 {t} goes hard. Free at gamians.com",
        "Okay that combo was ridiculous \U0001F633 {u}",
        "The chaos in {t} never stops \U0001F602 Play free: gamians.com",
        "Volume up, brain off, {t} on \U0001F3AE {u}",
    ],
    "challenge": [
        "Bet you can't beat this run \U0001F440 {u}",
        "30 seconds in {t} without losing. Go. \U0001F3C6 {u}",
        "Beat our score in {t} and we'll pin your comment \U0001F4CC gamians.com",
        "Challenge: one clean round of {t}, zero mistakes. Anyone? \U0001F3C6 {u}",
    ],
    "question": [
        "Which gamians.com game should we play next? Drop a name \U0001F447",
        "Would you last a minute in {t}? Be honest \U0001F602",
        "What would you do differently in that run? \U0001F914",
        "Phone or PC: where do you play {t}? \U0001F447",
    ],
    "poll": [
        "Rate this gameplay 1 to 10 \U0001F447",
        "Quick poll: {t} is (1) too easy (2) too hard (3) too funny. Answer below \U0001F447",
        "\U0001F44D if you'd play {t}, \U0001F525 if you already did",
    ],
    "tag": [
        "Tag the friend who would rage-quit {t} first \U0001F602",
        "Send this to the friend who says they're good at {g} games \U0001F440",
        "Tag your gaming partner, you're playing {t} tonight \U0001F3AE",
    ],
    "funny": [
        "Our intern played this instead of working. No regrets. {t} at gamians.com",
        "Doctors recommend one round of {t} a day. (They don't. They should.) \U0001F602",
        "Me: one quick round. Also me, 2 hours later: \U0001F480 {t} at gamians.com",
        "{t} is free, which means you can lose for free \U0001F923 {u}",
    ],
    "cta": [
        "No download, no sign-up, just press play \U0001F3AE {u}",
        "Free on phone and PC, right in the browser: gamians.com",
        "New gameplay every day. Play all of it free at gamians.com \U0001F64C",
    ],
}
# which styles each comment of a post may use: the first one always carries the link
STAGES = [("gameplay", "challenge", "cta", "hype"),             # at posting
          ("question", "poll", "tag", "funny"),                  # day 2
          ("gameplay", "hype", "challenge", "funny", "tag")]     # day 4


def styled_comment(stage: int, title: str, url: str, genre: str, rnd: random.Random, avoid: tuple = ()) -> tuple[str, str]:
    """(style, text) for a post's comment number `stage` (0, 1, 2), never in a style in `avoid`."""
    style = rnd.choice([x for x in STAGES[stage] if x not in avoid] or list(STAGES[stage]))
    return style, rnd.choice(STYLES[style]).format(t=title, u=url, g=genre)


def genre_word(cats: list[str]) -> str:
    return GENRES[cats[0]][2] if cats else "browser"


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


def reply_for(text: str, rnd: random.Random) -> str:
    return rnd.choice(REPLY_QUESTION if "?" in (text or "") else REPLY)
