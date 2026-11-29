# Saves the token on the clipboard as a GitHub secret of the Gamians bot, then wipes the clipboard.
#   -Kind threads : clipboard = Threads token from the User Token Generator -> THREADS_TOKEN
#   -Kind page    : clipboard = LONG-LIVED Facebook USER token (Access Token Debugger -> Extend).
#                   Only the Gamians Page's own token (never expires) is stored -> IG_ACCESS_TOKEN.
#                   No other Page (Mythical Motions) is ever saved or touched.
#   -Kind bluesky : clipboard = Bluesky APP password (Settings > Privacy and security > App passwords)
#                   -> BSKY_APP_PASSWORD, plus the handle you type -> BSKY_HANDLE
param([Parameter(Mandatory)][ValidateSet('threads','page','bluesky')][string]$Kind)
$ErrorActionPreference = 'Continue'
$repo = 'ramzanmulani/gamians-story-bot'
$GAMIANS_PAGE = '1446723075187185'
$LOG = Join-Path $PSScriptRoot 'save_secret.log'
function Log($m) { Add-Content -Path $LOG -Value ("{0:s} [{1}] {2}" -f (Get-Date), $Kind, $m) }
function Fail($m) { Log "FAIL: $m"; Write-Host "  $m" -ForegroundColor Red; exit 1 }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$t = ((Get-Clipboard -Raw) -replace '\s', '')
Log ("clipboard: {0} chars, starts with '{1}'" -f $t.Length, ($(if ($t.Length -ge 4) { $t.Substring(0, 4) } else { $t })))
if ($Kind -eq 'bluesky') {
    if ($t -notmatch '^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$') { Fail 'The clipboard does not hold a Bluesky app password (looks like abcd-efgh-ijkl-mnop). Copy it first (Ctrl+C), then run this again.' }
    $h = (Read-Host '  Gamians Bluesky handle (for example gamians.bsky.social)').Trim().TrimStart('@')
    try { $s = Invoke-RestMethod -Method Post -Uri 'https://bsky.social/xrpc/com.atproto.server.createSession' -ContentType 'application/json' -Body (@{identifier = $h; password = $t} | ConvertTo-Json) } catch { Fail "Bluesky refused this handle + app password: $($_.Exception.Message)" }
    if ($s.handle -match 'mythical') { Fail "This is @$($s.handle), not the Gamians account. Not saved." }
    $s.handle | gh secret set BSKY_HANDLE --repo $repo
    if ($LASTEXITCODE -ne 0) { Fail 'gh could not save the handle.' }
    $t | gh secret set BSKY_APP_PASSWORD --repo $repo
    if ($LASTEXITCODE -ne 0) { Fail 'gh could not save the secret.' }
    Log "OK: BSKY_HANDLE + BSKY_APP_PASSWORD saved for $($s.handle)"
    Write-Host "  Bluesky @$($s.handle) saved. The daily post goes there from now on." -ForegroundColor Green
    Set-Clipboard -Value ' '
    Write-Host '  Clipboard wiped.'
    exit 0
}
if ($t.Length -lt 60) { Fail 'The clipboard does not hold a token. Copy it first (Ctrl+C), then run this again.' }

if ($Kind -eq 'threads') {
    try { $me = Invoke-RestMethod "https://graph.threads.net/v1.0/me?fields=username&access_token=$t" } catch { $body = ''; try { $body = (New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch {}; Fail "Threads refused this token: $($_.Exception.Message) $body" }
    if ($me.username -ne 'gamians_com') { Fail "This token is for @$($me.username), not @gamians_com. Not saved." }
    $t | gh secret set THREADS_TOKEN --repo $repo
    if ($LASTEXITCODE -ne 0) { Fail 'gh could not save the secret.' }
    Log 'OK: THREADS_TOKEN saved'
    Write-Host '  Threads token for @gamians_com saved.' -ForegroundColor Green
} else {
    try { $pg = Invoke-RestMethod "https://graph.facebook.com/v21.0/$($GAMIANS_PAGE)?fields=name,access_token&access_token=$t" } catch { Fail "Facebook refused this token: $($_.Exception.Message)" }
    if (-not $pg.access_token) { Fail 'No Gamians Page token came back - the token needs pages_show_list + pages_manage_posts.' }
    $dbg = Invoke-RestMethod "https://graph.facebook.com/v21.0/debug_token?input_token=$($pg.access_token)&access_token=$($pg.access_token)"
    if ($dbg.data.expires_at -ne 0) { Fail 'That Page token still expires - the user token was the short 1-hour one. Extend it in the Access Token Debugger first.' }
    $sc = $dbg.data.scopes -join ','
    if ($sc -notmatch 'pages_manage_posts') { Fail "Token is missing pages_manage_posts (has: $sc). Not saved." }
    $pg.access_token | gh secret set IG_ACCESS_TOKEN --repo $repo
    if ($LASTEXITCODE -ne 0) { Fail 'gh could not save the secret.' }
    Write-Host "  Gamians Page token saved (never expires). Scopes: $sc" -ForegroundColor Green
}
Set-Clipboard -Value ' '
Write-Host '  Clipboard wiped.'
