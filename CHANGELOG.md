# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries are generated from [Conventional Commits](https://www.conventionalcommits.org/) by
`scripts/release.sh` before tagging, so every release carries its own entry (also shown in the app
and on the website). "Upgrade Notes" come from `docs/next-release.md`. Each GitHub release adds
SHA-256 checksums and build provenance for every download.

Versions up to v0.0.6 were released as `app-v*` tags of the desktop app alone, before the live
site ([turnier-tt-live](https://github.com/TobeyTG/turnier-tt-live)) moved into this repository.

## [v0.0.6] - 2024-12-23

### :sparkles: New Features

- [`5e3f5c1`](https://github.com/TobeyTG/turnier-tt/commit/5e3f5c19dbedfa1f03e71591f4ca94e8f460e9fd) - **desktop**: adjustable number of tables

### :bug: Bug Fixes

- [`17f99ca`](https://github.com/TobeyTG/turnier-tt/commit/17f99ca3b3d2a9fe6cae09ac2b710e8f34ccf4e1) - **desktop**: fix an overflow in the layout

## [v0.0.5] - 2024-12-05

### :sparkles: New Features

- [`9236756`](https://github.com/TobeyTG/turnier-tt/commit/9236756dcca705af8e5c52c3cdd849c9ff0cc515) - **desktop**: set a player's position for the group draw
- [`b431eeb`](https://github.com/TobeyTG/turnier-tt/commit/b431eeb03538e4a8c29488c778484263534aa0c7) - **desktop**: edit and delete divisions

### :bug: Bug Fixes

- [`f182cd2`](https://github.com/TobeyTG/turnier-tt/commit/f182cd2e15f7cbc324363b8829d2c1b3b1e7a9b8) - **desktop**: correct live sync URL
- [`afff118`](https://github.com/TobeyTG/turnier-tt/commit/afff118ac17cbd76fa15b5d9e5bd46c2b5992a04) - **desktop**: set the Tauri app version

### :recycle: Refactors

- [`a4099cd`](https://github.com/TobeyTG/turnier-tt/commit/a4099cd9a83423a1dfedb36ad8569d12356b925e) - **desktop**: validate the score input
- [`b5e4fa8`](https://github.com/TobeyTG/turnier-tt/commit/b5e4fa834c40d13cf6bd13c5feb1ddb642c6ce03) - **desktop**: rework the KO tab
- [`2bafa1d`](https://github.com/TobeyTG/turnier-tt/commit/2bafa1d4edee8da8970b981d02065ab3aa3a1198) - **desktop**: new splash screen design

## [v0.0.4] - 2024-11-05

### :sparkles: New Features

- [`eb2b49e`](https://github.com/TobeyTG/turnier-tt/commit/eb2b49ea00bec4833c1d76bef688f270122aad70) - **desktop**: live sync of the tournament to Turnier-TT Live

### :bug: Bug Fixes

- [`c845a21`](https://github.com/TobeyTG/turnier-tt/commit/c845a21da63cd1d56fe7b922cae2322015498f68) - **ci**: write the right .env in the release build

## [v0.0.3] - 2024-10-25

### :sparkles: New Features

- [`707ef54`](https://github.com/TobeyTG/turnier-tt/commit/707ef541cbaaf5a368aedfc88f28c61f8a85843d) - **desktop**: print score sheets (Windows)
- [`e17f51c`](https://github.com/TobeyTG/turnier-tt/commit/e17f51cb204871dbaba89ef62ea32f1fa55c5ee2) - **desktop**: separate results window
- [`03e113c`](https://github.com/TobeyTG/turnier-tt/commit/03e113c479d70ef3bbb2664311b8ff9a3586a0a2) - **desktop**: KO stage
- [`f26290b`](https://github.com/TobeyTG/turnier-tt/commit/f26290b6a6e6a92e9824fc9e6b24a5b8ad20216a) - **desktop**: submit the match dialog with Enter

### :bug: Bug Fixes

- [`3fc9a85`](https://github.com/TobeyTG/turnier-tt/commit/3fc9a8596521e460359804875252b237373f9818) - **desktop**: results window in production builds
- [`55a909b`](https://github.com/TobeyTG/turnier-tt/commit/55a909bdcd6201d2ec8f0610f84afe851528e2ed) - **desktop**: score input is no longer saved on close

## [v0.0.2] - 2024-10-18

### :sparkles: New Features

- [`75532b2`](https://github.com/TobeyTG/turnier-tt/commit/75532b22c71a39194603510ab054c57d48dd4978) - **desktop**: sets table and match dialog
- [`9458667`](https://github.com/TobeyTG/turnier-tt/commit/9458667f8b21d169f8904c7ef1345706ea1c0dd1) - **desktop**: results page
- [`e4ddaa7`](https://github.com/TobeyTG/turnier-tt/commit/e4ddaa7d5c681357ba4119db9c672ae5b82a5972) - **desktop**: settings tab
- [`766ecd7`](https://github.com/TobeyTG/turnier-tt/commit/766ecd74092ad4717c289b78eb1f8fc1cd472afa) - **desktop**: match data in groups
- [`e3f9333`](https://github.com/TobeyTG/turnier-tt/commit/e3f93339400e069732d88997494318b2de5316d0) - **desktop**: assign matches to tables

### :bug: Bug Fixes

- [`73dae74`](https://github.com/TobeyTG/turnier-tt/commit/73dae742724c7bd2f8e028cadce411d8bb34094f) - **desktop**: no two matches on one table
- [`858f993`](https://github.com/TobeyTG/turnier-tt/commit/858f9938440de891c526247ba46dfefca0ede60c) - **desktop**: double click no longer saves a match twice
- [`5d4a0de`](https://github.com/TobeyTG/turnier-tt/commit/5d4a0de97d93cd29ab24ae491282c1e0cc3d0b22) - **desktop**: tournament missing after a database reset
- [`e1a4056`](https://github.com/TobeyTG/turnier-tt/commit/e1a405673546f9cabcceccaa7ef58143df07af4d) - **desktop**: score parsing edge case

## [v0.0.1-alpha] - 2024-10-10

- [`b65b536`](https://github.com/TobeyTG/turnier-tt/commit/b65b5364917dc5398cf8f8ddc2131f3e9c516b58) - first public version of the desktop app

[v0.0.6]: https://github.com/TobeyTG/turnier-tt/compare/app-v0.0.5...app-v0.0.6
[v0.0.5]: https://github.com/TobeyTG/turnier-tt/compare/app-v0.0.4...app-v0.0.5
[v0.0.4]: https://github.com/TobeyTG/turnier-tt/compare/app-v0.0.3...app-v0.0.4
[v0.0.3]: https://github.com/TobeyTG/turnier-tt/compare/app-v0.0.2...app-v0.0.3
[v0.0.2]: https://github.com/TobeyTG/turnier-tt/compare/v0.0.1-alpha...app-v0.0.2
[v0.0.1-alpha]: https://github.com/TobeyTG/turnier-tt/releases/tag/v0.0.1-alpha
