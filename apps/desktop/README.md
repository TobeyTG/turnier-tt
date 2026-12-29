# Turnier-TT Desktop

The tournament software that runs on the laptop at the venue: players and classes (singles, doubles, mixed),
group draw, KO bracket with a match for 3rd place, the MKTT Cup-System, the hall with its tables, result entry
with walkovers and withdrawals, printouts (tables, brackets, score sheets, certificates), any number of displays,
and backup and restore. It works fully offline; when live sync is on, every change is queued in an outbox and
sent to [Turnier-TT Live](../web) once the network is there. What MKTT can do and where Turnier-TT stands is in
the [feature inventory](../../docs/mktt-features.md).

## Stack

| Layer    | Technology                                                                              |
| -------- | --------------------------------------------------------------------------------------- |
| Shell    | [Tauri 2](https://tauri.app)                                                            |
| Backend  | Rust, [SeaORM](https://www.sea-ql.org/SeaORM/) on SQLite, tauri-specta for typed IPC    |
| Frontend | React 19, TanStack Router + Query + Table + Hotkeys, Base UI / shadcn, Tailwind 4, Vite |
| Tests    | Rust unit tests, Vitest, WebdriverIO + tauri-driver for end-to-end                      |

How the parts fit together and the rules every change follows: [docs/architecture.md](../../docs/architecture.md).

## Development

From the repository root:

```sh
bun install
bun run desktop                              # tauri dev
bun run --cwd apps/desktop seed:players      # optional: fill the database with test players
```

`src/bindings.ts` is generated from the Rust commands on every debug start and by `cargo test`. Never edit it by
hand.

```
src/                React frontend
  routes/           screens (TanStack file routes)
  features/         players, groups, hall, matches, ko, …; each with components/, hooks/ and lib/
  components/       layout, forms, shadcn/ui
  queries.ts        query options for every command
src-tauri/
  domain/           pure tournament rules + unit tests
  entity/           SeaORM models
  migration/        schema migrations
  service/          database access
  src/commands/     Tauri commands, one transaction each
  src/sync.rs       outbox worker for live sync
e2e/                end-to-end tests
```

### Live sync

The app posts outbox events to `<Live>/api/sync`, fetches player reports from `/api/reports` and asks
`/api/delete` to remove a tournament. `<Live>` is the address in Settings → Turnier-TT Live, for clubs with their own
server; by default it is `https://live.turnier-tt.de`. `LIVE_URL` in the environment (development:
`src-tauri/.env`) replaces that default.

Every request carries a secret the app made up for its tournament (`X-Tournament-Secret`), so nobody else can change it on
Live. A server with `LIVE_SYNC_TOKEN` also wants that key, entered under Eigener Server and sent as a Bearer token.
Neither is ever part of the synced data.

### Network mode on one computer

A second copy needs its own data folder, else it ends and brings the running app to the front (also an installed one,
which then keeps `bun run desktop` from starting):

```sh
bun run desktop                                                     # first copy, the host
cd apps/desktop/src-tauri && TURNIER_TT_DATA_DIR=/tmp/turnier-tt-2 cargo run   # second copy
```

In the first, switch on **Einstellungen → Netzbetrieb**; in the second, connect to `127.0.0.1` with the code shown.

### Database migrations

```sh
cargo install sea-orm-cli
cd apps/desktop/src-tauri
sea-orm-cli migrate generate <name>
sea-orm-cli generate entity -o entity/src --lib --with-serde both --serde-skip-deserializing-primary-key
```

## Tests

```sh
bun run test --filter @turnier-tt/desktop   # Vitest
cd src-tauri && cargo test --workspace      # Rust, also regenerates bindings.ts
```

### End-to-end tests

`bun run e2e` (from the root) builds the app in an Ubuntu container (Podman, or Docker) and runs `e2e/specs`
against the real app through `tauri-driver` on a virtual display. The container is needed on distributions whose
webkit2gtk ships no `WebKitWebDriver`, such as Arch. The repo is mounted read-only, every spec file starts with an
empty database, and screenshots of failed tests land in `e2e/results/`.

```sh
bun run e2e                              # all specs
bun run e2e --spec specs/tournament.ts   # one spec
```

The first run builds the image (several minutes); the whole suite then takes about two minutes plus the
incremental build.
Specs set up data they are not about through the backend (`invoke` in `e2e/helpers.ts`) and drive the rest
through the UI.

## Installing a release

Download the installer for your OS from the [releases](https://github.com/TobeyTG/turnier-tt/releases).
Printing score sheets without a dialog needs CUPS on Linux; Windows and macOS bring what it takes.

On macOS, if Gatekeeper refuses to open the unsigned app:

```sh
xattr -rc /Applications/TurnierTT.app && codesign --force --deep --sign - /Applications/TurnierTT.app
```
