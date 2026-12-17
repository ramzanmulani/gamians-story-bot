"""Extra places the daily spotlight goes: Bluesky (image post) and the Gamians Reddit profile (link post).

Each one runs only when its secrets exist, so a missing account is a quiet skip, never a failed run.
    Bluesky: BSKY_HANDLE + BSKY_APP_PASSWORD (an app password, not the account password)
    Reddit:  REDDIT_CLIENT_ID + REDDIT_REFRESH_TOKEN + REDDIT_USERNAME (made once by scripts/reddit_connect.py)
Reddit posts go ONLY to the account's own profile (u_<name>), never into other subreddits.
"""

from __future__ import annotations

import io
import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from common import http_request

BSKY = "https://bsky.social/xrpc"
UA = "gamians-spotlight/1.0"


def _json(resp, what: str) -> dict:
    try:
        data = resp.json()
    except ValueError:
        raise RuntimeError(f"{what}: HTTP {resp.status_code} {resp.text[:200]}")
    if resp.status_code >= 400:
        raise RuntimeError(f"{what}: HTTP {resp.status_code} {data.get('error', '')} {data.get('message', '')}".strip())
    return data


# ---------------------------------------------------------------- Bluesky

def bluesky_ready() -> bool:
    return bool(os.environ.get("BSKY_HANDLE") and os.environ.get("BSKY_APP_PASSWORD"))


# Bluesky allows 300 characters, so the follow links are clickable words instead of full addresses
FOLLOW_WORDS = "Follow us: YouTube | Instagram"


def bluesky_text(opener: str, closer: str, url: str) -> str:
    tags = "#gamians #browsergames #indiegames"
    for t in (f"{opener}\n\n{closer}\n{url}\n{FOLLOW_WORDS}\n\n{tags}", f"{opener}\n{url}\n{FOLLOW_WORDS}\n{tags}",
              f"{opener}\n{url}\n{FOLLOW_WORDS}", f"{opener[:200]}\n{url}\n{FOLLOW_WORDS}"):
        if len(t) <= 300:
            return t
    return url


def _facets(text: str) -> list[dict]:
    """Clickable link and hashtags (Bluesky wants UTF-8 byte offsets)."""
    out = []
    b = text.encode("utf-8")
    for m in re.finditer(rb"https?://\S+", b):
        out.append({"index": {"byteStart": m.start(), "byteEnd": m.end()},
                    "features": [{"$type": "app.bsky.richtext.facet#link", "uri": m.group().decode()}]})
    at = b.rfind(FOLLOW_WORDS.encode())
    if at >= 0:
        for word in ("YouTube", "Instagram"):
            start = b.index(word.encode(), at)
            out.append({"index": {"byteStart": start, "byteEnd": start + len(word)},
                        "features": [{"$type": "app.bsky.richtext.facet#link", "uri": f"https://gamians.com/{word.lower()}"}]})
    for m in re.finditer(rb"(?:^|\s)(#[A-Za-z0-9_]+)", b):
        out.append({"index": {"byteStart": m.start(1), "byteEnd": m.end(1)},
                    "features": [{"$type": "app.bsky.richtext.facet#tag", "tag": m.group(1)[1:].decode()}]})
    return out


def _jpeg_under(path: Path, limit: int = 950_000) -> tuple[bytes, int, int]:
    im = Image.open(path).convert("RGB")
    for q in (90, 82, 74, 66, 58):
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, optimize=True)
        if buf.tell() <= limit:
            return buf.getvalue(), im.width, im.height
    raise RuntimeError(f"Bluesky: {path.name} stays over {limit} bytes even at quality 58")


def post_bluesky(image: Path, text: str, alt: str) -> str:
    s = _json(http_request("POST", f"{BSKY}/com.atproto.server.createSession",
                           json={"identifier": os.environ["BSKY_HANDLE"], "password": os.environ["BSKY_APP_PASSWORD"]}),
              "Bluesky sign-in")
    auth = {"Authorization": f"Bearer {s['accessJwt']}"}
    data, w, h = _jpeg_under(image)
    blob = _json(http_request("POST", f"{BSKY}/com.atproto.repo.uploadBlob", data=data,
                              headers={**auth, "Content-Type": "image/jpeg"}), "Bluesky image upload")["blob"]
    record = {
        "$type": "app.bsky.feed.post",
        "text": text,
        "facets": _facets(text),
        "langs": ["en"],
        "createdAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
        "embed": {"$type": "app.bsky.embed.images",
                  "images": [{"alt": alt[:900], "image": blob, "aspectRatio": {"width": w, "height": h}}]},
    }
    r = _json(http_request("POST", f"{BSKY}/com.atproto.repo.createRecord", headers=auth,
                           json={"repo": s["did"], "collection": "app.bsky.feed.post", "record": record}), "Bluesky post")
    return r["uri"]


VIDEO = "https://video.bsky.app/xrpc"


def _bsky_session() -> tuple[dict, dict]:
    s = _json(http_request("POST", f"{BSKY}/com.atproto.server.createSession",
                           json={"identifier": os.environ["BSKY_HANDLE"], "password": os.environ["BSKY_APP_PASSWORD"]}),
              "Bluesky sign-in")
    return s, {"Authorization": f"Bearer {s['accessJwt']}"}


