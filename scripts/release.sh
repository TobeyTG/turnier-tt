#!/usr/bin/env bash
# Usage: scripts/release.sh 0.1.0
# Bumps the version of the monorepo and the desktop app, commits and tags.
# Pushing the tag (git push --follow-tags) runs the release workflows.
set -euo pipefail
cd "$(dirname "$0")/.."

version=${1:?usage: scripts/release.sh <version>}
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a semver version: $version" >&2; exit 1; }
[[ -z $(git status --porcelain) ]] || { echo "working tree is not clean" >&2; exit 1; }

for manifest in package.json apps/desktop/package.json; do
  bun -e "const f = Bun.file('$manifest'); const p = await f.json(); p.version = '$version'; await Bun.write(f, JSON.stringify(p, null, 2) + '\n');"
done

git commit -qam "chore: release v$version"
git tag -a "v$version" -m "v$version"
echo "Tagged v$version. Push with: git push --follow-tags"
