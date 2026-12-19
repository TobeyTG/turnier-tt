# Roadmap

Incremental migration towards [architecture.md](architecture.md). After every phase the app works and can be used at a tournament; no big-bang rewrite.

## Phase 0: bugs that hit a real tournament

- [ ] Sync worker starts only once; settings changes only toggle it ([ADR 0004](decisions/0004-outbox-sync.md))
- [ ] Group ranking follows the rules: direct comparison among tied players ([ADR 0005](decisions/0005-group-ranking-rules.md)). First code in the new `domain` crate, with tests for 2- and 3-way ties

## MKTT feature parity ([ADR 0006](decisions/0006-mktt-compatibility.md))

The full list with status is [mktt-features.md](mktt-features.md). Order of work, after phase 3 has moved the logic into Rust:

- [ ] click-TT participant XML import and result XML export (needs sample files)
- [ ] Draw: club separation, same-club players meet in round 1, checks before the draw
- [ ] KO: seeded draw with byes, score byes, 3rd place, all places, Trostrunde
- [ ] Walkovers, deactivating players, any number of winning sets
- [ ] MKTT Cup-System and automatic round robin for 5–8 players
- [ ] Printing: score sheets in advance, group and KO printouts, lists, certificates
- [ ] Display screens: per-class selection, interval, table occupancy
- [ ] Doubles, mixed and teams
- [ ] Registration desk with cash book
- [ ] Schedule and statistics

## Phase 1: typed boundary

- [ ] `AppError` with `thiserror`, commands return `Result<T, AppError>`
- [ ] tauri-specta generates `src/bindings.ts` (commands, types, events) ([ADR 0002](decisions/0002-typed-ipc.md))
- [ ] Named `MatchDetails` struct replaces the `(Match, Player, Player, Group, Division, Vec<Set>)` tuple
- [ ] Delete `src/types/db.ts` and the hand-written wrappers in `src/backend/`

## Phase 2: backend announces changes

- [ ] Rust emits `changed { division_id }` after every successful write ([ADR 0003](decisions/0003-change-events.md))
- [ ] `src/api/`: query options with division-scoped keys and one global listener that invalidates them
- [ ] Remove the manual `invalidateQueries` blocks from routes
- [ ] The 2nd-screen results window refreshes on its own

## Phase 3: tournament logic into Rust ([ADR 0001](decisions/0001-rust-owns-domain-logic.md))

One use case at a time, each a single transactional command with tests on in-memory SQLite:

- [ ] `enter_result`: validate score, save sets, finish match, advance KO winner
- [ ] `draw_groups`: seeding + random draw (seeded RNG passed in)
- [ ] `create_ko` / `draw_ko`: bracket with byes, qualified players from group ranking
- [ ] `assign_table` / print score sheet
- [ ] Delete `src/utils/ko.ts`, `tournament.ts`, the logic parts of `matchUtils.ts`

## Phase 4: sync

- [ ] Commands write outbox rows inside their transaction; delete `triggers.rs`
- [ ] Worker retries with backoff, reports status to the UI (online / pending events)
- [ ] Sync URLs from config instead of `env::var(...).unwrap()`

## Phase 5: frontend cleanup

- [ ] One `DivisionForm` for create and edit
- [ ] Selected division as URL search param; remove the zustand store
- [ ] Names: `Settings.tsx/` folder, `calcuate*`, `ko_troust_round`, `"woman"` vs `"men"`
- [ ] No `unwrap()`/`expect()` in Rust outside startup and tests; startup errors show an error screen

## Known bugs

| Bug                                                                           | Phase |
| ----------------------------------------------------------------------------- | ----- |
| Settings save spawns an extra sync loop each time                             | 0     |
| Ranking ignores direct comparison for tied players                            | 0     |
| Multi-step operations (draw, KO creation, result + KO advance) are not atomic | 3     |
| 2nd-screen results window never refreshes                                     | 2     |
| Matches header "Gruppe" overlaps "TYP" (9-column grid too narrow)             | 5     |
| Score sheet printing only works on Windows                                    | later |
