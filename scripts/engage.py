"""Keep the conversation going under our recent gameplay reels (engage.yml, twice a day).

For every reel posted in the last 7 days (state/reel.json):
  * replies once to each viewer comment on Instagram and YouTube (never to our own comments, never twice,
    at most MAX_REPLIES per platform per run, so the accounts never look like spam);
  * the day after a reel goes up, adds ONE fresh challenge / poll comment under it (once in its life).
What was answered is kept in state/engage.json. DRY_RUN=1 lists what it would post and posts nothing.
"""

from __future__ import annotations

import os
import random
from datetime import datetime, timedelta, timezone

from common import REPO_ROOT, LOG, env_flag, http_request, read_json, write_json
from spotlight import GRAPH, SITE, _graph, game_info
import viral
import youtube as yt

STATE = REPO_ROOT / "state" / "engage.json"
REELS = REPO_ROOT / "state" / "reel.json"
WINDOW = timedelta(days=7)
BUMP_FROM, BUMP_TO = timedelta(hours=20), timedelta(hours=72)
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
    rnd = random.Random()
    recent = [p for p in read_json(REELS, {}).get("posted", [])
              if now - datetime.fromisoformat(p["at"]) < WINDOW]
    LOG.info("%d reels in the last 7 days.", len(recent))
    titles: dict[str, str] = {}

    def title(slug: str) -> str:
        if slug not in titles:
            try:
                titles[slug] = game_info(slug)["title"]
            except Exception as exc:  # the bump line needs a name; fall back to a readable slug, said out loud
                LOG.warning("%s: no title (%s)", slug, exc)
                titles[slug] = slug.replace("-", " ").title()
        return titles[slug]

    did = {"ig_replies": 0, "yt_replies": 0, "bumps": 0}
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
                age = now - datetime.fromisoformat(p["at"])
                key = f"ig:{media}"
                if BUMP_FROM <= age <= BUMP_TO and key not in bumped:
                    text = viral.bump_comment(title(p["slug"]), f"{SITE}/games/{p['slug']}/", rnd)
                    LOG.info("IG next-day comment on %s: %r", p["slug"], text)
                    if not dry:
                        _graph(http_request("POST", f"{GRAPH}/{media}/comments",
                                            data={"message": text, "access_token": token}), "IG comment")
                    bumped.add(key)
                    did["bumps"] += 1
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
                age = now - datetime.fromisoformat(p["at"])
                key = f"yt:{vid}"
                if BUMP_FROM <= age <= BUMP_TO and key not in bumped:
                    text = viral.bump_comment(title(p["slug"]), f"{SITE}/games/{p['slug']}/", rnd)
                    LOG.info("YouTube next-day comment on %s: %r", p["slug"], text)
                    if not dry:
                        yt.comment(s, vid, text)
                    bumped.add(key)
                    did["bumps"] += 1
        except Exception as exc:
            errors.append(f"youtube: {exc}")
            LOG.error("youtube FAILED: %s", exc)

    LOG.info("Done%s: %s", " (dry run, nothing posted)" if dry else "", did)
    if not dry:
        write_json(STATE, {"last_run": now.isoformat(timespec="seconds"),
                           "replied": sorted(replied)[-3000:], "bumped": sorted(bumped)[-1000:]})
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
