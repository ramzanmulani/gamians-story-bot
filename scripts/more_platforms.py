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


def bluesky_text(opener: str, closer: str, url: str) -> str:
    tags = "#gamians #browsergames #indiegames"
    for t in (f"{opener}\n\n{closer}\n{url}\n\n{tags}", f"{opener}\n{url}\n{tags}", f"{opener[:240]}\n{url}"):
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
