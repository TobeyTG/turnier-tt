# Upgrade notes for the next release

What an operator must do when updating, one `- ` line each. `scripts/release.sh` moves these lines
into the release's changelog section ("Upgrade Notes") and leaves this file empty again.

- Only for turnier-tt.de: the website is now an image too. Set `COMPOSE_PROFILES=site` in `.env`, update, then let the reverse proxy forward turnier-tt.de to `127.0.0.1:3006`.
