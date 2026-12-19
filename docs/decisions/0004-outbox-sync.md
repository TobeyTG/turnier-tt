# 0004: Outbox sync written by commands, one worker

Status: accepted, 2026-12-20

## Context

Live sync already uses an outbox: SQL triggers (`triggers.rs`, 526 lines) copy every insert/update into the `event` table, and a loop sends them to Turnier-TT Live. The pattern is right for an offline-first app. The implementation has problems:

- `start_sync_thread` runs on every tournament settings save while sync is on, so several loops send the same events.
- Triggers repeat every column by hand and silently miss new columns.
- Sync URLs are read with `env::var(..).unwrap()`, which panics when unset.

## Decision

- Keep the outbox and the event format the Live server expects.
- Commands write outbox rows themselves, inside their transaction, from the serialized model. `triggers.rs` is deleted.
- One sync worker, started at app start, controlled through a `tokio::sync::watch` flag. Enabling/disabling sync only flips the flag.
- The worker retries failed sends with backoff and exposes its status (online, pending count) to the UI.
- Sync URLs come from config with a clear error when missing.

## Consequences

- Exactly one sender; no duplicate events.
- New columns sync automatically.
- Phase 0 fixes only the duplicate loops; the rest follows in phase 4.
