<p align="center">
  <img src="apps/desktop/public/logo.svg" alt="Turnier-TT" width="320" />
</p>

<p align="center">
  Table tennis tournament software: a desktop app for the venue and a live results site for everyone else.
</p>

<p align="center">
  <a href="https://github.com/TobeyTG/turnier-tt/actions/workflows/ci.yml"><img src="https://github.com/TobeyTG/turnier-tt/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/TobeyTG/turnier-tt/releases"><img src="https://img.shields.io/github/v/release/TobeyTG/turnier-tt?include_prereleases" alt="Release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
</p>

---

Turnier-TT runs a tournament on one laptop at the venue, works without internet and never loses a result.
When the venue is online, it mirrors the tournament to **Turnier-TT Live**, where players and spectators follow
groups, matches and the KO bracket as they happen. The goal is feature parity with MKTT, the software clubs use
today ([inventory](docs/mktt-features.md)).

Started as a Bachelor's thesis in Media Informatics at the Berliner Hochschule für Technik.

## Apps

| App                            | What it is                                             | Stack                                                         |
| ------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------- |
| [`apps/desktop`](apps/desktop) | The tournament software, installed on the venue laptop | Tauri 2, Rust, SeaORM + SQLite, React 19, TanStack, shadcn/ui |
| [`apps/web`](apps/web)         | Turnier-TT Live, the public results site               | Next.js 16, React 19, Drizzle + PostgreSQL, Tailwind 4        |

```mermaid
flowchart LR
  subgraph Venue
    Desktop["apps/desktop<br/>Tauri + SQLite"]
  end
  subgraph Server
    Web["apps/web<br/>Next.js"]
    DB[("PostgreSQL")]
  end
  Browser["Browsers"]

  Desktop -- "POST /api/sync<br/>(outbox, offline-safe)" --> Web
  Web --> DB
  Browser -- "pages + data" --> Web
  Web -- "refetch (server-sent events)" --> Browser
```

## Getting started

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

## Scripts

All scripts run from the repository root. Turbo runs the per-app tasks and caches them.

| Script                      | What it does                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `bun run desktop`           | Start the desktop app in development                                                         |
| `bun run dev`               | Start the live site                                                                          |
| `bun run build`             | Build every app                                                                              |
| `bun run typecheck`         | Type-check every app                                                                         |
| `bun run test`              | Unit tests (desktop frontend; Rust: `cargo test` in `src-tauri`)                             |
| `bun run e2e`               | Desktop end-to-end tests in a container ([details](apps/desktop/README.md#end-to-end-tests)) |
| `bun run lint` / `lint:fix` | oxlint over the whole repo                                                                   |
| `bun run fmt` / `fmt:check` | oxfmt over the whole repo                                                                    |

Filter to one app with turbo's `--filter`, for example `bun run build --filter @turnier-tt/web`.

## Repository layout

```
apps/
  desktop/          Tauri app: React frontend in src/, Rust backend in src-tauri/, E2E tests in e2e/
  web/              Next.js live site
docs/               architecture, roadmap, ADRs, MKTT feature inventory, UI concept
scripts/release.sh  version bump + tag
.github/workflows/  CI and releases
```

## Releases

One version for the whole repository. Before releasing, write what operators must do in
[`docs/next-release.md`](docs/next-release.md). `scripts/release.sh 0.1.0` then bumps the version,
writes the changelog section (with those upgrade notes), commits and tags `v0.1.0`; check it with
`git show`. `git push --follow-tags` runs [`release.yml`](.github/workflows/release.yml), which keeps
the release a draft until everything worked:

- desktop installers for macOS (Apple Silicon and Intel), Windows and Linux,
- `ghcr.io/tobeytg/turnier-tt-web` and `ghcr.io/tobeytg/turnier-tt-web-migrate`, with SBOM and provenance,
- `SHA256SUMS.txt`, signed build provenance for every file, and checksums and image digests in the notes.

Deploying and updating Turnier-TT Live, and verifying downloads: [deploy/README.md](deploy/README.md).

What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Documentation

- [docs/](docs/README.md): architecture, roadmap, architecture decision records, MKTT feature inventory, UI concept
- [CONTRIBUTING.md](CONTRIBUTING.md): workflow, commit conventions, checks
- [SECURITY.md](SECURITY.md): reporting vulnerabilities privately · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- App READMEs: [desktop](apps/desktop/README.md), [web](apps/web/README.md)

## License

[MIT](LICENSE). Free to use, change and pass on, also for clubs and federations.

The optional voice for announcements is not part of Turnier-TT: the app downloads
[Piper](https://github.com/OHF-Voice/piper1-gpl) (GPL-3.0) only when asked to and starts it as a separate program
([ADR 0011](docs/decisions/0011-optional-piper-voice.md)).
