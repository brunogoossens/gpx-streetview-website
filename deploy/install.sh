#!/usr/bin/env bash
# One-time switch on the VPS from Caddy's file_server to the Node app (needs sudo):
#   ssh -t vimexx 'cd ~/projects/gpx-street-view && git pull && sudo bash deploy/install.sh'
# Installs and starts the systemd service, then swaps the site block in /etc/caddy/Caddyfile for
# deploy/Caddyfile (a backup is kept next to it). Caddy is only reloaded when the app answers and
# the new Caddyfile validates.
set -euo pipefail
cd "$(dirname "$0")/.."

cp deploy/gpx-street-view.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now gpx-street-view
systemctl restart gpx-street-view
sleep 1
curl -fsS http://127.0.0.1:8004/health && echo

CADDYFILE=/etc/caddy/Caddyfile
BACKUP="$CADDYFILE.bak-$(date +%Y%m%d-%H%M%S)"
cp "$CADDYFILE" "$BACKUP"
# Put the old Caddyfile back if anything below fails.
trap 'cp "$BACKUP" "$CADDYFILE"; echo "Failed: $CADDYFILE restored from $BACKUP" >&2' ERR
python3 - "$CADDYFILE" deploy/Caddyfile << 'PY'
import re, sys
path, new_path = sys.argv[1], sys.argv[2]
text = open(path).read()
new = "".join(l for l in open(new_path) if not l.startswith("#")).strip() + "\n"
# The site block, from its address up to the closing brace at the start of a line.
block = re.compile(r"^gpx-street-viewer\.codemountain\.be \{\n.*?^\}\n", re.S | re.M)
if not block.search(text):
    sys.exit("No gpx-street-viewer.codemountain.be block found in " + path)
open(path, "w").write(block.sub(lambda m: new, text, count=1))
print("Caddyfile: gpx-street-viewer.codemountain.be now proxies to 127.0.0.1:8004")
PY
caddy validate --config "$CADDYFILE" --adapter caddyfile
systemctl reload caddy
trap - ERR
sleep 1
curl -fsS -o /dev/null -w "https://gpx-street-viewer.codemountain.be/ -> %{http_code}\n" https://gpx-street-viewer.codemountain.be/
