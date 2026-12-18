"""Delete given posts by id (manual only, run from delete.yml).

IDS = "instagram:<id>,facebook:<id>,threads:<id>,..."
DRY_RUN=true only checks that each post still exists.
Exits 1 if any delete fails, so a failure is visible in Actions.
"""

from __future__ import annotations

import os
import sys

from common import LOG, http_request
from spotlight import GRAPH, THREADS, threads_token


def main() -> int:
    ids = [p.strip() for p in os.environ.get("IDS", "").split(",") if p.strip()]
    dry = os.environ.get("DRY_RUN", "true").lower() == "true"
    token, ig_id = os.environ["IG_ACCESS_TOKEN"], os.environ["IG_USER_ID"]
    page_token = None
    th_token = None
    failed = 0
    for item in ids:
        platform, _, pid = item.partition(":")
        if platform == "instagram":
            base, tok = GRAPH, token
        elif platform == "facebook":
            if page_token is None:
                from fb_api import FacebookClient
                page = FacebookClient.resolve(token, prefer_ig_user_id=ig_id)
                page_token, page_id = page._token, page.page_id
            base, tok = GRAPH, page_token
            if "_" not in pid:  # a bare id is a Page post id; Graph wants <page>_<post>
                pid = f"{page_id}_{pid}"
        elif platform == "threads":
            if th_token is None:
                th_token = threads_token(token, refresh=False)
            base, tok = THREADS, th_token
        else:
            LOG.error("unknown platform in %s", item)
            failed += 1
            continue
        r = http_request("GET", f"{base}/{pid}", params={"fields": "id", "access_token": tok}, attempts=2)
        if r.status_code >= 400:
            LOG.info("%s %s: not found (HTTP %s) %s", platform, pid, r.status_code, r.text[:300])
            continue
        if dry:
            LOG.info("%s %s: exists, would delete", platform, pid)
            continue
        r = http_request("DELETE", f"{base}/{pid}", params={"access_token": tok}, attempts=2)
        if r.status_code < 400:
            LOG.info("%s %s: DELETED", platform, pid)
        else:
            failed += 1
            LOG.error("%s %s: delete FAILED HTTP %s %s", platform, pid, r.status_code, r.text[:300])
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
