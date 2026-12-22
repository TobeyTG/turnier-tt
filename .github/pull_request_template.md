## What & why

<!-- What does this change and why? Link issues: Closes #123 -->

## Affected apps

- [ ] `apps/desktop` (frontend)
- [ ] `apps/desktop/src-tauri` (Rust backend)
- [ ] `apps/web`
- [ ] `apps/site` (website, Handbuch)
- [ ] CI / tooling

## Checklist

- [ ] Conventional Commit title (`feat:`, `fix(web):`, …), it ends up in the changelog
- [ ] `bun run lint`, `bun run fmt:check`, `bun run typecheck` and `bun run test` pass
- [ ] `bun run e2e` passes when the desktop app changed
- [ ] Handbuch (`apps/site/src/content/handbuch`) and docs updated if behaviour changed
- [ ] No secrets committed

## How to test

<!-- Steps for a reviewer to verify -->
