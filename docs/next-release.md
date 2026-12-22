# Upgrade notes for the next release

What an operator must do when updating, one `- ` line each. `scripts/release.sh` moves these lines
into the release's changelog section ("Upgrade Notes") and leaves this file empty again.

- Turnier-TT Live: the database schema changed (registrations and group places are unique now, new tables for team games, PINs and reports). Deploy with `deploy/docker-compose.yml`: its `migrate` service removes duplicate registrations and applies the schema before the site starts. Without it run `bun run db:migrate` in `apps/web`, not `db:push` (that exits successfully even when a statement fails).
- Turnier-TT Live: the sync needs `LIVE_SYNC_TOKEN` on the server and the same key in every desktop's settings, otherwise the server refuses the transfer.
- Desktop: update the Live site first, then the desktops. An older site skips the new team-game rows and does not offer "Meine Spiele".
- Building the desktop app: one variable `LIVE_URL` (`https://turnier-tt-live.tobeytg.de` for the official builds) replaces `LIVE_SYNC_URL` and `LIVE_DELETE_URL`, in the GitHub variables and in `src-tauri/.env`. Clubs with their own server enter its address under Einstellungen → Turnier-TT Live.
- Turnier-TT Live moved to `https://turnier-tt-live.tobeytg.de`. Desktops before 0.1.0 cannot reach it (no address setting, no access key): install 0.1.0.
