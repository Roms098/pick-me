#!/usr/bin/env bash
# Starts PYDEX with a temporary https address from Cloudflare (no account needed): bash dex/start.sh
set -e
command -v cloudflared >/dev/null 2>&1 || { command -v pkg >/dev/null 2>&1 && pkg install -y cloudflared; } || echo 'cloudflared could not be installed. PYDEX starts without a web address.'
exec node "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/server.js" site
