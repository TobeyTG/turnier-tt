# Contributing

## Setup

Requirements: [Bun](https://bun.sh) ≥ 1.5, Node.js ≥ 24, and for the desktop app [Rust](https://rustup.rs) plus the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS. Docker or Podman for the live site's
database and the E2E tests.

```sh
git clone https://github.com/TobeyTG/turnier-tt
cd turnier-tt
bun install
```

**Desktop app**

```sh
bun run desktop          # tauri dev: Vite on :3003 and the native window
```

**Live site**

```sh
docker compose up -d                 # PostgreSQL on :5432
cp apps/web/.env.example apps/web/.env
bun run --cwd apps/web db:push       # create the tables
bun run dev                          # web on :3001
```

To sync from a local desktop app, start it with `LIVE_URL=http://localhost:3001` (or enter that address in its
settings) and switch on live sync.

Use the editor integrations for oxlint and oxfmt; the repo's `.editorconfig` covers the rest.

All scripts run from the repository root; `package.json` lists them. Filter to one app with turbo's `--filter`, for
example `bun run build --filter @turnier-tt/web`. How the E2E tests run is in the
[desktop README](apps/desktop/README.md#end-to-end-tests).

## Repository layout

```
apps/
  desktop/          Tauri app: React frontend in src/, Rust backend in src-tauri/, E2E tests in e2e/
  site/             Astro website and handbook
  web/              Next.js live site
docs/               architecture, roadmap, ADRs, MKTT feature inventory, UI concept
deploy/             hosting Turnier-TT Live
scripts/release.sh  version bump + tag
.github/workflows/  CI and releases
```

## Workflow

1. Branch off `main`: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `chore/…`.
2. Commit in small, logical steps with [Conventional Commits](https://www.conventionalcommits.org/). Commit
   subjects become the changelog, so write them for users of the app.
3. Open a pull request; CI must be green before merging.

### Commit messages

```
<type>(<scope>): <what changed, in the imperative>
```

| Type                         | Changelog section | Use for                                   |
| ---------------------------- | ----------------- | ----------------------------------------- |
| `feat`                       | New Features      | Something users can do that they couldn't |
| `fix`                        | Bug Fixes         | Something that was broken works           |
| `perf`                       | Performance       | Faster, same behaviour                    |
| `refactor`                   | Refactors         | Code structure, same behaviour            |
| `docs`                       | Documentation     | README, docs/, ADRs                       |
| `test`                       | Tests             | Tests only                                |
| `build` `ci` `chore` `style` | not listed        | Dependencies, tooling, CI, formatting     |

Scopes: `desktop`, `web`, or none for changes across the repo. Breaking changes get a `!` after the type
and a `BREAKING CHANGE:` footer.

## Checks

CI runs these; run them before pushing:

```sh
bun run lint && bun run fmt:check
bun run typecheck && bun run test
(cd apps/desktop/src-tauri && cargo clippy --workspace && cargo test --workspace)
bun run e2e        # when the desktop app changed
```

## Architecture decisions

Changes to how code is structured need an Architecture Decision Record in [docs/decisions](docs/decisions)
(next free number). Never rewrite an accepted ADR; supersede it with a new one. The rules every change follows are
in [docs/architecture.md](docs/architecture.md).

## Releasing

One version for the whole repository. Before releasing, write

- what changed for clubs, in German, under "Nächste Version" in [`NEUIGKEITEN.md`](NEUIGKEITEN.md), which the
  website and the app show ([ADR 0012](docs/decisions/0012-german-news.md)),
- what operators must do in [`docs/next-release.md`](docs/next-release.md).

`scripts/release.sh 0.1.0` then bumps the version, writes the changelog section (with those upgrade notes), commits and tags `v0.1.0`; check it with
`git show`. `git push --follow-tags` runs [`release.yml`](.github/workflows/release.yml), which keeps
the release a draft until everything worked:

- desktop installers for macOS (Apple Silicon and Intel), Windows and Linux,
- `ghcr.io/tobeytg/turnier-tt-web` and `ghcr.io/tobeytg/turnier-tt-web-migrate`, with SBOM and provenance,
- `ghcr.io/tobeytg/turnier-tt-site`, the website and handbook, built once the release is published,
- `latest.json`, where installed apps find the update ([ADR 0013](docs/decisions/0013-updates.md)),
- `SHA256SUMS.txt`, signed build provenance for every installer, and checksums and image digests in the notes.

Deploying and updating Turnier-TT Live, and verifying downloads: [deploy/README.md](deploy/README.md).
