# 0012: A German text for clubs next to the generated changelog

Status: accepted, 2026-12-27.

## Context

The website and the app showed `CHANGELOG.md`: English commit subjects, over a hundred for v0.1.0, mixed with notes
for whoever runs a server (`LIVE_SYNC_TOKEN`). Someone running a tournament could not tell from it what had changed
for them.

## Decision

Two files, one per reader:

|          | `CHANGELOG.md`                                              | `NEUIGKEITEN.md`                   |
| -------- | ----------------------------------------------------------- | ---------------------------------- |
| For      | developers, server operators                                | clubs, whoever runs the tournament |
| Language | English                                                     | German                             |
| Written  | from the commits, plus `docs/next-release.md` for operators | by hand                            |
| Length   | every change                                                | three to five short sentences      |
| Shown    | on GitHub and in the release notes                          | on the website and in the app      |

- What a club has to do goes under "Vor dem Update" or "Nach dem Update" in `NEUIGKEITEN.md`. What an operator has to
  do goes into `docs/next-release.md`. A note for both is written in both.
- The text for the next release is collected under "Nächste Version", which neither website nor app shows.
  `scripts/release.sh` turns it into the version with its date, and stops before changing anything if it is empty.
- The German file starts at v0.1.0. The versions before were alphas; both pages link to the full list on GitHub.

Rejected: translating the changelog. A German list of a hundred commits helps a club no more than an English one.

## Consequences

- Every release needs a few sentences by hand. Writing them with the feature is easier than collecting them later.
- Commit subjects still become the changelog and stay English.
- The website and the app read `NEUIGKEITEN.md` with the same parser (`features/changelog/lib/changelog.ts`). It knows
  only `## v1.2.3 - date`, `### heading` and one-line `- ` items, without formatting such as bold or links.
