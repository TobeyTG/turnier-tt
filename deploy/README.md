# Deploying Turnier-TT

## Turnier-TT Live (website)

Needs Docker with Compose and a reverse proxy for HTTPS (Caddy, nginx, Traefik) that forwards to
`127.0.0.1:3005` and appends `X-Forwarded-For` (the PIN guessing limit counts per address).
Only offer the site over HTTPS: the desktop app sends the tournament's secret (and the access key, if
you set one) with every request, and over plain HTTP anyone on the way could read it.
With Caddy (it sets `X-Forwarded-For` and fetches the certificate by itself):

```
turnier-tt-live.tobeytg.de {
	reverse_proxy 127.0.0.1:3005
}

# Live ran here until 0.1.0: links and QR codes from earlier tournaments keep working.
turnier-tt.tobeytg.de {
	redir /tournament/* https://turnier-tt-live.tobeytg.de{uri} permanent
	# … the product website (apps/site/dist)
}
```

Behind Cloudflare, every visitor would arrive with one of Cloudflare's addresses, and strangers would
share the limits per address (one syncing computer, PIN guesses). Pass on the real one, and let only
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
[GitHub release](https://github.com/TobeyTG/turnier-tt/releases). Install over the old version;
the tournament data stays and is migrated on first start. Make a backup in the app first
(Einstellungen → Sicherung).

## Verifying downloads

Every release lists the SHA-256 of each file and attaches `SHA256SUMS.txt`:

```sh
sha256sum --check --ignore-missing SHA256SUMS.txt     # macOS: shasum -a 256 -c …
```

Every installer, `SHA256SUMS.txt` and both container images carry a signed build provenance
(where, from which commit and by which workflow they were built). Check it with the GitHub CLI:

```sh
gh attestation verify Turnier-TT_<version>_x64-setup.exe --repo TobeyTG/turnier-tt
gh attestation verify oci://ghcr.io/tobeytg/turnier-tt-web:<version> --repo TobeyTG/turnier-tt
```

Pin an image by its digest (listed in the release notes) for byte-identical deploys:
`image: ghcr.io/tobeytg/turnier-tt-web@sha256:…`.
