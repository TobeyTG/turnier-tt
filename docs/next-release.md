# Upgrade notes for the next release

What an operator must do when updating, one `- ` line each. `scripts/release.sh` moves these lines
into the release's changelog section ("Upgrade Notes") and leaves this file empty again.

- Windows: Score sheets print on the paper size set for the printer. With A6 paper loaded, set A6 in the printer's Windows settings.
- Turnier-TT Live: Players can get a push message when they are called to a table. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in `.env` to turn it on (see `deploy/README.md`); fetch the new `docker-compose.yml` first.
- Network mode: Update every computer. With an older version on the main computer, the others cannot open score sheets, the hall or the Zeitplan. An older version on another computer erases the pronunciation of every player it saves.
