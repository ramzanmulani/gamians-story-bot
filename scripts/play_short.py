"""Post the next queued gameplay short (made by the Gamians play bot on the PC) as an Instagram reel.

The play bot uploads each day's shorts as assets of the release tagged `play-shorts`:
  <YYYYMMDD>-<k>.mp4  + <YYYYMMDD>-<k>.json  ({"caption", "comment", "cover_sec"})
Each run posts the OLDEST pair, then deletes both assets (the queue is the release itself).
Pairs older than MAX_AGE_DAYS are dropped without posting (a stale short is not worth posting).
One reel per run; the workflow's cron spreads them over the day.
"""
from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from common import LOG, http_request, load_config, require_env
from spotlight import GRAPH, _graph
import host

TAG = "play-shorts"
MAX_AGE_DAYS = 3
API = "https://api.github.com"


def gh(method: str, path: str, token: str, **kw):
    r = http_request(method, path if path.startswith("http") else f"{API}{path}",
                     headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}, **kw)
    if r.status_code >= 400 and not (method == "DELETE" and r.status_code == 404):
        raise RuntimeError(f"GitHub {method} {path}: HTTP {r.status_code} {r.text[:200]}")
    return r


def post_reel(ig_id: str, token: str, url: str, caption: str, cover_ms: int) -> str:
    c = _graph(http_request("POST", f"{GRAPH}/{ig_id}/media",
                            data={"media_type": "REELS", "video_url": url, "caption": caption, "share_to_feed": "true",
                                  "thumb_offset": str(cover_ms), "access_token": token}), "IG reel container")["id"]
    for _ in range(75):
        st = _graph(http_request("GET", f"{GRAPH}/{c}", params={"fields": "status_code,status", "access_token": token}), "IG reel status")
        if st.get("status_code") == "FINISHED":
            break
        if st.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"IG could not process the reel: {st}")
        time.sleep(8)
    else:
        raise RuntimeError("IG reel still processing after 10 minutes")
    return _graph(http_request("POST", f"{GRAPH}/{ig_id}/media_publish", data={"creation_id": c, "access_token": token}), "IG reel publish")["id"]


def main() -> int:
    gtok, slug = require_env("GITHUB_TOKEN"), host.repo_slug()
    r = gh("GET", f"/repos/{slug}/releases/tags/{TAG}", gtok)
    assets = {a["name"]: a for a in r.json().get("assets", [])}
    pairs = sorted(n[:-4] for n in assets if n.endswith(".mp4") and n[:-4] + ".json" in assets)
    LOG.info("queue: %d short(s) waiting", len(pairs))
    today = datetime.now(timezone.utc).date()
    for name in list(pairs):   # drop stale ones
        try:
            age = (today - datetime.strptime(name[:8], "%Y%m%d").date()).days
        except ValueError:
            age = 0
        if age > MAX_AGE_DAYS:
            LOG.info("dropping stale %s (%d days old)", name, age)
            for ext in (".mp4", ".json"):
                gh("DELETE", f"/repos/{slug}/releases/assets/{assets[name + ext]['id']}", gtok)
            pairs.remove(name)
    if not pairs:
        LOG.info("nothing to post")
        return 0
    name = pairs[0]
    dl = {"Authorization": f"Bearer {gtok}", "Accept": "application/octet-stream"}
    meta = http_request("GET", assets[name + ".json"]["url"], headers=dl).json()
    work = Path("work"); work.mkdir(exist_ok=True)
    mp4 = work / f"play-{name}.mp4"
    mp4.write_bytes(http_request("GET", assets[name + ".mp4"]["url"], headers=dl, timeout=300).content)
    LOG.info("posting %s (%.1f MB)", name, mp4.stat().st_size / 1e6)

    cfg = load_config()
    url = host.publish_file(mp4, repo_slug=slug, token=gtok, pages_origin=cfg["account"]["pages_origin"], retention_hours=48,
                            wait_sec=int(cfg.get("hosting", {}).get("pages_wait_sec", 240)))
    ig_id, itok = require_env("IG_USER_ID"), require_env("IG_ACCESS_TOKEN")
    media = post_reel(ig_id, itok, url, meta["caption"], int(float(meta.get("cover_sec", 1)) * 1000))
    LOG.info("IG reel posted: %s", media)
    if meta.get("comment"):
        try:
            _graph(http_request("POST", f"{GRAPH}/{media}/comments", data={"message": meta["comment"], "access_token": itok}), "IG comment")
        except Exception as exc:  # the reel is up; a missing comment is not worth failing the run
            LOG.warning("first comment not posted: %s", exc)
    for ext in (".mp4", ".json"):   # done: out of the queue
        gh("DELETE", f"/repos/{slug}/releases/assets/{assets[name + ext]['id']}", gtok)
    return 0


if __name__ == "__main__":
    sys.exit(main())
