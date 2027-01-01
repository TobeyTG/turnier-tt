#!/usr/bin/env bash
# Prints the built manual (/handbuch/drucken/) to dist/Turnier-TT-Handbuch.pdf. Run after `astro build`.
# With --screenshots it crops the images in public/handbuch from `e2e/run.sh --spec specs/handbuch.ts` instead.
set -euo pipefail
cd "$(dirname "$0")/.."

shots=../desktop/e2e/results
crop() { if [ -f "$shots/$1" ]; then magick "$shots/$1" -crop "$2" +repage "public/handbuch/$3"; fi; }
if [ "${1:-}" = "--screenshots" ]; then
  crop screen-hall.png 1600x1000+0+0 hall.png
  crop screen-groups.png 1344x490+256+205 groups.png
  crop screen-players.png 1344x290+256+56 players.png
  crop screen-dialog-open.png 512x326+544+337 result.png
  crop screen-ko.png 1344x900+256+56 ko.png
  crop screen-ko-edit.png 1344x620+256+56 ko-edit.png
  crop screen-settings.png 944x340+256+56 settings.png
  exit
fi

port=4331
python3 -m http.server --directory dist $port >/dev/null 2>&1 &
preview=$!
trap 'kill $preview' EXIT
for _ in $(seq 50); do curl -sf "http://localhost:$port/handbuch/drucken/" >/dev/null && break; sleep 0.2; done
curl -sSf "http://localhost:$port/handbuch/drucken/" >/dev/null # or the PDF would be an error page

# Chrome first: on GitHub's machines AppArmor keeps Chromium from starting its sandbox.
browser=$(command -v google-chrome-stable || command -v google-chrome || command -v chromium)
"$browser" --headless --no-pdf-header-footer --print-to-pdf=dist/Turnier-TT-Handbuch.pdf \
  "http://localhost:$port/handbuch/drucken/"
echo "dist/Turnier-TT-Handbuch.pdf"
