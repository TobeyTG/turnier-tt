# 0001: Rust owns the tournament logic

Status: accepted, 2026-12-20

## Context

Group draw, KO tree creation, qualification and moving winners up in the KO all run in the frontend (`src/utils/`). Each operation writes through many separate `invoke` calls, several in parallel with `Promise.all`. If one fails, or the app crashes midway, the database keeps whatever was written so far: a KO tree with half its matches, a draw with some players placed.

At a tournament this is the worst kind of bug: it happens under time pressure and needs manual database repair.

## Decision

- A new `domain` crate holds every rule that decides tournament outcomes, as pure functions without IO.
- Each user action is one Tauri command that runs in one database transaction: load, call `domain`, write, commit.
- The frontend only displays state and calls commands. It never computes a result and writes it back.

## Consequences

- Failures roll back completely; a retry starts from a clean state.
- Rules are tested once, in Rust, without a database or UI.
- The existing TS tests for score parsing and group sizes move with the code.
- Migration happens one use case at a time (see roadmap phase 3); old and new paths coexist meanwhile.
