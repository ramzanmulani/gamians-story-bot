"""Keep the conversation going under our recent gameplay reels (engage.yml, twice a day).

For every reel posted in the last 7 days (state/reel.json):
  * replies once to each viewer comment on Instagram, YouTube and Threads (never to our own comments, never twice,
    at most MAX_REPLIES per platform per run, so the accounts never look like spam);
  * adds our own comment on day 2 and on day 4 of each reel (the first one goes up with the reel), each in a
    different style (gameplay praise, hype, challenge, question, poll, tag a friend, funny), once each.
What was answered is kept in state/engage.json. DRY_RUN=1 lists what it would post and posts nothing.
"""

from __future__ import annotations

import os
import random
from datetime import datetime, timedelta, timezone

from common import REPO_ROOT, LOG, env_flag, http_request, read_json, write_json
from spotlight import GRAPH, SITE, _graph, game_info, threads_token
import threads_api as th
import viral
import youtube as yt

STATE = REPO_ROOT / "state" / "engage.json"
REELS = REPO_ROOT / "state" / "reel.json"
WINDOW = timedelta(days=7)
BUMPS = [(1, timedelta(hours=20), timedelta(hours=60)),   # (comment number, from age, to age): day 2
         (2, timedelta(hours=84), timedelta(hours=132))]  # day 4; windows are wider than the 8 h run gap
MAX_REPLIES = 15
MIN_GAP = timedelta(hours=8)               # story.yml starts this often; real work at most every 8 h


def ig_comments(media: str, token: str) -> list[dict]:
    d = _graph(http_request("GET", f"{GRAPH}/{media}/comments", params={
        "fields": "id,text,username,replies{username}", "limit": "50", "access_token": token}), "IG comments")
    return d.get("data") or []


