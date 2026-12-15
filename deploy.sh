#!/usr/bin/env bash
# Deploy the GPX Street View website to the VPS: push, pull, restart, health check.
# Stops at the first error. Based on the deploy script of buurtrapport, without its build step:
# this app has no dependencies and no build, the blog is rendered per request.
set -euo pipefail

git push
# Keepalive: when the connection drops halfway, ssh gives up after ±1 minute instead of hanging.
ssh -o ServerAliveInterval=15 -o ServerAliveCountMax=4 vimexx bash -s << 'REMOTE'
set -euo pipefail
cd /home/bruno/projects/gpx-street-view
git pull -q
# Check that the app starts (all posts parse) before touching the live one.
PORT=8099 timeout 3 node server.js > /tmp/gpx-street-view-check.log 2>&1 || [ $? -eq 124 ] || { cat /tmp/gpx-street-view-check.log; exit 1; }
sudo -n systemctl restart gpx-street-view
sleep 1
curl -fsS http://127.0.0.1:8004/health && echo
REMOTE
