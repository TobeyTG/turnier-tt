# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries are generated from [Conventional Commits](https://www.conventionalcommits.org/) by
`scripts/release.sh` before tagging, so every release carries its own entry. The website and the
app show a short German text instead, from [NEUIGKEITEN.md](NEUIGKEITEN.md). "Upgrade Notes" come from `docs/next-release.md`. Each GitHub release adds
SHA-256 checksums and build provenance for every download.

Versions up to v0.0.6 were released as `app-v*` tags of the desktop app alone, before the live
site ([turnier-tt-live](https://github.com/TobeyTG/turnier-tt-live)) moved into this repository.

## [v0.2.1] - 2027-01-01

### :sparkles: New Features

- [`5bcfc4c`](https://github.com/TobeyTG/turnier-tt/commit/5bcfc4cc231856e03b5d846e18c394913fcc336d) - **web**: the live results look like the app, rank ties like it and recover from a lost connection
- [`61873e2`](https://github.com/TobeyTG/turnier-tt/commit/61873e2f6ffe8d911429c862818eb543390fda2b) - **desktop**: the app opens at once with its logo and fades in, without a splash screen before it
- [`aa67b59`](https://github.com/TobeyTG/turnier-tt/commit/aa67b59d21f7819f03899f76ab2ba40c0fa1f15d) - the website moves to turnier-tt.de and live results to live.turnier-tt.de

### :bug: Bug Fixes

- [`4498922`](https://github.com/TobeyTG/turnier-tt/commit/4498922651489629870a68340a7d898f86672c28) - **web**: doubles show both names everywhere, and pages load with far fewer database queries
- [`607348e`](https://github.com/TobeyTG/turnier-tt/commit/607348e9af6dbeb53ebec68109276bbea3d86296) - **desktop**: the average TTR of a doubles group counts both partners
- [`9a060bd`](https://github.com/TobeyTG/turnier-tt/commit/9a060bd9abe564e5d0f64b55f804de53685de6b0) - **desktop**: a confirmed result never looks turned down on the players' phones
- [`7c26185`](https://github.com/TobeyTG/turnier-tt/commit/7c26185c984fcb13c068c770ea7d6f13413a6230) - **desktop**: headings are no longer set too tight
- [`dac7d91`](https://github.com/TobeyTG/turnier-tt/commit/dac7d91759afd046ac4d5868b08118bc024ab5fe) - **desktop**: a rare tie in a group that is still being played no longer crashes the app
- [`5c9c21a`](https://github.com/TobeyTG/turnier-tt/commit/5c9c21a14a82bb697d98a41884edaa834af2ebad) - **desktop**: dragging looks the same everywhere, and a match called meanwhile by another computer stays there
- [`37697a5`](https://github.com/TobeyTG/turnier-tt/commit/37697a5b02463e7260598dd91f1914b17a869e7b) - **desktop**: the receipt of a single player opens again, and a collective one shows who paid since
- [`6b938e2`](https://github.com/TobeyTG/turnier-tt/commit/6b938e2b41373c7e7ebb4067683f1cf31f07bbe0) - **desktop**: the printed schedule shows every table with matches, full names and whole rows
- [`ac09794`](https://github.com/TobeyTG/turnier-tt/commit/ac09794690bc07d08267672aa68fe2928a80c2ed) - **desktop**: starting the app again brings the open window to the front instead of running twice on the same data
- [`fd9639f`](https://github.com/TobeyTG/turnier-tt/commit/fd9639fa85b9f385d78db943b90a68052aa6aab3) - **desktop**: a dragged match stays centred under the grabbing hand, in the hall too

### :memo: Documentation

- [`02d8b1c`](https://github.com/TobeyTG/turnier-tt/commit/02d8b1cfd494bf2269bff7c59dec10661cefd1c6) - shorter German news for the next version

## [v0.2.0] - 2026-12-28

### :rocket: Upgrade Notes

- Windows: Score sheets print on the paper size set for the printer. With A6 paper loaded, set A6 in the printer's Windows settings.
- Turnier-TT Live: Players can get a push message when they are called to a table. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in `.env` to turn it on (see `deploy/README.md`); fetch the new `docker-compose.yml` first.
- Network mode: Update every computer. With an older version on the main computer, the others cannot open score sheets, the hall or the Zeitplan. An older version on another computer erases the pronunciation of every player it saves.

### :sparkles: New Features

- [`7a79a35`](https://github.com/TobeyTG/turnier-tt/commit/7a79a3504c24fbf42c603c873be51bfa08939a91) - **site**: the last section of the start page is calmer, with the logo on top
- [`7869398`](https://github.com/TobeyTG/turnier-tt/commit/7869398cbe489294784f1a10d41691f58be973ba) - **desktop**: every search field can be cleared with one click
- [`4263ee1`](https://github.com/TobeyTG/turnier-tt/commit/4263ee1bdaa6f570d2ad49d9d48fbffb5caf8589) - **site**: the handbook can be searched
- [`22db023`](https://github.com/TobeyTG/turnier-tt/commit/22db02301167372cdd5ed5107c0a5981c75035cb) - **desktop**: other computers find the main computer in the network by themselves, without typing its address
- [`aa8a794`](https://github.com/TobeyTG/turnier-tt/commit/aa8a794aca80c2c0931d4e343461e712f9aa5619) - **desktop**: the queue in the hall can be closed, and the tables use the whole width
- [`e7dc4d0`](https://github.com/TobeyTG/turnier-tt/commit/e7dc4d01f3b96812c6cf627c45280314c6f18869) - **desktop**: the pronunciation of a name is folded away until it is needed
- [`d705ff1`](https://github.com/TobeyTG/turnier-tt/commit/d705ff19e26a0c461c061234f832273a430ef2ca) - **desktop**: the hall computer reads out every new call, all tables fit into the window, and other computers reconnect with one click (#55)
- [`b4d8f11`](https://github.com/TobeyTG/turnier-tt/commit/b4d8f11ad036dd7a62367107a2bce261df1cec50) - **desktop**: Turnier-TT says when there is a new version and installs it on a click (#54)
- [`eae6677`](https://github.com/TobeyTG/turnier-tt/commit/eae6677287349e957bf0a07f86265e445592595c) - **desktop**: settings in tabs that save by themselves, zoom for the hall, and matches that move to another table (#48)
- [`2647ff4`](https://github.com/TobeyTG/turnier-tt/commit/2647ff495339e23bac17ca3132a3787c275fe35d) - Neuigkeiten in the app and on the website are short, in German, and written for clubs
- [`083b4b0`](https://github.com/TobeyTG/turnier-tt/commit/083b4b01d595916fcd1fad4a9dd24423f1d2c6f8) - the website and handbook explain how to install the app when Windows or macOS warns, and downloads show their size
- [`a2c78b3`](https://github.com/TobeyTG/turnier-tt/commit/a2c78b3efa523b6a300ac86f7400e6f79972a80d) - **desktop**: better announcements: gong, pronunciations, and a natural voice to download
- [`7ce7bde`](https://github.com/TobeyTG/turnier-tt/commit/7ce7bde688ff203737a598d1a55bf3d6dd0b1cd6) - **web**: players get a message when they are called to a table, even with the phone locked
- [`00f75b5`](https://github.com/TobeyTG/turnier-tt/commit/00f75b55da11b50a21f709a6c059ffb1f153e6ec) - the website's start page shows the live results in a phone and says why not just MKTT
- [`2f238b8`](https://github.com/TobeyTG/turnier-tt/commit/2f238b8b912f4c5411a97d2ea5dae42ee86a3c7b) - the website is easier to find in search engines, with pages on switching from MKTT and organising a tournament
- [`ab68c6c`](https://github.com/TobeyTG/turnier-tt/commit/ab68c6c8cbe45987492a21f58cc7e32ca3ff574b) - the download page is just the files, pictures are readable on phones, and pages are easier to use with a screen reader
- [`d81601a`](https://github.com/TobeyTG/turnier-tt/commit/d81601a4a33ad0a2b3be56cb4688a7bdd7e5f432) - every page of the website has the same dark green top and bottom
- [`1bce174`](https://github.com/TobeyTG/turnier-tt/commit/1bce174d3a4d74e4dcd89006ec5a857bfd489586) - the website's start page gets the look of the banner and larger pictures of the app
- [`02121d3`](https://github.com/TobeyTG/turnier-tt/commit/02121d3cfcc8f4bd4b61cc1d7f74f2ae62865cd6) - the website's download button starts the installer for your computer, and the start page shows the app
- [`e856199`](https://github.com/TobeyTG/turnier-tt/commit/e85619992f6ff5bfddb1d4a06f31d289954444e5) - **desktop**: the KO bracket can be edited by hand, or set from an empty one
- [`bacd541`](https://github.com/TobeyTG/turnier-tt/commit/bacd5412fe1943c0ec74990d922bcc5d85636c6b) - **desktop**: every player has a page with the next match, table and results, found through the search
- [`2aeec7a`](https://github.com/TobeyTG/turnier-tt/commit/2aeec7a4aca72ae8921b22a0d1752d23c79e94ed) - **desktop**: groups can be shown as a cross table of who played whom
- [`06ccab4`](https://github.com/TobeyTG/turnier-tt/commit/06ccab42c361a28b9205bdc379d845fe6aa99bac) - **desktop**: the KO bracket has connecting lines and shows the group place of every qualifier
- [`5002322`](https://github.com/TobeyTG/turnier-tt/commit/5002322ec9c4e16dea7f12992435eb75735163bf) - **desktop**: the queue can be searched, says why a match has to wait, and calls rounds by their names
- [`55f24ad`](https://github.com/TobeyTG/turnier-tt/commit/55f24adb76f678710e6e513372af44c573b3db22) - **desktop**: tables can be arranged like the real hall, and locked tables stay locked on every computer
- [`b8e25a2`](https://github.com/TobeyTG/turnier-tt/commit/b8e25a29b6306f722b135d72828f074e63a9aa89) - **desktop**: everything that can be dragged also moves with the keyboard, and stays under the mouse pointer
- [`3fc38ee`](https://github.com/TobeyTG/turnier-tt/commit/3fc38ee10300e8a2fbfc462970e6d7403c44e0fd) - **desktop**: score sheets have a row for every set, up to seven, in one layout for A5 and A6
- [`b7fa3d8`](https://github.com/TobeyTG/turnier-tt/commit/b7fa3d82c97e5497b1d54fa9f314dc0ce519a446) - **desktop**: the print view shows the very A6 sheet that prints at the table
- [`b3b0d8d`](https://github.com/TobeyTG/turnier-tt/commit/b3b0d8d1959278e5b3278247224ebb60314e199d) - **desktop**: Windows prints score sheets by itself, on the new A6 sheet
- [`931aae9`](https://github.com/TobeyTG/turnier-tt/commit/931aae956f99d720759274697a38c6c60f0917ff) - **desktop**: right click on a match to call it to the next free table, enter its result or print its sheet
- [`038dd38`](https://github.com/TobeyTG/turnier-tt/commit/038dd38d668604b5ce80cbd6e58e1e73930c31f3) - **desktop**: right click on a player or team to edit or delete it, or to take it out of a class
- [`ac866fb`](https://github.com/TobeyTG/turnier-tt/commit/ac866fbae399577a4fb8dbc64da669cf2970705d) - **desktop**: right click on a class to see its matches in the hall, print, open its settings or delete it

### :bug: Bug Fixes

- [`f84d007`](https://github.com/TobeyTG/turnier-tt/commit/f84d0079331024a23c4013c245e2b332697accec) - **desktop**: a click in a table is no longer lost when new data arrives at that moment
- [`506885e`](https://github.com/TobeyTG/turnier-tt/commit/506885ebc07c1807e315ecc2c4bb9415a5da1e0c) - the website's guide to organising a tournament no longer estimates the duration too short
- [`768e7bf`](https://github.com/TobeyTG/turnier-tt/commit/768e7bf721aa3aac46914797cae683a7dce46d3e) - **desktop**: saving again after a lost connection to the main computer no longer creates a player twice
- [`26c0181`](https://github.com/TobeyTG/turnier-tt/commit/26c0181fe1904b62ce2a9e0f0f13019d0d2a70e3) - **desktop**: a connected computer shows within seconds that the main computer is back
- [`a2a0809`](https://github.com/TobeyTG/turnier-tt/commit/a2a0809b269a68f1cf9c6e0adcbec676b3ded58d) - **desktop**: a page that could not be loaded loads by itself once the main computer can be reached again
- [`6abbb76`](https://github.com/TobeyTG/turnier-tt/commit/6abbb76b1d7191049d81931e98846827ae4cead0) - **desktop**: a tournament deleted without internet also disappears from Turnier-TT Live, as soon as there is internet again
- [`97055d5`](https://github.com/TobeyTG/turnier-tt/commit/97055d5ae4a2c77dbe09e55ebc6d9301bc80a240) - **web**: a doubles partner no longer sees or reports the other player's singles
- [`abf1b8f`](https://github.com/TobeyTG/turnier-tt/commit/abf1b8fed3a2f5c0cf68f3d26e11b2557eaec259) - the website's numbers on the handbook picture, spacing and line breaks on phones
- [`862253a`](https://github.com/TobeyTG/turnier-tt/commit/862253a2dfce5841da03afb32075def45759ae0c) - the website's footer stays at the bottom on short pages
- [`b75c2d8`](https://github.com/TobeyTG/turnier-tt/commit/b75c2d8527a586b7dc4949e82f6d37ec59b56019) - no white stripe behind the picture on the website's start page
- [`fc7b053`](https://github.com/TobeyTG/turnier-tt/commit/fc7b053ad97711d0ee36e780d09fa3589710cc57) - **desktop**: the app keeps saving and loading when the network drops during a tournament
- [`2e24b7e`](https://github.com/TobeyTG/turnier-tt/commit/2e24b7ed42cc1a37671f10c6142d0d57f460d99f) - **desktop**: a table counts as locked at once, so filling the tables right after leaves it out
- [`a9590a3`](https://github.com/TobeyTG/turnier-tt/commit/a9590a37a3bccb564f58a900c48467cd7418e8bc) - **desktop**: a self-reported result cannot land on a pairing that was swapped since
- [`84eb18c`](https://github.com/TobeyTG/turnier-tt/commit/84eb18c9d4fa8cadbc09e0e61fe0032f42fd998a) - **desktop**: free places in the KO bracket are told apart by screen readers, and its player list stays in view
- [`80edb64`](https://github.com/TobeyTG/turnier-tt/commit/80edb64f4e5575ddc94fcbeb4862ccf23776569a) - **desktop**: displays show a KO bracket only once every player is in it
- [`e3fe680`](https://github.com/TobeyTG/turnier-tt/commit/e3fe680b091994def7b5199cd418bbfafa768f7b) - **desktop**: putting the tables back in order asks first, and quick moves are not lost
- [`98f6f0c`](https://github.com/TobeyTG/turnier-tt/commit/98f6f0c0ff5a70eec19125ae2c6feb6a662e7814) - **desktop**: clearing the Zeitplan is one step, and completing a row skips locked tables
- [`ca12d1c`](https://github.com/TobeyTG/turnier-tt/commit/ca12d1cc27fb934a1947e0abbe76a8b2d39881b4) - **web**: a bracket stays hidden until it is complete, and the last sixteen is called Achtelfinale
- [`380db30`](https://github.com/TobeyTG/turnier-tt/commit/380db306e9dc7221a46b5a8a8485d53ba2d10020) - **desktop**: a result is no longer refused when the next opponent has withdrawn
- [`d626316`](https://github.com/TobeyTG/turnier-tt/commit/d626316a20c3e46396a02657cbe15308167c6c0b) - **desktop**: dragging in the Zeitplan shows the target, swaps matches and keeps empty rows
- [`4fd91d9`](https://github.com/TobeyTG/turnier-tt/commit/4fd91d930be398b0d9bb9918882e897d6699718e) - **desktop**: score sheets count as printed only once confirmed, and a new table prints a new one
- [`b1ebbcb`](https://github.com/TobeyTG/turnier-tt/commit/b1ebbcb595896dd5aa84e220fddb8f2f9fcd4db1) - **desktop**: a score sheet printed beforehand does not print again when the match is called
- [`f2c132e`](https://github.com/TobeyTG/turnier-tt/commit/f2c132eb81934a1096f072696f00c7767b2c505c) - **desktop**: the 1× A6 score sheet format prints on A6 pages
- [`12217ba`](https://github.com/TobeyTG/turnier-tt/commit/12217ba4adad5951e515107724f7e2bc78b23980) - **desktop**: printing errors on Windows name their own reason, and docs no longer call printing Windows-only
- [`0230d83`](https://github.com/TobeyTG/turnier-tt/commit/0230d83632ba8b0e4ed4e38518234d4ef6426a0f) - **desktop**: score sheets print only once all of them have loaded
- [`9a54af3`](https://github.com/TobeyTG/turnier-tt/commit/9a54af3507e56f5e36e28041b347aebbce766788) - **desktop**: a cup round with results can no longer be picked to take back
- [`6940111`](https://github.com/TobeyTG/turnier-tt/commit/6940111e61e6e239c1828ed102bbda4c6adbb2db) - **desktop**: confirm dialogs say once what is deleted, and name pairs and teams as such
- [`c60c943`](https://github.com/TobeyTG/turnier-tt/commit/c60c94327da1bacde0dd15478105ebbf9160de47) - **desktop**: moving a player to another group no longer says twice that matches are deleted
- [`d73004b`](https://github.com/TobeyTG/turnier-tt/commit/d73004b7d7b72c401179f5984b434afceccee7ff) - **desktop**: confirm dialogs keep their text while they fade out
- [`4843f9d`](https://github.com/TobeyTG/turnier-tt/commit/4843f9d64ff86cf3dad1d8283ed51ddebaab0574) - **desktop**: long names on a table no longer run into each other
- [`40bd0f0`](https://github.com/TobeyTG/turnier-tt/commit/40bd0f0997c5cf0fa4d04918f2902a74b5e8f7c9) - **desktop**: the hall display shows the next matches when they are ticked, not when they are not

### :recycle: Refactors

- [`7ec1c6a`](https://github.com/TobeyTG/turnier-tt/commit/7ec1c6af8110a01e238adf7e2dd84d86dcedfa0b) - **desktop**: every feature has the same folders: components, hooks and lib

### :memo: Documentation

- [`3c36e0b`](https://github.com/TobeyTG/turnier-tt/commit/3c36e0b4fc242f70a97918aff6b79bb6c710462e) - the handbook starts with the tournament, installing and updates are the last chapter
- [`db6a1f6`](https://github.com/TobeyTG/turnier-tt/commit/db6a1f61e05c79ee5230833d6adbf82ea43b96ac) - the commands to check a change can be pasted as one block
- [`bb59e27`](https://github.com/TobeyTG/turnier-tt/commit/bb59e276d4f2a5dd78fd6896f8bbc62ecb65addf) - the README says what the license means for clubs
- [`a5a13ee`](https://github.com/TobeyTG/turnier-tt/commit/a5a13eef46fb5d86043762c9e5f3c95eb585cc80) - the handbook's pictures show placeholder names and a result being typed
- [`2f1924b`](https://github.com/TobeyTG/turnier-tt/commit/2f1924b11422af16233475df7d48c0fc535c5ae1) - the README keeps the banner and leaves the screenshots to the website
- [`4e32e0e`](https://github.com/TobeyTG/turnier-tt/commit/4e32e0ee087b78c720a9ad00c8a80ddc9a928747) - a README that shows the app, with a banner; developer details move to CONTRIBUTING
- [`b22f48d`](https://github.com/TobeyTG/turnier-tt/commit/b22f48d88597f390dbdb4b991af65765b5ab3544) - the handbook covers the new hall, KO and player pages, with new screenshots

## [v0.1.1] - 2026-12-23

### :rocket: Upgrade Notes

- Turnier-TT Live: update the server before the desktop apps. The sync now sends changes in batches, which a v0.1.0 server refuses; the changes wait in the app until the server is updated. Apps up to v0.1.0 only work with a server that has a `LIVE_SYNC_TOKEN`. The schema gains indexes; the `migrate` service adds them.
- Turnier-TT Live: `LIVE_SYNC_TOKEN` is optional now. Without it every app may sync, up to five tournaments per IP address. Tournaments already on the server belong to nobody yet: keep the token until each running one has synced once with the new app, then remove it. The others stay readable but can no longer be changed.
- Desktop app: make a new backup after updating. Older backups lack the tournament's secret, so on another computer, or after deleting everything, Turnier-TT Live refuses a restored tournament it already knows from the new version (an operator can delete its row in `tournament_owner`).
- Turnier-TT Live behind Cloudflare: before removing `LIVE_SYNC_TOKEN`, pass on the visitor's address as described in `deploy/README.md`, or all clubs share one limit.

### :boom: Breaking Changes

- [`9e48831`](https://github.com/TobeyTG/turnier-tt/commit/9e48831a3e0a1037a103c63c3975141e9217d533) - update Turnier-TT Live before the desktop apps; see the upgrade notes above.

### :sparkles: New Features

- [`985b301`](https://github.com/TobeyTG/turnier-tt/commit/985b3010d7a4fb65efa19a0eb780a647a9f86bcf) - **desktop**: several hall displays, each with its own screen, content and QR code for the live results
- [`9f9a590`](https://github.com/TobeyTG/turnier-tt/commit/9f9a59016cdcf0668593150a7d4e04cd93540193) - **desktop**: start numbers can be removed again
- [`8af5852`](https://github.com/TobeyTG/turnier-tt/commit/8af5852e6255ffab528a5cfab70d9ca2f2ce7a59) - **desktop**: dark mode, chosen per computer; prints and the hall display stay light
- [`4feeb78`](https://github.com/TobeyTG/turnier-tt/commit/4feeb785c3f240398681fbd560a9ba21960df5b7) - **web**: up to five tournaments per IP address, whichever computers they come from
- [`e828d2a`](https://github.com/TobeyTG/turnier-tt/commit/e828d2a81196a8759724c57ed142fbfb99211f00) - **site**: layout for phones: small logo, full-width buttons, compact handbook navigation, scrolling tables
- [`9e48831`](https://github.com/TobeyTG/turnier-tt/commit/9e48831a3e0a1037a103c63c3975141e9217d533) - near-instant live sync, no access key needed, one-switch Live settings

### :bug: Bug Fixes

- [`215c018`](https://github.com/TobeyTG/turnier-tt/commit/215c01842c137bf2f3bb4d2f697cca7be1612680) - **desktop**: the club search ignores upper and lower case whatever the computer's language
- [`d1e1659`](https://github.com/TobeyTG/turnier-tt/commit/d1e16591e4dcdd6eca6e574855b3c04292a8891a) - **desktop**: the loading screen no longer opens as a blank white and grey window, and follows dark mode
- [`2e33dec`](https://github.com/TobeyTG/turnier-tt/commit/2e33dece620b41bc6ac6bf4058079858726e7810) - **desktop**: participants of singles and doubles classes open again; a page that fails to load keeps the window and offers a retry
- [`1c990b4`](https://github.com/TobeyTG/turnier-tt/commit/1c990b4553b901a1c8c0e92b598e32c7183e8588) - **desktop**: pages load their data first, so the window no longer goes blank when switching

### :recycle: Refactors

- [`8f12b14`](https://github.com/TobeyTG/turnier-tt/commit/8f12b145002d1b741853ff526bd39fba8e3ac85c) - **desktop**: drop the "Urkunden fehlen" label and the printed flag behind it

## [v0.1.0] - 2026-12-22

### :rocket: Upgrade Notes

- Turnier-TT Live: the database schema changed (registrations and group places are unique now, new tables for team games, PINs and reports). Deploy with `deploy/docker-compose.yml`: its `migrate` service removes duplicate registrations and applies the schema before the site starts. Without it run `bun run db:migrate` in `apps/web`, not `db:push` (that exits successfully even when a statement fails).
- Turnier-TT Live: the sync needs `LIVE_SYNC_TOKEN` on the server and the same key in every desktop's settings, otherwise the server refuses the transfer.
- Desktop: update the Live site first, then the desktops. An older site skips the new team-game rows and does not offer "Meine Spiele".
- Building the desktop app: one variable `LIVE_URL` (`https://turnier-tt-live.tobeytg.de` for the official builds) replaces `LIVE_SYNC_URL` and `LIVE_DELETE_URL`, in the GitHub variables and in `src-tauri/.env`. Clubs with their own server enter its address under Einstellungen → Turnier-TT Live.
- Turnier-TT Live moved to `https://turnier-tt-live.tobeytg.de`. Desktops before 0.1.0 cannot reach it (no address setting, no access key): install 0.1.0.

### :boom: Breaking Changes

- [`f658fea`](https://github.com/TobeyTG/turnier-tt/commit/f658fea5ba8c302c957404142a796a171c4319a7) - **web**: deployments drop the ws container and its proxy route; the live site must run as one process.

### :sparkles: New Features

- [`9996ab8`](https://github.com/TobeyTG/turnier-tt/commit/9996ab89b88c3b79fe64831c36cdbc24f198589b) - **desktop**: the Live server address is a setting, one LIVE_URL replaces two variables
- [`78906f7`](https://github.com/TobeyTG/turnier-tt/commit/78906f72f827dc868f8f19fd79d3334721041c9e) - **desktop**: prepare next year's tournament, keeping classes and settings
- [`ed953ed`](https://github.com/TobeyTG/turnier-tt/commit/ed953ed8a9a8670e0f727735c8649e459a615825) - **desktop**: Siegerliste of every class, to print or copy as text
- [`ddb1634`](https://github.com/TobeyTG/turnier-tt/commit/ddb1634fddb7ad79bba76410b56e11f009218383) - **desktop**: spoken calls for the hall loudspeakers
- [`18b38cf`](https://github.com/TobeyTG/turnier-tt/commit/18b38cf18da0ab25f00557bed11eefae596aa807) - **desktop**: a hall notice with the QR code of the Live tournament page
- [`c592938`](https://github.com/TobeyTG/turnier-tt/commit/c592938573e3a6cdbaa64c14e1ecf105cba9287d) - **web**: Meine Spiele on Live, a player's table, next matches and results, with a notification on call
- [`6666cb2`](https://github.com/TobeyTG/turnier-tt/commit/6666cb23d573cf88203b64fa657dd63ef52d9445) - **desktop**: automatic backups every 5 minutes, the newest 12 kept
- [`2a1c92d`](https://github.com/TobeyTG/turnier-tt/commit/2a1c92d57de8d578eea7e69266baa541a948973f) - click-TT export of the singles only
- [`4c53c1e`](https://github.com/TobeyTG/turnier-tt/commit/4c53c1e0d6a1c4fea5c41c492eba5266c741f572) - **desktop**: the KO bracket prints on a landscape page, large ones shrunk to fit
- [`f4f799d`](https://github.com/TobeyTG/turnier-tt/commit/f4f799d8b6b899f1bcf1c9f85c6917739980b793) - **desktop**: the hall display shows the entry list of a class not drawn yet
- [`d83e5cb`](https://github.com/TobeyTG/turnier-tt/commit/d83e5cb9004cbfbf306d3db6ca354f44fc7c20d2) - **desktop**: print score sheets for one group or one round
- [`c2f6f81`](https://github.com/TobeyTG/turnier-tt/commit/c2f6f81bcbda6fad6b1e4ee61eb727ac5bc1d34c) - **desktop**: filter players by singles, doubles or mixed
- [`1777ce3`](https://github.com/TobeyTG/turnier-tt/commit/1777ce3e0199bbc100bc4f1a4a399b959718de12) - **desktop**: certificates up to any place, own heading, and pre-printed paper
- [`32858b1`](https://github.com/TobeyTG/turnier-tt/commit/32858b1e8d03ad2aa0a83b2e45ff0d1673f8018d) - **desktop**: late fees, receipts, club receipts and a cash book at the cash desk
- [`30f8617`](https://github.com/TobeyTG/turnier-tt/commit/30f8617553dd3a25ba6c3413a4e5bc69527ecae1) - Spielerliste from nuLiga/click-TT downloads, searchable when adding a player
- [`0b4ad54`](https://github.com/TobeyTG/turnier-tt/commit/0b4ad5493affc14d9fdde54454ba28d7233deb34) - Turnier-TT Live shows every game of a team match
- [`fdaab99`](https://github.com/TobeyTG/turnier-tt/commit/fdaab99b02921c61caac61cad0a2c2a8f27831eb) - **desktop**: print the Spielbericht of a team match
- [`9b4624e`](https://github.com/TobeyTG/turnier-tt/commit/9b4624ea978dc4ea1004f66640b2f4dc3d9ddd06) - **desktop**: each team shows the balance of its players
- [`4ce2899`](https://github.com/TobeyTG/turnier-tt/commit/4ce2899dbac5641482a32671bb20613f5c2f8b32) - **desktop**: team classes with teams, Spielbericht and team tables
- [`cc96911`](https://github.com/TobeyTG/turnier-tt/commit/cc96911799f49ef7caaccd771f7a5ab30c1a5b20) - **desktop**: team matches by the systems of the Wettspielordnung
- [`01ac7f8`](https://github.com/TobeyTG/turnier-tt/commit/01ac7f88e4397053f9810ae3fd52d83c9f2f4eed) - **desktop**: the Übersicht walks a new tournament through its first steps
- [`4a1cf15`](https://github.com/TobeyTG/turnier-tt/commit/4a1cf15676cb02b06fc3591aa2c9476d1ba33ef5) - **desktop**: every table lets each computer choose its columns
- [`de457ad`](https://github.com/TobeyTG/turnier-tt/commit/de457adfc363d1c76ffb46842798d108650cf045) - **desktop**: each computer chooses the pages in its sidebar
- [`7187ff9`](https://github.com/TobeyTG/turnier-tt/commit/7187ff940d7fd6c6027acb4ba8083ee6c15b1acc) - **desktop**: one main action per page, the rest in menus
- [`f460375`](https://github.com/TobeyTG/turnier-tt/commit/f460375835e7e5a63ec8b2683d36820fa1aeb815) - **desktop**: the Endrunde takes over Vorrunde matches; click-TT gets Endrunde results
- [`73af569`](https://github.com/TobeyTG/turnier-tt/commit/73af569020930379b5fd149e1ade5c97b140aa51) - **desktop**: re-importing click-TT lists who withdrew and takes them out
- [`7a7c061`](https://github.com/TobeyTG/turnier-tt/commit/7a7c0615426688201160c9d29658815a6d8a4c0f) - **desktop**: players from click-TT keep name and birth year
- [`929dc77`](https://github.com/TobeyTG/turnier-tt/commit/929dc77a1291afa3e7328b4b90068c2ac0a8e206) - export results to click-TT
- [`b529c6f`](https://github.com/TobeyTG/turnier-tt/commit/b529c6f35eee1a3db2ef72aa73899124a5920e96) - players report their own results with a PIN (self-scoring)
- [`a7d4f67`](https://github.com/TobeyTG/turnier-tt/commit/a7d4f67bdab9092fd02f211788541e3b1b62f5b4) - **desktop**: plan the Zeitplan by time and table like MKTT
- [`32ca338`](https://github.com/TobeyTG/turnier-tt/commit/32ca3381cddb3ebd88731a029d6d5535ebaa88cd) - **desktop**: Zeitplan forecasts every match and when each class ends
- [`9e9d1f6`](https://github.com/TobeyTG/turnier-tt/commit/9e9d1f6024e91db54faa324b82c14a0249e5db59) - choose the Spielsystem per class, with double KO
- [`56344b2`](https://github.com/TobeyTG/turnier-tt/commit/56344b29a03501de5ebfe8a2ddc673aa6f8ae5fe) - **desktop**: print without a dialog on macOS and Linux via CUPS
- [`fbd6317`](https://github.com/TobeyTG/turnier-tt/commit/fbd6317f65f84bb8c9df1b465a43ef1b45339425) - **desktop**: groups of ten or more print on a landscape page
- [`1acdf61`](https://github.com/TobeyTG/turnier-tt/commit/1acdf61b9eceffd7cd6c8cd96db4715590b97660) - **desktop**: import the participant file from click-TT
- [`a2080cf`](https://github.com/TobeyTG/turnier-tt/commit/a2080cf0a9b10f57eb8b500a0976c5e7fca8363d) - **desktop**: better printer selection
- [`444164f`](https://github.com/TobeyTG/turnier-tt/commit/444164ff7ed136e0da1671e466d5036313addd9d) - **desktop**: connected computers leave when the host stops hosting
- [`32c4a28`](https://github.com/TobeyTG/turnier-tt/commit/32c4a28b2a7648f549c52633d8ef3b898cf07193) - **desktop**: TURNIER_TT_DATA_DIR for a second copy on one computer
- [`f36ddfc`](https://github.com/TobeyTG/turnier-tt/commit/f36ddfcd8bbb258d122fb01147c1055315885929) - **desktop**: run one tournament on several computers over the local network
- [`3efa202`](https://github.com/TobeyTG/turnier-tt/commit/3efa202d4bfc588dbbb9b7337bd3876241061218) - **web**: show who plays at which table right now
- [`0df067f`](https://github.com/TobeyTG/turnier-tt/commit/0df067fbfb139fe8c5004ce3fe4a9d2cc5a5568b) - **desktop**: add several players to a class at once
- [`6ede60d`](https://github.com/TobeyTG/turnier-tt/commit/6ede60d33cc3e51a70f87fef20826a35565d2831) - **desktop**: score sheet formats and a print preview
- [`862bb8f`](https://github.com/TobeyTG/turnier-tt/commit/862bb8f94e35c56868a4543d79617a262b933e95) - **web**: live site in the desktop app's look
- [`b2ef19d`](https://github.com/TobeyTG/turnier-tt/commit/b2ef19d3d10eb3bf6173658c8cdfa29c0fdfb63a) - **site**: the splash screen's bouncing ball in the hero
- [`ab1c074`](https://github.com/TobeyTG/turnier-tt/commit/ab1c074fdd11c62ab976b036bd50e4fc9fc5b60b) - **site**: German product website with manual
- [`642c88e`](https://github.com/TobeyTG/turnier-tt/commit/642c88e01b3ebdaacd795610828d678743fe9a8c) - **desktop**: show the changelog and point to it after an update
- [`03aaaa2`](https://github.com/TobeyTG/turnier-tt/commit/03aaaa228fa9ea88029f1182714db058f2b7c1c6) - **desktop**: explain what an action destroys before doing it
- [`3b35554`](https://github.com/TobeyTG/turnier-tt/commit/3b355546084f44e12222c073839bf39835b512dd) - **desktop**: play a small Cup field as one group
- [`a3d7c87`](https://github.com/TobeyTG/turnier-tt/commit/a3d7c877b81125ae79cc2d5d14b0be3100d3b0e2) - **desktop**: Endrunde and Trostrunde as follow-up classes
- [`7206100`](https://github.com/TobeyTG/turnier-tt/commit/7206100bd8e1e5979c57c08665c6eba62ff98462) - **desktop**: cash desk
- [`2e5da9a`](https://github.com/TobeyTG/turnier-tt/commit/2e5da9a683aab14842c135eb9d4789e7023d4249) - **desktop**: play out all KO places
- [`513b241`](https://github.com/TobeyTG/turnier-tt/commit/513b241e099893b3a93c038abdee888076b2eac3) - **desktop**: flag finished classes whose certificates are missing
- [`92e2f57`](https://github.com/TobeyTG/turnier-tt/commit/92e2f5779920a03e066565396dcb357fb8387d9c) - **desktop**: players directly qualified for the KO
- [`2b7c9a2`](https://github.com/TobeyTG/turnier-tt/commit/2b7c9a22c579cab7d976ee923d1248eed2042f43) - **desktop**: remember printed score sheets
- [`15bc670`](https://github.com/TobeyTG/turnier-tt/commit/15bc670af46db69ca0fec039b4ab914f0765795c) - **desktop**: mark same-club matches in the hall queue
- [`cebb422`](https://github.com/TobeyTG/turnier-tt/commit/cebb422cc3eb7d861ac8043461ad7944e8262263) - **desktop**: next matches and table occupancy on the display
- [`e3d7072`](https://github.com/TobeyTG/turnier-tt/commit/e3d7072c77d3ee832ea15794113887d4e27ae443) - **desktop**: score sheets in advance and blank ones
- [`c858bbe`](https://github.com/TobeyTG/turnier-tt/commit/c858bbe83926151f58bd4fc09c47f3d9d7d976dd) - **desktop**: certificates
- [`dfe33e7`](https://github.com/TobeyTG/turnier-tt/commit/dfe33e7fa9e91a6f20b1b7b6ade8011f5e941f82) - **desktop**: Cup table on the display and the print page
- [`04db557`](https://github.com/TobeyTG/turnier-tt/commit/04db5573f66053f226ff49e15c59d3ed99cbe016) - **desktop**: Cup draw warnings
- [`4d04bb6`](https://github.com/TobeyTG/turnier-tt/commit/4d04bb6cef88c96db1cf4f5e10f9df1d71bdcaed) - **desktop**: Cup-System
- [`019f1d1`](https://github.com/TobeyTG/turnier-tt/commit/019f1d12c91b81ed2a3c363a21af88b13d536500) - **desktop**: rest times in the hall queue
- [`71a19a8`](https://github.com/TobeyTG/turnier-tt/commit/71a19a870fda34019de31833a6a0773671d4c431) - **desktop**: several displays with their own classes and pace
- [`caa38a8`](https://github.com/TobeyTG/turnier-tt/commit/caa38a8478540751fdc36dadbcd2680a6cfe355c) - **desktop**: registered/present counts and 'beendet' on the overview
- [`9cb482c`](https://github.com/TobeyTG/turnier-tt/commit/9cb482cbbfbebb0a59ba4deb3b3750229c1913d1) - **desktop**: enforce the limits of a Spielklasse
- [`bceee98`](https://github.com/TobeyTG/turnier-tt/commit/bceee9851eea5ee2764cb764e76a871ebed9e5e3) - **desktop**: find players without a Spielklasse
- [`7e05216`](https://github.com/TobeyTG/turnier-tt/commit/7e05216437f745c02b0609e0d8beb8477f516db0) - **desktop**: placement list
- [`c00d5bf`](https://github.com/TobeyTG/turnier-tt/commit/c00d5bf7ae906a00342c036d8f6bcd5f0d65a002) - **desktop**: print a Spielklasse
- [`d2ae618`](https://github.com/TobeyTG/turnier-tt/commit/d2ae6183f6f3ef5214b72f139ba12574cfb78f0d) - **desktop**: start numbers
- [`3eae764`](https://github.com/TobeyTG/turnier-tt/commit/3eae764c4729806487d7f5e2c6ca803c1b3dba75) - **desktop**: offer the KO draw when the group phase ends
- [`74cced2`](https://github.com/TobeyTG/turnier-tt/commit/74cced269240264b250ed1354b08fcb0b21b4cfa) - **desktop**: hide the club column on the participants page
- [`25ce7f3`](https://github.com/TobeyTG/turnier-tt/commit/25ce7f349932bc52863ea80b0001a89abeba4203) - **desktop**: club mates meet in round 1 of a group
- [`5d3320f`](https://github.com/TobeyTG/turnier-tt/commit/5d3320fe8ae4b44dcf3d760f368e292003931477) - **desktop**: fill free tables
- [`4ec7a6c`](https://github.com/TobeyTG/turnier-tt/commit/4ec7a6c45bc4daf880393be47c69cbebce7b4f53) - **desktop**: withdraw an injured player
- [`86ad9d5`](https://github.com/TobeyTG/turnier-tt/commit/86ad9d5c9b03a9968536fc0664bea4d0027fd6e4) - **desktop**: backup and restore
- [`21151fb`](https://github.com/TobeyTG/turnier-tt/commit/21151fb773ccd6e23a03dae3e368940a6aa2c79b) - **desktop**: match for 3rd place
- [`622d72d`](https://github.com/TobeyTG/turnier-tt/commit/622d72d064b85e00723099c96da1dc99471e464f) - **desktop**: walkovers
- [`fb94398`](https://github.com/TobeyTG/turnier-tt/commit/fb94398f311b4033843af156a11fb881c58c2d97) - **desktop**: doubles and mixed
- [`a53fd29`](https://github.com/TobeyTG/turnier-tt/commit/a53fd2990f0a3a05d0228a22ffbe1b1064b0705b) - pick a club from the database or create a new one
- [`742dc84`](https://github.com/TobeyTG/turnier-tt/commit/742dc84f452cebdbe6448b959383edc168b420cf) - right-click menus, no white flash on groups, current query APIs
- [`4cd5546`](https://github.com/TobeyTG/turnier-tt/commit/4cd5546d41f6eedb36dbcb1df4202e208301e457) - compact zoomable groups, drag preview, search by both players
- [`514327a`](https://github.com/TobeyTG/turnier-tt/commit/514327afdabef45001cc5bbd126b32f8d8a17e29) - open group standings, instant dialogs, TanStack Hotkeys
- [`4f5be2e`](https://github.com/TobeyTG/turnier-tt/commit/4f5be2e4b0751c97b42cb3fd2b0f7340029a8fbf) - shadcn date picker, form validation, no scroll jump on dialogs
- [`21be140`](https://github.com/TobeyTG/turnier-tt/commit/21be1408574980e1b06d46a058b80975df69702c) - real table-tennis tables, logo-only sidebar, new splash
- [`1dd1f8a`](https://github.com/TobeyTG/turnier-tt/commit/1dd1f8a8110bd6be78dd715291828f1c2dfbf9b1) - frontend rebuilt on the UI concept
- [`3322371`](https://github.com/TobeyTG/turnier-tt/commit/33223715227f4b4dbbba8e1d668caeecd3e517a1) - participants and single-match commands for the new UI
- [`97a5e2e`](https://github.com/TobeyTG/turnier-tt/commit/97a5e2e33e12fda2af56bcf7aed39cf4049c7927) - players and table calls as single transactional commands
- [`c101cdf`](https://github.com/TobeyTG/turnier-tt/commit/c101cdf9e8689738566d85eddc96e66d16404391) - group stage and KO draw as transactional Rust use cases
- [`888ef6c`](https://github.com/TobeyTG/turnier-tt/commit/888ef6c17d1a8e4375fc627d9494d458e8e05fe4) - group standings by the official tie-break rules in Rust
- [`80abb6f`](https://github.com/TobeyTG/turnier-tt/commit/80abb6fea6481c8ff0247dd0d3577f20b78ecaac) - enter results in one transactional Rust command
- [`3f6805e`](https://github.com/TobeyTG/turnier-tt/commit/3f6805ebfcbff58c55ffddda113e97d44e2f0b74) - backend emits a change event, all windows refresh on their own
- [`0d90453`](https://github.com/TobeyTG/turnier-tt/commit/0d904532291dd811b13c9e4043cf8fd58f79997d) - add seed script for test players
- [`5e3f5c1`](https://github.com/TobeyTG/turnier-tt/commit/5e3f5c19dbedfa1f03e71591f4ca94e8f460e9fd) - adjustable table number
- [`9236756`](https://github.com/TobeyTG/turnier-tt/commit/9236756dcca705af8e5c52c3cdd849c9ff0cc515) - set player pos for group drawing
- [`b431eeb`](https://github.com/TobeyTG/turnier-tt/commit/b431eeb03538e4a8c29488c778484263534aa0c7) - delete and update division
- [`eb2b49e`](https://github.com/TobeyTG/turnier-tt/commit/eb2b49ea00bec4833c1d76bef688f270122aad70) - live-sync
- [`70adca6`](https://github.com/TobeyTG/turnier-tt/commit/70adca6cfdb4fce10dd3ef36ba6cf5584eba43a1) - live-sync
- [`5efd0e5`](https://github.com/TobeyTG/turnier-tt/commit/5efd0e543e68d8cb62db7f782ccb4b8338d528e9) - wip live sync
- [`40aad1e`](https://github.com/TobeyTG/turnier-tt/commit/40aad1ef6f1fae0302847377b31cc3a39ce014d2) - wip/sync data
- [`707ef54`](https://github.com/TobeyTG/turnier-tt/commit/707ef541cbaaf5a368aedfc88f28c61f8a85843d) - printing
- [`e17f51c`](https://github.com/TobeyTG/turnier-tt/commit/e17f51cb204871dbaba89ef62ea32f1fa55c5ee2) - result window
- [`f26290b`](https://github.com/TobeyTG/turnier-tt/commit/f26290b6a6e6a92e9824fc9e6b24a5b8ad20216a) - add matchdialog submit on enter
- [`03e113c`](https://github.com/TobeyTG/turnier-tt/commit/03e113c479d70ef3bbb2664311b8ff9a3586a0a2) - wip ko phase
- [`766ecd7`](https://github.com/TobeyTG/turnier-tt/commit/766ecd74092ad4717c289b78eb1f8fc1cd472afa) - add match data to groups
- [`ec654cb`](https://github.com/TobeyTG/turnier-tt/commit/ec654cb29221b9a3b0ca3532bcf8c62514c6328d) - updating match sets
- [`e4ddaa7`](https://github.com/TobeyTG/turnier-tt/commit/e4ddaa7d5c681357ba4119db9c672ae5b82a5972) - add settings tab
- [`9458667`](https://github.com/TobeyTG/turnier-tt/commit/9458667f8b21d169f8904c7ef1345706ea1c0dd1) - add results page
- [`75532b2`](https://github.com/TobeyTG/turnier-tt/commit/75532b22c71a39194603510ab054c57d48dd4978) - add set table + matchdialog
- [`e3f9333`](https://github.com/TobeyTG/turnier-tt/commit/e3f93339400e069732d88997494318b2de5316d0) - add table dropdown

### :bug: Bug Fixes

- [`5a3fb06`](https://github.com/TobeyTG/turnier-tt/commit/5a3fb06c6f9d378157f2c549532efef06b4679a1) - **desktop**: Endrunde and Trostrunde show no fee fields, the manual says why
- [`3694be0`](https://github.com/TobeyTG/turnier-tt/commit/3694be00898824223409676f00344d584e6fd21e) - **web**: the schema update counts as done only on drizzle's success line
- [`b92f797`](https://github.com/TobeyTG/turnier-tt/commit/b92f7978eacca2517efad84cd734b1442fb30709) - **web**: public pages get no birth year or gender
- [`df20f09`](https://github.com/TobeyTG/turnier-tt/commit/df20f094e829891dd76a16d453f85e36feb206b8) - **desktop**: an Endrunde or Trostrunde costs no extra start money
- [`99aabd1`](https://github.com/TobeyTG/turnier-tt/commit/99aabd17cb0591ac9faae62d6e59e12d0746759f) - **desktop**: automatic backups prune only their own files and retry after a failure
- [`85d0dfe`](https://github.com/TobeyTG/turnier-tt/commit/85d0dfe1d4e0307093b581fa172923bcd6191dc5) - **desktop**: restore and the next edition wait for the live sync, which gives up after 10 seconds
- [`ba560aa`](https://github.com/TobeyTG/turnier-tt/commit/ba560aa68b9a3e6df180005632595b4e689f3bb2) - **desktop**: the next edition reaches Live as a new tournament with its classes
- [`adafd9b`](https://github.com/TobeyTG/turnier-tt/commit/adafd9b139937786d0afb05072118707d7b73599) - group table columns grow with the text, so three-digit points fit on the display
- [`470c4bb`](https://github.com/TobeyTG/turnier-tt/commit/470c4bb4e0ecf481c288d0e085425e1eb8cc1d04) - **web**: the schema can be pushed again, and a migrate image that fails loudly
- [`aa80072`](https://github.com/TobeyTG/turnier-tt/commit/aa8007264186541b373105813378d8bc8ec277d2) - **desktop**: a corrected Vorrunde result changes its copy in the Endrunde too
- [`191079e`](https://github.com/TobeyTG/turnier-tt/commit/191079ebf93f51a9ea69f3d8b2cc21eb1c07d5fe) - **web**: registrations and group places are unique on Live, as on the desktop
- [`ea2e118`](https://github.com/TobeyTG/turnier-tt/commit/ea2e11835fe6d347803f8dea222224faf1644d6d) - **desktop**: a drawn pair cannot lose its partner by unticking or deleting them
- [`5e3b265`](https://github.com/TobeyTG/turnier-tt/commit/5e3b265093bcf588e380b8ba144ddbb0fc3e181d) - **desktop**: a restore always brings back triggers and checks, and Live shows exactly the backup
- [`5d98f90`](https://github.com/TobeyTG/turnier-tt/commit/5d98f904f33641738822406277320be07de64483) - **web**: Live takes a change twice without error and skips tables it does not know
- [`517c0b9`](https://github.com/TobeyTG/turnier-tt/commit/517c0b97053b21c29173db4c94271f2cb7f23633) - **desktop**: a typo in a KO result can be fixed after the next round when the winner stays
- [`efcc7a9`](https://github.com/TobeyTG/turnier-tt/commit/efcc7a9ca78ab5558dd14b6d7e65cc674a20664f) - **desktop**: a KO team match decided by lot keeps its winner through corrections
- [`2620c87`](https://github.com/TobeyTG/turnier-tt/commit/2620c87801e36df9aeb3e5db19b017968c64520d) - **desktop**: withdrawn players lose their KO matches kampflos, two of them meeting count for nobody
- [`6c0f3c7`](https://github.com/TobeyTG/turnier-tt/commit/6c0f3c7cb306b2b6fc7dc809379d85177dda6770) - **web**: the PIN limit cannot be dodged with a forged address header
- [`7404434`](https://github.com/TobeyTG/turnier-tt/commit/7404434fb5027791e3fb1911e55f384e6a35528e) - **web**: self-scoring counts sets like the desktop app and leaves team matches out
- [`2e51470`](https://github.com/TobeyTG/turnier-tt/commit/2e51470916e33a0a6db873e24d07b402406e1743) - **desktop**: a short-handed team loses the games it cannot fill, lineups lock after the first result
- [`b8f9793`](https://github.com/TobeyTG/turnier-tt/commit/b8f9793dc3250177c74f0c899b9495e31e88561d) - **desktop**: live sync never skips a change or drops a reported result
- [`4bd9c67`](https://github.com/TobeyTG/turnier-tt/commit/4bd9c6772ebf22dd4a9b8a4a4e857d265a19a63d) - **web**: deleted KO and Cup matches leave Turnier-TT Live
- [`49f88ab`](https://github.com/TobeyTG/turnier-tt/commit/49f88ab0c0349a2ead3db5dd976122071ef1e0de) - **desktop**: list printers CUPS found on the network by itself
- [`7f109ae`](https://github.com/TobeyTG/turnier-tt/commit/7f109ae4b11db00a9d734ac47d07c10ecd8e12cf) - **desktop**: print on the paper in the printer
- [`6cb6edd`](https://github.com/TobeyTG/turnier-tt/commit/6cb6edd4ff5604d3235527c442fbecd3c01abcd6) - **desktop**: make printing without a dialog robust
- [`8e914bb`](https://github.com/TobeyTG/turnier-tt/commit/8e914bbe256760f0279a27f1280baaeea2fc1caf) - **desktop**: secure the network mode
- [`918360f`](https://github.com/TobeyTG/turnier-tt/commit/918360fb02e71bd8a815b51799f8dbc1b76e02c9) - **web**: count group wins by the app's winner, list the group's matches
- [`200e255`](https://github.com/TobeyTG/turnier-tt/commit/200e25546084454ad88056c0f4a382e3a699f03a) - **desktop**: keep the logo icon visible in the collapsed sidebar
- [`decc08d`](https://github.com/TobeyTG/turnier-tt/commit/decc08dd784c5ace39df0fb4747059b09a74ed0c) - **desktop**: clean up matches when the system or a registration changes
- [`2dd5a9d`](https://github.com/TobeyTG/turnier-tt/commit/2dd5a9df127926b9b02227114616f91f252cf7fa) - **desktop**: let printout and display windows listen for changes
- [`3f81f83`](https://github.com/TobeyTG/turnier-tt/commit/3f81f8344508f9e7890c038da28b2338796c950a) - **live**: sync placement brackets and walkovers to the web
- [`d9ed91d`](https://github.com/TobeyTG/turnier-tt/commit/d9ed91dc7ab306069b497c744fc56b4f52e91138) - **desktop**: label the bracket columns from the first round
- [`3ea798f`](https://github.com/TobeyTG/turnier-tt/commit/3ea798f8933ffe3b17cc698d2e9e95c96fab0262) - live sync and the admin wipe require a secret
- [`7afe532`](https://github.com/TobeyTG/turnier-tt/commit/7afe532812dc73476d5f42ace3939e210d9740c7) - **ws**: stop on SIGTERM inside containers
- [`5a0e744`](https://github.com/TobeyTG/turnier-tt/commit/5a0e744b5ebf6e6f3042c3b2aa7ff0dd5c66e90c) - **desktop**: live sync URLs work in installed builds
- [`b2bc5de`](https://github.com/TobeyTG/turnier-tt/commit/b2bc5de7bb22595a4dc5a567b1907d3c0d9483b2) - start one sync worker at launch instead of one per settings save
- [`bc01dea`](https://github.com/TobeyTG/turnier-tt/commit/bc01deac63d31e90670b22f833fdefa25b27883a) - remove ununsed route
- [`17f99ca`](https://github.com/TobeyTG/turnier-tt/commit/17f99ca3b3d2a9fe6cae09ac2b710e8f34ccf4e1) - overflow bug
- [`afff118`](https://github.com/TobeyTG/turnier-tt/commit/afff118ac17cbd76fa15b5d9e5bd46c2b5992a04) - set tauri version
- [`6de2d4b`](https://github.com/TobeyTG/turnier-tt/commit/6de2d4be18848165906fcd16dc1dfe338b1fee83) - build name
- [`d852cc0`](https://github.com/TobeyTG/turnier-tt/commit/d852cc0bfd6e314ad8ab487d89a07d1697272736) - build
- [`c845a21`](https://github.com/TobeyTG/turnier-tt/commit/c845a21da63cd1d56fe7b922cae2322015498f68) - set correct .env in ci
- [`0447b4c`](https://github.com/TobeyTG/turnier-tt/commit/0447b4c65d3647e37a02875f5bc9d546671c0701) - build
- [`3fc9a85`](https://github.com/TobeyTG/turnier-tt/commit/3fc9a8596521e460359804875252b237373f9818) - result window in production build
- [`55a909b`](https://github.com/TobeyTG/turnier-tt/commit/55a909bdcd6201d2ec8f0610f84afe851528e2ed) - score input saved on close
- [`e1a4056`](https://github.com/TobeyTG/turnier-tt/commit/e1a405673546f9cabcceccaa7ef58143df07af4d) - parseScoreInput edge case
- [`5d4a0de`](https://github.com/TobeyTG/turnier-tt/commit/5d4a0de97d93cd29ab24ae491282c1e0cc3d0b22) - tournament not existing on db reset
- [`73dae74`](https://github.com/TobeyTG/turnier-tt/commit/73dae742724c7bd2f8e028cadce411d8bb34094f) - prevent multiple matches on one table
- [`55f4d64`](https://github.com/TobeyTG/turnier-tt/commit/55f4d647b58a3aedfc8852b8424a986d52d02c0f) - eslint
- [`858f993`](https://github.com/TobeyTG/turnier-tt/commit/858f9938440de891c526247ba46dfefca0ede60c) - MatchDialog - prevent multiple saves on double click

### :recycle: Refactors

- [`f658fea`](https://github.com/TobeyTG/turnier-tt/commit/f658fea5ba8c302c957404142a796a171c4319a7) - **web**: server-sent events instead of the ws service
- [`1453c00`](https://github.com/TobeyTG/turnier-tt/commit/1453c00d1a4e04dece258061e388cb2e434779b7) - **ws**: serve the refetch socket with Bun.serve, without Hono
- [`a18506e`](https://github.com/TobeyTG/turnier-tt/commit/a18506e4226d97b67522d3b308c71723562ed1ea) - typed IPC with generated bindings and AppError
- [`3f83e39`](https://github.com/TobeyTG/turnier-tt/commit/3f83e39dc886834771e014769b10d30b7b7f7dc2) - admin panel + fixed some bugs
- [`b5e4fa8`](https://github.com/TobeyTG/turnier-tt/commit/b5e4fa834c40d13cf6bd13c5feb1ddb642c6ce03) - ko-tab
- [`c02caff`](https://github.com/TobeyTG/turnier-tt/commit/c02caffa10d74200aef3bff6aec113be856ce7bd) - group matches order
- [`a4099cd`](https://github.com/TobeyTG/turnier-tt/commit/a4099cd9a83423a1dfedb36ad8569d12356b925e) - valide score input
- [`5097cf9`](https://github.com/TobeyTG/turnier-tt/commit/5097cf979b19d6f98e29bbea56ca05a8961c9561) - settings sheet
- [`2bafa1d`](https://github.com/TobeyTG/turnier-tt/commit/2bafa1d4edee8da8970b981d02065ab3aa3a1198) - splashscreen design
- [`f50072f`](https://github.com/TobeyTG/turnier-tt/commit/f50072f4add74b4335b0b28d50cb3d7cd0df1227) - ko tree
- [`5fbd744`](https://github.com/TobeyTG/turnier-tt/commit/5fbd744dedd8581847263bc6552319120451c817) - change icon
- [`d16d23c`](https://github.com/TobeyTG/turnier-tt/commit/d16d23ccf5118c39ef53a7e2b41bb99914f0e78a) - matchservice
- [`40fc18e`](https://github.com/TobeyTG/turnier-tt/commit/40fc18e9e38ad5ee9129ee0e8a8f22ea532b245a) - readme
- [`61213f3`](https://github.com/TobeyTG/turnier-tt/commit/61213f3f32a9cdbd0991e11d2ca43212146f1b65) - update readme add macos troubleshooting

### :memo: Documentation

- [`0b81241`](https://github.com/TobeyTG/turnier-tt/commit/0b812414ad636f35e95a81dfdb2f7a198cba1f01) - upgrade note for the move of Live
- [`71fc081`](https://github.com/TobeyTG/turnier-tt/commit/71fc08160938b2f1b07cf57002e2e815b8f14372) - Live runs at turnier-tt-live.tobeytg.de
- [`e77044c`](https://github.com/TobeyTG/turnier-tt/commit/e77044c937f9d72f882c07d97387bfc4a83b14dc) - **site**: plainer intro and a feature list in short words
- [`474f7c8`](https://github.com/TobeyTG/turnier-tt/commit/474f7c8b8b140362117f97bbc4ae061937893307) - **site**: shorter lead
- [`9dc742b`](https://github.com/TobeyTG/turnier-tt/commit/9dc742bd1817883a0b51fa1ea8f56714f283fcae) - **site**: built by TobeyTG
- [`35d48f9`](https://github.com/TobeyTG/turnier-tt/commit/35d48f91eaa13d379d57f43256d18dc3f6c000ae) - **site**: call to action with the manual
- [`51564eb`](https://github.com/TobeyTG/turnier-tt/commit/51564eb5d30dbf25207a5653e4f027e51eb76b90) - **site**: current feature list, GitHub icon in the header
- [`68aae09`](https://github.com/TobeyTG/turnier-tt/commit/68aae090a5b51b100f8311ff40db5b11c85942d7) - security policy, code of conduct, issue forms and dependabot
- [`0485dd5`](https://github.com/TobeyTG/turnier-tt/commit/0485dd50d4be09b43a5ae5d1955d0ef1ad2bb3f0) - deploying and updating Live, verifying downloads
- [`5b8b668`](https://github.com/TobeyTG/turnier-tt/commit/5b8b668caedb239947993f2b19d93448567ac8fc) - MKTT inventory, bracket printout and network mode
- [`fad56f8`](https://github.com/TobeyTG/turnier-tt/commit/fad56f8465d12d393987f2beaa7193c87e67c86d) - **handbuch**: moving up from the waiting list goes through click-TT
- [`f39f893`](https://github.com/TobeyTG/turnier-tt/commit/f39f89328331d2af78d555c32826186886edebfc) - MKTT inventory after the parity round
- [`fd36fd4`](https://github.com/TobeyTG/turnier-tt/commit/fd36fd40eb3eab64ba79866ca832cbb8edb3034e) - **desktop**: describe the new features in the README
- [`74b107c`](https://github.com/TobeyTG/turnier-tt/commit/74b107c5f01c87f856e95dd2c80d4628c7845def) - monorepo READMEs, changelog, contributing guide and ADR 0007
- [`f2884d5`](https://github.com/TobeyTG/turnier-tt/commit/f2884d5e3d774942a0048837cc674e074027f45e) - architecture, roadmap, ADRs and MKTT feature inventory
- [`ebaa7da`](https://github.com/TobeyTG/turnier-tt/commit/ebaa7daf8961b014e9efa578eb7a2b61470dfdc5) - update readme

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
