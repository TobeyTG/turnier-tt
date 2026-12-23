# Upgrade notes for the next release

What an operator must do when updating, one `- ` line each. `scripts/release.sh` moves these lines
into the release's changelog section ("Upgrade Notes") and leaves this file empty again.

- Turnier-TT Live: update the server before the desktop apps. The sync now sends changes in batches, which a v0.1.0 server refuses; the changes wait in the app until the server is updated. Apps up to v0.1.0 only work with a server that has a `LIVE_SYNC_TOKEN`. The schema gains indexes; the `migrate` service adds them.
- Turnier-TT Live: `LIVE_SYNC_TOKEN` is optional now. Without it every app may sync, up to five tournaments per IP address. Tournaments already on the server belong to nobody yet: keep the token until each running one has synced once with the new app, then remove it. The others stay readable but can no longer be changed.
- Desktop app: make a new backup after updating. Older backups lack the tournament's secret, so on another computer, or after deleting everything, Turnier-TT Live refuses a restored tournament it already knows from the new version (an operator can delete its row in `tournament_owner`).
- Turnier-TT Live behind Cloudflare: before removing `LIVE_SYNC_TOKEN`, pass on the visitor's address as described in `deploy/README.md`, or all clubs share one limit.