def _bsky_service_auth(auth: dict, aud: str, lxm: str) -> dict:
    """A short-lived token for another Bluesky service (the video service), scoped to one method."""
    tok = _json(http_request("GET", f"{BSKY}/com.atproto.server.getServiceAuth", headers=auth,
                             params={"aud": aud, "lxm": lxm, "exp": int(time.time()) + 1800}), "Bluesky service auth")
    return {"Authorization": f"Bearer {tok['token']}"}


def bluesky_video_check() -> str:
    """Read-only: can this account upload a video today? (Bluesky wants a verified e-mail and has a daily cap.)"""
    _, auth = _bsky_session()
    lim = _json(http_request("GET", f"{VIDEO}/app.bsky.video.getUploadLimits",
                             headers=_bsky_service_auth(auth, "did:web:video.bsky.app", "app.bsky.video.getUploadLimits")),
                "Bluesky upload limits")
    if not lim.get("canUpload"):
        raise RuntimeError(f"Bluesky will not take a video now: {lim.get('message') or lim.get('error') or lim}")
    return f"ok, {lim.get('remainingDailyVideos')} videos left today"


def post_bluesky_video(video: Path, text: str, alt: str, width: int = 1080, height: int = 1920) -> str:
    s, auth = _bsky_session()
    pds = next(x["serviceEndpoint"] for x in s["didDoc"]["service"] if x.get("id") == "#atproto_pds")
    vauth = _bsky_service_auth(auth, "did:web:" + re.sub(r"^https?://", "", pds).rstrip("/"), "com.atproto.repo.uploadBlob")
    data = video.read_bytes()
    if len(data) > 100_000_000:
        raise RuntimeError(f"Bluesky: {video.name} is {len(data) // 1_000_000} MB, over the 100 MB video limit")
    r = http_request("POST", f"{VIDEO}/app.bsky.video.uploadVideo", params={"did": s["did"], "name": video.name},
                     data=data, headers={**vauth, "Content-Type": "video/mp4"}, timeout=300, attempts=2)
    job = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
    job = job.get("jobStatus", job)            # 409 "already_exists" still carries the job
    if r.status_code >= 400 and not job.get("jobId"):
        raise RuntimeError(f"Bluesky video upload: HTTP {r.status_code} {r.text[:200]}")
    blob, t_end = job.get("blob"), time.monotonic() + 600
    while not blob:                            # the service transcodes; wait for it (a reel takes about a minute)
        if job.get("state") == "JOB_STATE_FAILED":
            raise RuntimeError(f"Bluesky video processing failed: {job.get('error')} {job.get('message')}")
        if time.monotonic() > t_end:
            raise RuntimeError(f"Bluesky video still processing after 10 min (last state {job.get('state')})")
        time.sleep(5)
        job = _json(http_request("GET", f"{VIDEO}/app.bsky.video.getJobStatus", params={"jobId": job["jobId"]}),
                    "Bluesky video status")["jobStatus"]
        blob = job.get("blob")
    record = {
        "$type": "app.bsky.feed.post",
        "text": text,
        "facets": _facets(text),
        "langs": ["en"],
        "createdAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
        "embed": {"$type": "app.bsky.embed.video", "video": blob, "alt": alt[:900],
                  "aspectRatio": {"width": width, "height": height}},
    }
    r = _json(http_request("POST", f"{BSKY}/com.atproto.repo.createRecord", headers=auth,
                           json={"repo": s["did"], "collection": "app.bsky.feed.post", "record": record}), "Bluesky post")
    return r["uri"]


# ---------------------------------------------------------------- Reddit (own profile only)

def reddit_ready() -> bool:
    return all(os.environ.get(k) for k in ("REDDIT_CLIENT_ID", "REDDIT_REFRESH_TOKEN", "REDDIT_USERNAME"))


def reddit_title(title: str, blurb: str) -> str:
    first = re.split(r"(?<=[.!?])\s", blurb.strip())[0] if blurb.strip() else ""
    t = f"{title}: {first} (free, plays in the browser)" if first else f"{title} - free browser game, no download"
    return t if len(t) <= 300 else t[:297] + "..."


def post_reddit(title: str, url: str) -> str:
    user = os.environ["REDDIT_USERNAME"]
    ua = {"User-Agent": f"{UA} (by u/{user})"}
    tok = _json(http_request("POST", "https://www.reddit.com/api/v1/access_token", headers=ua,
                             auth=(os.environ["REDDIT_CLIENT_ID"], os.environ.get("REDDIT_CLIENT_SECRET", "")),
                             data={"grant_type": "refresh_token", "refresh_token": os.environ["REDDIT_REFRESH_TOKEN"]}),
                "Reddit sign-in")
    if "access_token" not in tok:
        raise RuntimeError(f"Reddit sign-in: {tok.get('error', tok)}")
    r = _json(http_request("POST", "https://oauth.reddit.com/api/submit",
                           headers={**ua, "Authorization": f"bearer {tok['access_token']}"},
                           data={"sr": f"u_{user}", "kind": "link", "title": title, "url": url, "resubmit": "true",
                                 "sendreplies": "true", "api_type": "json"}), "Reddit post")
    j = r.get("json", {})
    if j.get("errors"):
        raise RuntimeError(f"Reddit post: {j['errors']}")
    return j.get("data", {}).get("url", "")
