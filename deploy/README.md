# Deploying Turnier-TT

## Turnier-TT Live (website)

Needs Docker with Compose and a reverse proxy for HTTPS (Caddy, nginx, Traefik) that forwards to
`127.0.0.1:3005` and appends `X-Forwarded-For` (the PIN guessing limit counts per address).
Only offer the site over HTTPS: the desktop app sends the tournament's secret (and the access key, if
you set one) with every request, and over plain HTTP anyone on the way could read it.
With Caddy (it sets `X-Forwarded-For` and fetches the certificate by itself):

```
live.turnier-tt.de {
	reverse_proxy 127.0.0.1:3005
}

turnier-tt.de {
	reverse_proxy 127.0.0.1:3006
}

www.turnier-tt.de, turnier-tt.tobeytg.de {
	redir https://turnier-tt.de{uri} permanent
}
```

The last two are only for turnier-tt.de itself. The product website and handbook are an image of their own,
`turnier-tt-site`. It starts with `COMPOSE_PROFILES=site` in `.env`, and every update of Live brings its latest
version. To publish changes to it between releases: Actions → Site → Run workflow, then
`docker compose pull && docker compose up -d`. To stop it: `docker compose rm -sf site`, then empty `COMPOSE_PROFILES`.

Behind Cloudflare, every visitor would arrive with one of Cloudflare's addresses, and strangers would
share the limits per address (five tournaments, PIN guesses). Pass on the real one, and let only
Cloudflare reach the server, or the header can be faked:

```
	reverse_proxy 127.0.0.1:3005 {
		header_up X-Forwarded-For {http.request.header.CF-Connecting-IP}
	}
```

**First install**

```sh
V=0.1.0   # the release to install
mkdir turnier-tt && cd turnier-tt
curl -fsSLO https://raw.githubusercontent.com/TobeyTG/turnier-tt/v$V/deploy/docker-compose.yml
curl -fsSL https://raw.githubusercontent.com/TobeyTG/turnier-tt/v$V/deploy/.env.example -o .env
$EDITOR .env
docker compose up -d
```

**Push messages (optional)**

With a key pair (VAPID) on the server, players can have their phone tell them when they are called to a
table, even when it is locked. Without one, the site works as before. Generate the pair once:

```sh
docker run --rm docker.io/oven/bun:1.5 bunx web-push@4.0.0 generate-vapid-keys
```

Put both keys into `.env` as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, and your address as
`VAPID_SUBJECT` (`mailto:…` or `https://…`; the push services use it to reach you), then
`docker compose up -d`. Keep the pair: with a new one, every player has to sign up again. Push needs HTTPS,
and the server must be able to reach the push services of Google, Apple, Mozilla and Microsoft on port 443.

Messages are encrypted for the player's browser. A sign-up is used for the calls only. It is deleted with the
tournament, two days after the last sync of a tournament that was played and has no class still to come, and
after 30 days in any case. Database backups still contain it, so delete those
after a while too.

To check it, sign up under "Meine Spiele" of any player: a first message arrives at once. If none
arrives and the page asks to be kept open, push is off; `docker compose logs web` says so when the keys are wrong.

**Update**

1. Read the release's **Upgrade Notes** on GitHub (or in `CHANGELOG.md`).
2. Back up the database: `docker compose exec postgres pg_dump -U turnier turnier_live > backup-$(date +%F).sql`
3. Fetch that release's `docker-compose.yml` (it may have changed), set `TURNIER_TT_VERSION` in
   `.env` to the new version, then `docker compose pull && docker compose up -d`.

The `migrate` service updates the schema before the site starts. If it fails, the old site keeps
running: see `docker compose logs migrate`.

**Roll back:** set the previous version and `docker compose up -d`. If the schema changed in
between, restore the backup first:
`docker compose exec -T postgres psql -U turnier turnier_live < backup-….sql` (into an emptied database).

Update the site before the desktops: an older site skips data it does not know yet.

## Desktop app

Installers for Windows, macOS and Linux are attached to every
[GitHub release](https://github.com/TobeyTG/turnier-tt/releases). The app finds new
versions itself, makes a backup and installs them on a click. Without internet on that computer, install over the
old version: the tournament data stays and is migrated on first start. Make a backup in the app first
(Einstellungen → Sicherung).

## Verifying downloads

Every release lists the SHA-256 of each file and attaches `SHA256SUMS.txt`:

```sh
sha256sum --check --ignore-missing SHA256SUMS.txt     # macOS: shasum -a 256 -c …
```

Every installer, `SHA256SUMS.txt` and all container images carry a signed build provenance
(where, from which commit and by which workflow they were built). Check it with the GitHub CLI:

```sh
gh attestation verify TurnierTT_<version>_x64-setup.exe --repo TobeyTG/turnier-tt
gh attestation verify oci://ghcr.io/tobeytg/turnier-tt-web:<version> --repo TobeyTG/turnier-tt
```

Pin an image by its digest (listed in the release notes) for byte-identical deploys:
`image: ghcr.io/tobeytg/turnier-tt-web@sha256:…`.
