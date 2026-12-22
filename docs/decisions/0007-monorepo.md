# 0007: One monorepo for the desktop app and Turnier-TT Live

Status: accepted, 2026-12-20

## Context

The live results site lived in its own repository (turnier-tt-live), with its own tooling (ESLint, Prettier,
Tailwind 3, Next 15 on a React 19 release candidate) and deploy scripts that rsynced the source to the server and
built it there. Its sync endpoint is shaped by the desktop app's outbox events, so a change to the event format
touches both repositories, and nothing kept them in step. The two had also drifted apart in dependencies and
conventions.

## Decision

- One repository and one bun workspace, orchestrated by Turborepo: `apps/desktop`, `apps/web`, `apps/ws`.
- The live repository was merged with its history (`git log --follow` works on its files).
- One toolchain for all TypeScript: oxlint and oxfmt run from the root, tsrs type-checks each app, shared
  compiler options in `tsconfig.base.json`. Apps use the same libraries where they overlap (React 19, TanStack
  Query, Tailwind 4).
- One version and one release: a `vX.Y.Z` tag writes the changelog, builds the desktop installers and pushes the
  web and ws images to GHCR. Servers pull images instead of building from source.
- No shared `packages/` yet. The only contract between the apps is the sync event, produced by Rust and consumed
  by TypeScript, so a shared TypeScript package would have one user. Add one when a second TypeScript consumer
  appears.

## Consequences

- A change to the sync format and its consumer lands in one pull request, tested together.
- CI runs only the jobs of the apps a change touches.
- The old `app-v*` tags and the turnier-tt-live repository stay as history; new releases use `v*`.
