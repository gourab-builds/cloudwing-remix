#!/bin/zsh
cd "$(dirname "$0")" || exit 1
url=http://127.0.0.1:8850/
if /usr/bin/curl -fsS "$url" | /usr/bin/grep -q 'Cloudwing · Hummingbird'; then
  /usr/bin/open "$url"
  exit 0
fi
python3 -m http.server 8850 --bind 127.0.0.1 &
server=$!
trap 'kill "$server" 2>/dev/null' EXIT INT TERM
sleep 1
/usr/bin/open "$url"
wait "$server"
