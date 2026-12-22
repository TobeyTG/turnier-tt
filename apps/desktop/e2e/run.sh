#!/usr/bin/env bash
# Runs the end-to-end tests in a container: builds the app and drives it through tauri-driver.
# The repo is mounted read-only; screenshots of failed tests land in apps/desktop/e2e/results.
set -euo pipefail
cd "$(dirname "$0")/../../.."
app=apps/desktop

engine=${CONTAINER_ENGINE:-$(command -v podman || command -v docker)}
"$engine" build -q -t turnier-tt-e2e $app/e2e >/dev/null
mkdir -p $app/e2e/results
"$engine" run --rm --init \
  -v "$PWD":/src:ro \
  -v "$PWD/$app/e2e/results":/results \
  -v turnier-tt-e2e-target:/app/apps/desktop/src-tauri/target \
  -v turnier-tt-e2e-node-modules:/app/node_modules \
  -v turnier-tt-e2e-cargo:/opt/cargo/registry \
  -e E2E_CONTAINER=1 -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
  turnier-tt-e2e bash -c '
    set -euo pipefail
    tar -C /src --exclude=node_modules --exclude=./apps/desktop/src-tauri/target --exclude=./apps/desktop/e2e/results \
      --exclude=./apps/desktop/out --exclude=.next --exclude=.turbo --exclude=./.git -cf - . | tar -C /app -xf -
    trap "chown -R \$HOST_UID:\$HOST_GID /results" EXIT
    bun install --frozen-lockfile --filter @turnier-tt/desktop --filter @turnier-tt/e2e
    cd apps/desktop
    bunx tauri build --debug --no-bundle
    cd e2e && xvfb-run -a -s "-screen 0 1920x1080x24" dbus-run-session -- node_modules/.bin/wdio run wdio.conf.ts "$@"
  ' bash "$@"
