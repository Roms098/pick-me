#!/usr/bin/env bash
# Starts PYDEX whenever Termux is opened.  On: bash dex/autostart.sh   With the web address too: bash dex/autostart.sh site   Off: bash dex/autostart.sh off
# It keeps one marked line in ~/.bashrc and touches nothing else there.
set -e
dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); rc="$HOME/.bashrc"; mark='# pydex-autostart'
touch "$rc"; tmp=$(mktemp); grep -vF "$mark" "$rc" > "$tmp" || true
if [ "$1" != off ]; then
  [ -z "$(tail -c1 "$tmp")" ] || echo >> "$tmp"
  # only in a window someone is looking at, and only if PYDEX is not running already
  printf 'if [[ $- == *i* ]] && [ -f %q ] && ! (exec 3<>/dev/tcp/127.0.0.1/8791) 2>/dev/null; then node %q%s; fi %s\n' "$dir/server.js" "$dir/server.js" "$([ "$1" = site ] && echo " site")" "$mark" >> "$tmp"
fi
cat "$tmp" > "$rc"; rm -f "$tmp"
if [ "$1" = off ]; then echo 'PYDEX no longer starts by itself.'; else echo 'Done. PYDEX starts when you open Termux. Ctrl+C stops it and gives you the normal prompt.'; fi
