"""One-time: connect the Gamians YouTube channel to the daily gameplay reel (CONNECT-YOUTUBE.bat runs this).

Before running it, in Google Cloud (console.cloud.google.com), signed in as the Gamians Google account:
  1. New project "gamians-shorts".
  2. APIs & Services > Library > "YouTube Data API v3" > Enable.
  3. Google Auth Platform > Branding / Audience: External, app name "Gamians Shorts", your email.
     Audience: press "Publish app" (In production), or the sign-in stops working after 7 days.
  4. Clients > Create client > Desktop app > Create > Download JSON.
Then this script: you pick that JSON file, press Allow on Google's page (it may say "Google hasn't verified this
app": Advanced > Go to Gamians Shorts), check the channel name, and it saves YT_CLIENT_ID, YT_CLIENT_SECRET and
YT_REFRESH_TOKEN as GitHub secrets. The token is never shown.
"""

from __future__ import annotations

import base64
import glob
import hashlib
import http.server
import json
import os
import secrets
import subprocess
import sys
import urllib.parse
import urllib.request
import webbrowser

REPO = "ramzanmulani/gamians-story-bot"
PORT = 8766
REDIRECT = f"http://127.0.0.1:{PORT}/"
SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl"


def fail(msg: str) -> None:
    print("  " + msg)
    sys.exit(1)


def client_file() -> str:
    if os.environ.get("YT_CLIENT_FILE"):       # hands-off mode: the client JSON path is given
        return os.environ["YT_CLIENT_FILE"]
    found = sorted(glob.glob(os.path.expanduser("~/Downloads/client_secret_*.json")), key=os.path.getmtime)
    if found:
        print(f"  Found {os.path.basename(found[-1])} in Downloads.")
        if input("  Use it? (y/n): ").strip().lower().startswith("y"):
            return found[-1]
    return input("  Drag the downloaded client JSON file here, then Enter: ").strip().strip('"')


def main() -> None:
    print("Step 1: the Google Cloud client file (see the steps at the top of scripts/youtube_connect.py).")
    try:
        cfg = json.load(open(client_file(), encoding="utf-8"))
        c = cfg.get("installed") or cfg.get("web") or {}
        cid, csec = c["client_id"], c["client_secret"]
    except Exception as exc:
        fail(f"Could not read that file ({exc}). Download the Desktop-app client JSON again.")
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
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

    srv = http.server.HTTPServer(("127.0.0.1", PORT), H)
    print("Step 2: Google's page opens. Sign in with the Gamians account, pick the Gamians channel, press Allow.")
    url = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
        "client_id": cid, "redirect_uri": REDIRECT, "response_type": "code", "scope": SCOPES, "state": state,
        "access_type": "offline", "prompt": "consent select_account",
        "code_challenge": challenge, "code_challenge_method": "S256"})
    if os.environ.get("YT_AUTH_URL_FILE"):     # hands-off mode: someone else opens the page in a signed-in browser
        with open(os.environ["YT_AUTH_URL_FILE"], "w", encoding="utf-8") as f:
            f.write(url)
        print("  Sign-in page address written; waiting for Google's answer.", flush=True)
    else:
        webbrowser.open(url)
    srv.timeout = 600
    srv.handle_request()
    if got.get("state") != state:
        fail(f"No answer from Google ({got.get('error', 'timed out')}). Run this again.")
    if "code" not in got:
        fail(f"Google said: {got.get('error', 'no code')}")
    body = urllib.parse.urlencode({"code": got["code"], "client_id": cid, "client_secret": csec,
                                   "redirect_uri": REDIRECT, "grant_type": "authorization_code",
                                   "code_verifier": verifier}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data=body), timeout=30) as r:
            tok = json.loads(r.read())
    except urllib.error.HTTPError as e:
        fail(f"Google said {e.code}: {e.read()[:200]!r}")
    if "refresh_token" not in tok:
        fail("No long-lived token came back. Remove the app's access in your Google account and run this again.")
    req = urllib.request.Request("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
                                 headers={"Authorization": "Bearer " + tok["access_token"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        items = json.loads(r.read()).get("items") or []
    if not items:
        fail("That Google account has no YouTube channel. Create the Gamians channel first, then run this again.")
    name = items[0]["snippet"]["title"]
    print(f"  Signed in to the YouTube channel: {name}")
    expect = os.environ.get("YT_EXPECT_CHANNEL")
    if expect is not None:                     # hands-off mode: save only when it is exactly the expected channel
        if name != expect:
            fail(f"Expected the channel '{expect}'. Nothing saved.")
    elif not input("  Post the daily gameplay Shorts to THIS channel? (y/n): ").strip().lower().startswith("y"):
        fail("Nothing saved.")
    for k, v in (("YT_CLIENT_ID", cid), ("YT_CLIENT_SECRET", csec), ("YT_REFRESH_TOKEN", tok["refresh_token"])):
        r = subprocess.run(["gh", "secret", "set", k, "--repo", REPO], input=v, text=True, capture_output=True)
        if r.returncode != 0:
            fail(f"gh could not save {k}: {r.stderr.strip()}")
    print(f"  YouTube channel '{name}' connected. Every gameplay reel now also goes there as a Short, with a comment.")


if __name__ == "__main__":
    main()
