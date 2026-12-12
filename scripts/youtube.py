"""YouTube Shorts for the daily gameplay reel: upload the vertical reel with a title + description, then post
the first comment with the play link. Keys come from CONNECT-YOUTUBE.bat (scripts/youtube_connect.py):
GitHub secrets YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. Without them YouTube is skipped quietly.

Google (2026): uploads from an unaudited API project are no longer forced to private; the default limit is
100 uploads a day, so two reels a day fit easily.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

from common import http_request

TOKEN_URL = "https://oauth2.googleapis.com/token"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos"


def ready() -> bool:
    return all(os.environ.get(k) for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"))


def _token() -> str:
    r = http_request("POST", TOKEN_URL, data={
        "client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})
    data = r.json() if r.content else {}
    if r.status_code >= 400 or "access_token" not in data:
        raise RuntimeError(f"YouTube sign-in: HTTP {r.status_code} {data.get('error', '')} {data.get('error_description', '')}")
    return data["access_token"]


def _check(r, what: str) -> dict:
    try:
        data = r.json()
    except ValueError:
        data = {}
    if r.status_code >= 400:
        e = data.get("error", {}) if isinstance(data.get("error"), dict) else {}
        raise RuntimeError(f"{what}: HTTP {r.status_code} {e.get('message', r.text[:200])}")
    return data


def channel_check() -> str:
    """Read-only (dry run): sign in and name the channel the reels would go to."""
    tok = _token()
    d = _check(http_request("GET", f"{API}/channels", params={"part": "snippet", "mine": "true"},
                            headers={"Authorization": f"Bearer {tok}"}), "YouTube channel")
    items = d.get("items") or []
    if not items:
        raise RuntimeError("signed in, but this Google account has no YouTube channel")
    return items[0]["snippet"]["title"]


def post_short(video: Path, title: str, description: str, tags: list[str], comment: str) -> dict:
    """Upload as a public Short (vertical, under 3 min), then the first comment. Returns {'youtube': id, ...}."""
    tok = _token()
    auth = {"Authorization": f"Bearer {tok}"}
    meta = {"snippet": {"title": title[:100], "description": description[:4900], "tags": tags[:15], "categoryId": "20"},
            "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False}}
    size = video.stat().st_size
    r = http_request("POST", UPLOAD, params={"uploadType": "resumable", "part": "snippet,status"},
                     headers={**auth, "Content-Type": "application/json; charset=UTF-8",
                              "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)},
                     data=json.dumps(meta))
    _check(r, "YouTube upload start")
    loc = r.headers.get("Location")
    if not loc:
        raise RuntimeError("YouTube upload start: no upload address came back")
    r = http_request("PUT", loc, headers={**auth, "Content-Type": "video/mp4", "Content-Length": str(size)},
                     data=video.read_bytes(), timeout=600, attempts=2)
    vid = _check(r, "YouTube upload")["id"]
    out = {"youtube": vid}
    try:                                   # the Short is up either way; a failed comment is reported, not fatal
        c = _check(http_request("POST", f"{API}/commentThreads", params={"part": "snippet"},
                                headers={**auth, "Content-Type": "application/json"},
                                data=json.dumps({"snippet": {"videoId": vid, "topLevelComment": {
                                    "snippet": {"textOriginal": comment}}}})), "YouTube comment")
        out["yt_comment"] = c["id"]
    except Exception as exc:
        out["yt_comment_failed"] = str(exc)[:200]
    return out


# ---------------------------------------------------------------- comments under our Shorts (engage.py)

def session() -> dict:
    """Auth header plus our own channel id, so our own comments are never answered."""
    tok = _token()
    auth = {"Authorization": f"Bearer {tok}"}
    d = _check(http_request("GET", f"{API}/channels", params={"part": "id", "mine": "true"}, headers=auth),
               "YouTube channel")
    return {"auth": auth, "me": (d.get("items") or [{}])[0].get("id", "")}


def threads(s: dict, video_id: str) -> list[dict]:
    """Top-level comments on one video: id, author channel, text, and whether we already replied."""
    d = _check(http_request("GET", f"{API}/commentThreads", headers=s["auth"], params={
        "part": "snippet,replies", "videoId": video_id, "maxResults": "50", "order": "time", "textFormat": "plainText"}),
        "YouTube comments")
    out = []
    for it in d.get("items") or []:
        top = it["snippet"]["topLevelComment"]
        sn = top["snippet"]
        replied = any(r["snippet"].get("authorChannelId", {}).get("value") == s["me"]
                      for r in (it.get("replies") or {}).get("comments", []))
        out.append({"id": top["id"], "author": sn.get("authorChannelId", {}).get("value", ""),
                    "text": sn.get("textDisplay", ""), "replied": replied})
    return out


def reply(s: dict, parent_id: str, text: str) -> str:
    return _check(http_request("POST", f"{API}/comments", params={"part": "snippet"},
                               headers={**s["auth"], "Content-Type": "application/json"},
                               data=json.dumps({"snippet": {"parentId": parent_id, "textOriginal": text}})),
                  "YouTube reply")["id"]


def comment(s: dict, video_id: str, text: str) -> str:
    return _check(http_request("POST", f"{API}/commentThreads", params={"part": "snippet"},
                               headers={**s["auth"], "Content-Type": "application/json"},
                               data=json.dumps({"snippet": {"videoId": video_id, "topLevelComment": {
                                   "snippet": {"textOriginal": text}}}})), "YouTube comment")["id"]
