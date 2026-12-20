# Contributing

## Setup

See [Getting started](README.md#getting-started). Use the editor integrations for oxlint and oxfmt; the repo's
`.editorconfig` covers the rest.

## Workflow

1. Branch off `main`: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `chore/…`.
2. Commit in small, logical steps with [Conventional Commits](https://www.conventionalcommits.org/). Commit
   subjects become the changelog, so write them for users of the app.
3. Open a pull request; CI must be green before merging.

### Commit messages

```
<type>(<scope>): <what changed, in the imperative>
```

| Type                         | Changelog section | Use for                                   |
| ---------------------------- | ----------------- | ----------------------------------------- |
| `feat`                       | New Features      | Something users can do that they couldn't |
| `fix`                        | Bug Fixes         | Something that was broken works           |
| `perf`                       | Performance       | Faster, same behaviour                    |
| `refactor`                   | Refactors         | Code structure, same behaviour            |
| `docs`                       | Documentation     | README, docs/, ADRs                       |
| `test`                       | Tests             | Tests only                                |
| `build` `ci` `chore` `style` | not listed        | Dependencies, tooling, CI, formatting     |

Scopes: `desktop`, `web`, `ws`, or none for changes across the repo. Breaking changes get a `!` after the type
and a `BREAKING CHANGE:` footer.

## Checks

CI runs these; run them before pushing:

```sh
bun run lint && bun run fmt:check
bun run typecheck && bun run test
cd apps/desktop/src-tauri && cargo clippy --workspace && cargo test --workspace
bun run e2e        # when the desktop app changed
```

## Architecture decisions

Changes to how code is structured need an Architecture Decision Record in [docs/decisions](docs/decisions)
(next free number). Never rewrite an accepted ADR; supersede it with a new one. The rules every change follows are
in [docs/architecture.md](docs/architecture.md).

## Releasing

```sh
scripts/release.sh 0.1.0     # bumps the version, commits "chore: release v0.1.0", tags v0.1.0
git push --follow-tags       # runs the release workflows
```

See [Releases](README.md#releases) for what the tag triggers.
