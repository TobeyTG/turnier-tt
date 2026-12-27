#!/usr/bin/env bash
# Usage: scripts/release.sh 0.1.0
# Bumps the version of the monorepo and the desktop app, dates the German text in NEUIGKEITEN.md (and
# stops if there is none), writes the changelog section (with the upgrade notes from
# docs/next-release.md), commits and tags. Review with `git show`; to fix the
# notes, edit CHANGELOG.md and `git commit --amend -a && git tag -fa v<version>`.
# Pushing the tag (git push --follow-tags) runs .github/workflows/release.yml.
set -euo pipefail
cd "$(dirname "$0")/.."

version=${1:?usage: scripts/release.sh <version>}
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a semver version: $version" >&2; exit 1; }
[[ -z $(git status --porcelain) ]] || { echo "working tree is not clean" >&2; exit 1; }
bun scripts/news.ts "$version"

for manifest in package.json apps/desktop/package.json; do
  bun -e "const f = Bun.file('$manifest'); const p = await f.json(); p.version = '$version'; await Bun.write(f, JSON.stringify(p, null, 2) + '\n');"
done

sed -i.bak "s/^TURNIER_TT_VERSION=.*/TURNIER_TT_VERSION=$version/" deploy/.env.example && rm deploy/.env.example.bak
bun scripts/changelog.ts "$version"

git commit -qam "chore: release v$version"
git tag -a "v$version" -m "v$version"
echo "Tagged v$version. Push with: git push --follow-tags"
