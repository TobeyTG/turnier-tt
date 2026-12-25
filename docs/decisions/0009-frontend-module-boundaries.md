# 0009: Frontend features with import rules checked by the linter

Status: accepted, 2026-12-26.

## Context

The desktop frontend is grouped by feature (`src/features/<feature>`), with screens in `src/routes` and shared code
in `src/components`, `src/hooks` and `src/utils`. Nothing kept the direction of imports: shared code could start to
depend on a feature, or two modules on each other, without anyone noticing.

## Decision

Every feature has the same subfolders, each only when it has something to hold:

- `components/`: React components.
- `hooks/`: hooks, one per file, named after it.
- `lib/`: everything else, such as schemas, labels, calculations and print helpers.

Hooks that know nothing about tournaments stay in `src/hooks`. There are no `index.ts` files: imports name the
module they use.

Oxlint checks the imports, in the editor and in CI:

- Routes import features. Features and shared code never import routes.
- Shared code never imports features. `components/layout` may: it is the app shell and puts features together.
- No module imports itself through others (`import/no-cycle`).

## Consequences

- A wrong import fails `bun run lint` with the reason.
- Small features get folders with a single file; in return every feature is laid out the same way.
- Features may import each other. The check works on files, so two features can still depend on each other through
  different files, as `matches` and `teams` do.
