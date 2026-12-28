# 0013: The app updates itself from the GitHub releases

Status: accepted, 2026-12-27.

## Context

Clubs had to find, download and install every new version themselves, so many would stay on an old one, and the
computers of one hall would run different ones, which the network mode does not support. There is no money for a
server or for certificates.

## Decision

[Tauri's updater](https://v2.tauri.app/plugin/updater/) reads `latest.json` from the newest GitHub release and
downloads the installer from there.

- **It never installs unasked.** On Windows installing ends the app, which must not happen during a tournament. The
  app only says in the sidebar that there is a version. Downloading and installing are two steps, because a slow
  download that then restarts the app would do so in the middle of a match. Before it installs, it asks, says how many
  matches are running, and makes a backup.
- **It looks once, when it starts,** and says nothing if it cannot: the hall has no reliable internet. This can be
  switched off for each computer.
- **Each installation gets its own kind of package back** (`.exe`, `.msi`, `.deb`, `.rpm`, AppImage or macOS app).
- **`scripts/update-manifest.ts` writes `latest.json`,** in the last job of `release.yml`, not `tauri-action`. Its four
  jobs would change the file at the same time, and its addresses lead to GitHub's API, which allows 60 requests an hour
  for a whole network. The script also stops the release if a system is missing, or signed for another version or with a key that
  the version before does not know.
- **Every package is signed for its version** (`requireSignedVersion`), so that nobody can pass off an old one as new.
- `latest.json` carries the version's part of `NEUIGKEITEN.md`, because the installed app does not know it yet.

## The key

The key pair was made with `tauri signer generate`. The public key is in `tauri.conf.json`. The private key and its
password are the repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, which nobody
can read back, so the maintainer keeps a copy elsewhere.

- **If it is lost,** installed apps cannot update any more. Everybody has to install a version with a new key by hand.
- **To change it,** make a new pair and release one version with the new public key, still signed with the old private
  key. Then replace the secrets; every later version is signed with the new one. An app knows only the key of its own
  version, so whoever skips that one release has to install the next version by hand.
- **If it is stolen,** the thief still needs write access to the releases. Change it at once and tell the clubs.

## Consequences

- The first version with the updater has to be installed by hand.
- This signature is not the one Windows and macOS ask for. Their warnings at the first installation stay.
- Only `release.yml` switches `createUpdaterArtifacts` on, so building the app needs no key.
- Files of a release must keep their names; the script knows them by their endings.
