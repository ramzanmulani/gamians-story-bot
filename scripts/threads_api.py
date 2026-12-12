"""Threads replies: our comment under our own reel, and answers to viewer replies.

Posting a reply needs the token's threads_manage_replies permission; reading replies needs threads_read_replies.
"""

from __future__ import annotations

import time

from common import http_request
from spotlight import THREADS, _graph


def me(token: str) -> str:
    """Our Threads username."""
    return _graph(http_request("GET", f"{THREADS}/me", params={"fields": "username", "access_token": token}),
                  "Threads account")["username"]


def reply(token: str, to_id: str, text: str) -> str:
    """Publish a text reply under a post or a reply; returns the new reply's id."""
    c = _graph(http_request("POST", f"{THREADS}/me/threads",
                            data={"media_type": "TEXT", "text": text[:500], "reply_to_id": to_id, "access_token": token}),
               "Threads reply container")["id"]
    for wait in (3, 10, 30):                 # a text container is usually ready at once; Meta asks to wait if not
        time.sleep(wait)
        try:
            return _graph(http_request("POST", f"{THREADS}/me/threads_publish",
                                       data={"creation_id": c, "access_token": token}), "Threads reply publish")["id"]
        except RuntimeError as exc:
            last = exc
    raise last


def conversation(token: str, post_id: str) -> list[dict]:
    """Every reply under a post, nested ones too: [{id, username, text, replied_to}]."""
    d = _graph(http_request("GET", f"{THREADS}/{post_id}/conversation", params={
        "fields": "id,text,username,replied_to", "reverse": "false", "limit": "100", "access_token": token}),
        "Threads replies")
    return [{"id": r["id"], "username": r.get("username", ""), "text": r.get("text", ""),
             "replied_to": (r.get("replied_to") or {}).get("id", "")} for r in d.get("data") or []]