def main() -> int:
    dry = env_flag("DRY_RUN")
    now = datetime.now(timezone.utc)
    st = read_json(STATE, {})
    if not dry and not env_flag("FORCE") and st.get("last_run"):
        if now - datetime.fromisoformat(st["last_run"]) < MIN_GAP:
            LOG.info("Last engage run %s, under %d h ago: nothing to do.", st["last_run"], MIN_GAP.seconds // 3600)
            return 0
    replied = set(st.get("replied", []))
    bumped = set(st.get("bumped", []))
    styles: dict = st.get("styles", {})       # post key -> style of its day-2 comment, so day 4 picks another
    rnd = random.Random()
    recent = [p for p in read_json(REELS, {}).get("posted", [])
              if now - datetime.fromisoformat(p["at"]) < WINDOW]
    LOG.info("%d reels in the last 7 days.", len(recent))
    games: dict[str, tuple[str, str]] = {}

    def game(slug: str) -> tuple[str, str]:
        """(title, genre word) for the comment lines."""
        if slug not in games:
            try:
                t = game_info(slug)["title"]
            except Exception as exc:  # the line needs a name; fall back to a readable slug, said out loud
                LOG.warning("%s: no title (%s)", slug, exc)
                t = slug.replace("-", " ").title()
            games[slug] = (t, viral.genre_word(viral.categories(slug)))
        return games[slug]

    def bumps(plat: str, pid: str, p: dict, post) -> None:
        """Our day-2 / day-4 comment on one post, if it is due and not made yet."""
        age = now - datetime.fromisoformat(p["at"])
        for n, lo, hi in BUMPS:
            key = f"{plat}{n}:{pid}"
            if not (lo <= age <= hi) or key in bumped:
                continue
            t, g = game(p["slug"])
            style, text = viral.styled_comment(n, t, f"{SITE}/games/{p['slug']}/", g, rnd,
                                               avoid=(styles.get(f"{plat}:{pid}", ""), p.get("c0_style", "")))
            LOG.info("%s day-%d comment (%s) on %s: %r", plat, 2 * n, style, p["slug"], text)
            if not dry:
                post(text)
            bumped.add(key)
            styles[f"{plat}:{pid}"] = style
            did["bumps"] += 1

    did = {"ig_replies": 0, "yt_replies": 0, "th_replies": 0, "bumps": 0}
    errors = []

    # ---- Instagram
    token, ig_id = os.environ.get("IG_ACCESS_TOKEN"), os.environ.get("IG_USER_ID")
    if token and ig_id:
        try:
            me = _graph(http_request("GET", f"{GRAPH}/{ig_id}", params={"fields": "username", "access_token": token}),
                        "IG account")["username"]
            for p in recent:
                media = p.get("instagram")
                if not media:
                    continue
                for c in ig_comments(media, token):
                    if did["ig_replies"] >= MAX_REPLIES:
                        break
                    ours = c.get("username") == me
                    answered = any(r.get("username") == me for r in (c.get("replies") or {}).get("data", []))
                    if ours or answered or c["id"] in replied:
                        continue
                    text = viral.reply_for(c.get("text", ""), rnd)
                    LOG.info("IG reply to @%s on %s: %r -> %r", c.get("username"), p["slug"], c.get("text", "")[:60], text)
                    if not dry:
                        _graph(http_request("POST", f"{GRAPH}/{c['id']}/replies",
                                            data={"message": text, "access_token": token}), "IG reply")
                    replied.add(c["id"])
                    did["ig_replies"] += 1
                bumps("ig", media, p, lambda text, m=media: _graph(http_request(
                    "POST", f"{GRAPH}/{m}/comments", data={"message": text, "access_token": token}), "IG comment"))
        except Exception as exc:  # one platform failing must not stop the other; reported and exit code 1
            errors.append(f"instagram: {exc}")
            LOG.error("instagram FAILED: %s", exc)

    # ---- YouTube
    if yt.ready():
        try:
            s = yt.session()
            for p in recent:
                vid = p.get("youtube")
                if not vid:
                    continue
                for c in yt.threads(s, vid):
                    if did["yt_replies"] >= MAX_REPLIES:
                        break
                    if c["author"] == s["me"] or c["replied"] or c["id"] in replied:
                        continue
                    text = viral.reply_for(c["text"], rnd)
                    LOG.info("YouTube reply on %s: %r -> %r", p["slug"], c["text"][:60], text)
                    if not dry:
                        yt.reply(s, c["id"], text)
                    replied.add(c["id"])
                    did["yt_replies"] += 1
                bumps("yt", vid, p, lambda text, v=vid: yt.comment(s, v, text))
        except Exception as exc:
            errors.append(f"youtube: {exc}")
            LOG.error("youtube FAILED: %s", exc)

    # ---- Threads (token kept fresh by reel.py; read here without refreshing)
    tt = threads_token(token, refresh=False) if token else None
    if tt:
        try:
            me_th = th.me(tt)
            for p in recent:
                post_id = p.get("threads")
                if not post_id:
                    continue
                conv = th.conversation(tt, post_id)
                answered = {r["replied_to"] for r in conv if r["username"] == me_th}
                for c in conv:
                    if did["th_replies"] >= MAX_REPLIES:
                        break
                    if c["username"] == me_th or c["id"] in answered or c["id"] in replied:
                        continue
                    text = viral.reply_for(c["text"], rnd)
                    LOG.info("Threads reply to @%s on %s: %r -> %r", c["username"], p["slug"], c["text"][:60], text)
                    if not dry:
                        th.reply(tt, c["id"], text)
                    replied.add(c["id"])
                    did["th_replies"] += 1
                bumps("th", post_id, p, lambda text, m=post_id: th.reply(tt, m, text))
        except Exception as exc:
            errors.append(f"threads: {exc}")
            LOG.error("threads FAILED: %s", exc)

    LOG.info("Done%s: %s", " (dry run, nothing posted)" if dry else "", did)
    if not dry:
        write_json(STATE, {"last_run": now.isoformat(timespec="seconds"),
                           "replied": sorted(replied)[-3000:], "bumped": sorted(bumped)[-1000:],
                           "styles": dict(list(styles.items())[-500:])})
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
