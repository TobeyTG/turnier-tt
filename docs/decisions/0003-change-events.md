# 0003: The backend announces changes; screens don't invalidate by hand

Status: accepted, 2026-12-20

## Context

After every write, the calling screen invalidates a hand-picked list of TanStack Query keys. The lists are copied between handlers and easy to get wrong. The 2nd-screen results window has its own query cache and is never told about changes at all, so the projector shows stale results.

## Decision

- After a successful command, Rust emits a Tauri event `changed { division_id: Option<i32> }` to all windows.
- One listener per window (in `src/api/`) invalidates `["division", division_id]`, or everything when `division_id` is empty.
- Query keys are scoped by division: `["division", id, "groups"]`, `["division", id, "matches"]`, and so on.

## Consequences

- Every window, including the 2nd screen, refreshes after any change from any source.
- Screens call commands and forget about caching.
- Slight over-fetching inside one division is accepted; the data is small and local.
