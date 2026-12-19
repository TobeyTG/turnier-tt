# 0002: Generated, typed IPC with tauri-specta

Status: accepted, 2026-12-20

## Context

Every command exists three times: the Rust command, a hand-written TS wrapper in `src/backend/`, and hand-written TS types in `src/types/db.ts`. Nothing checks that they agree. Every command also repeats the same `match result { Ok(..) => .., Err(e) => Err(format!(..)) }` block, and errors reach the frontend as plain strings.

## Decision

- Use `tauri-specta` (with `specta`) to generate `src/bindings.ts` from the Rust commands: typed functions, all argument/return types and events.
- Commands return `Result<T, AppError>`. `AppError` is a `thiserror` enum serialized as `{ kind, message }`, so the UI can react to the kind (not found, validation, database) and show the message.
- Return named structs instead of tuples (`MatchDetails { match, player1, player2, group, division, sets }`).

## Consequences

- Renaming a Rust field breaks the TS build instead of a screen at runtime.
- `src/backend/` and `src/types/db.ts` are deleted; `bindings.ts` is regenerated on `tauri dev` and never edited by hand.
- tauri-specta 2 is still a release candidate. It is widely used with Tauri 2; if it becomes a problem, `ts-rs` for types alone is the fallback.
