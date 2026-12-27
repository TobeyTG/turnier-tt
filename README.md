<p align="center">
  <img src=".github/banner.png" alt="Turnier-TT: free, open-source tournament software for table tennis" />
</p>

<p align="center">
  <a href="https://github.com/TobeyTG/turnier-tt/actions/workflows/ci.yml"><img src="https://github.com/TobeyTG/turnier-tt/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/TobeyTG/turnier-tt/releases"><img src="https://img.shields.io/github/v/release/TobeyTG/turnier-tt?include_prereleases" alt="Release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://turnier-tt.tobeytg.de">Website</a> ·
  <a href="https://github.com/TobeyTG/turnier-tt/releases/latest">Download</a> ·
  <a href="https://turnier-tt.tobeytg.de/handbuch/">Handbook (German)</a>
</p>

Turnier-TT runs a whole tournament on one laptop at the venue, on Windows, macOS and Linux. It works without
internet. The app is in German and made for clubs that use MKTT today.

## What it does

- **Before:** import players from click-TT or CSV, collect entry fees, seed by TTR
- **Play:** groups, KO, double KO, Cup-System, consolation rounds; singles, doubles, mixed and teams
- **In the hall:** call matches to tables, plan the day, announce matches, show everything on big screens
- **On paper:** score sheets, brackets, certificates
- **Online, if you like:** live results on players' phones, and players can report their own results
- **Afterwards:** export the results to click-TT

## Development

You need [Bun](https://bun.sh), Node.js, [Rust](https://rustup.rs) and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
git clone https://github.com/TobeyTG/turnier-tt
cd turnier-tt
bun install
bun run desktop
```

- [`apps/desktop`](apps/desktop/README.md): the tournament software (Tauri, Rust, React)
- [`apps/web`](apps/web/README.md): Turnier-TT Live, the results site (Next.js, PostgreSQL)
- [`apps/site`](apps/site): the website and the handbook (Astro)

More: [contributing](CONTRIBUTING.md), [architecture and decisions](docs/README.md),
[hosting Turnier-TT Live](deploy/README.md), [changelog](CHANGELOG.md), [security](SECURITY.md).

## License

[MIT](LICENSE)

Clubs and federations can use, change and share it for free.

The optional voice for announcements is not part of Turnier-TT: the app downloads
[Supertonic 3](https://huggingface.co/supertone-oss-archive/supertonic-3) only when asked to. It has a license of its own,
OpenRAIL-M, which is free but sets rules for its use ([ADR 0011](docs/decisions/0011-optional-voice.md)).
