#!/bin/sh
# Puts the app on a public link, for phones and teammates. Anyone with the address can use it.
# It works while this script runs and the computer is awake. The address changes every time.
# Needs cloudflared (brew install cloudflared).
cd "$(dirname "$0")/.." || exit 1
mkdir -p .dev; export PORT=4401 DATA="$PWD/.dev" ROOM=2000
trap 'kill $app $tunnel 2>/dev/null' EXIT INT TERM
command -v caffeinate >/dev/null && caffeinate -i -w $$ & # keeps a Mac awake while the link is up
node server/index.js & app=$!
cloudflared tunnel --no-autoupdate --protocol http2 --url http://127.0.0.1:4401 > .dev/tunnel.log 2>&1 & tunnel=$!
until url=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' .dev/tunnel.log | head -1) && [ -n "$url" ]; do kill -0 $tunnel 2>/dev/null || { cat .dev/tunnel.log; exit 1; }; sleep 1; done
echo "$url" | tee .dev/link; wait $tunnel
