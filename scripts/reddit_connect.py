"""One-time: connect the Gamians Reddit account to the daily spotlight (CONNECT-REDDIT.bat runs this).

1. Opens reddit.com/prefs/apps. There: "create another app" -> name gamians-poster, type "installed app",
   redirect uri http://localhost:8765/reddit -> create. Copy the id shown under the app name, paste it here.
2. Opens Reddit's "Allow" page; you press Allow while signed in as the Gamians account.
3. Saves REDDIT_CLIENT_ID, REDDIT_REFRESH_TOKEN, REDDIT_USERNAME as GitHub secrets. The token is never shown.
"""

from __future__ import annotations

import base64
import http.server
import json
import secrets
import subprocess
import sys
import urllib.parse
import urllib.request
import webbrowser

REPO = "ramzanmulani/gamians-story-bot"
REDIRECT = "http://localhost:8765/reddit"
UA = "gamians-spotlight/1.0 (connect)"


def fail(msg: str) -> None:
    print("  " + msg)
    sys.exit(1)


def post(url: str, data: dict, client_id: str) -> dict:
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(), headers={
        "User-Agent": UA, "Authorization": "Basic " + base64.b64encode(f"{client_id}:".encode()).decode()})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        fail(f"Reddit said {e.code}: {e.read()[:200]!r}")


def main() -> None:
    print("Step 1: Reddit's app page opens now. Create an 'installed app' with redirect uri", REDIRECT)
    webbrowser.open("https://www.reddit.com/prefs/apps")
    cid = input("  Paste the app id (the short code under the app name), then Enter: ").strip()
    if not (10 <= len(cid) <= 40) or " " in cid:
        fail("That does not look like a Reddit app id.")
    state = secrets.token_urlsafe(16)
    got: dict = {}

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            got.update({k: v[0] for k, v in q.items()})
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h2>Done - you can close this tab and go back to the black window.</h2>")

        def log_message(self, *a):
            pass

    srv = http.server.HTTPServer(("127.0.0.1", 8765), H)
    print("Step 2: press Allow on the Reddit page (signed in as the Gamians account).")
    webbrowser.open("https://www.reddit.com/api/v1/authorize?" + urllib.parse.urlencode({
        "client_id": cid, "response_type": "code", "state": state, "redirect_uri": REDIRECT,
        "duration": "permanent", "scope": "identity submit"}))
    srv.timeout = 300
    srv.handle_request()
    if got.get("state") != state:
        fail(f"No answer from Reddit ({got.get('error', 'timed out')}). Run this again.")
    if "code" not in got:
        fail(f"Reddit said: {got.get('error', 'no code')}")
    tok = post("https://www.reddit.com/api/v1/access_token",
               {"grant_type": "authorization_code", "code": got["code"], "redirect_uri": REDIRECT}, cid)
    if "refresh_token" not in tok:
        fail(f"No permanent token came back: {tok.get('error', tok)}")
    req = urllib.request.Request("https://oauth.reddit.com/api/v1/me",
                                 headers={"User-Agent": UA, "Authorization": "bearer " + tok["access_token"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        name = json.loads(r.read())["name"]
    if "mythical" in name.lower():
        fail(f"This is u/{name}, not the Gamians account. Nothing saved.")
    for k, v in (("REDDIT_CLIENT_ID", cid), ("REDDIT_REFRESH_TOKEN", tok["refresh_token"]), ("REDDIT_USERNAME", name)):
        r = subprocess.run(["gh", "secret", "set", k, "--repo", REPO], input=v, text=True, capture_output=True)
        if r.returncode != 0:
            fail(f"gh could not save {k}: {r.stderr.strip()}")
    print(f"  Reddit u/{name} connected. The daily game post goes to that profile from now on.")


if __name__ == "__main__":
    main()
