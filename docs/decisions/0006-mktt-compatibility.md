# 0006: Everything MKTT can do, Turnier-TT can do

Status: accepted, 2026-12-20

## Context

MKTT is the tournament software clubs use today, and the federations' workflows (HTTV, TTVN, TTTV guides) are written for it. A tournament director should be able to switch to Turnier-TT and find every function they rely on.

MKTT is closed-source. We do not copy or decompile it. We work from its handbooks and its observable behaviour.

## Decision

1. **Functional parity is the minimum.** Every function MKTT offers has an equivalent in Turnier-TT. The full list and our status lives in [mktt-features.md](../mktt-features.md).
2. **Better is allowed.** The equivalent does not have to look or work like MKTT. If there is a better way (fewer steps, no manual "reload", atomic operations, live web results), we take it.
3. **Not copied:** MKTT's database, its MySQL/ODBC setup, licence activation and multi-program structure. Data stays in our own SQLite schema.
4. **Formats that other systems depend on are matched exactly:** the click-TT participant XML (import) and the click-TT result XML (export) must be byte-for-byte acceptable to click-TT, because federations require them.
5. **Rules that decide results follow the official rules (DTTB WO) by default.** Where MKTT's documented behaviour differs, we record the difference in the inventory and decide case by case. Federation systems that are defined by MKTT itself (the MKTT Cup-System used in the HTTV and TTVN series) are implemented exactly as documented.

## Tests

- Rules and pairing systems get unit tests in `domain` built from the documented examples.
- click-TT formats get fixture tests: real (anonymised) XML files in `fixtures/clicktt/`, parsed and re-exported.
- When real MKTT output for the same tournament is available, it becomes a fixture too.

## Known MKTT behaviour (from the sources in the inventory)

- **Cup-System** (HTTV/TTVN series, 6 rounds, 9–16 players, seeded by Q-TTR):
  - Round 1: position _n_ plays _n + half_ (1–9, 2–10, …); with an odd number the middle player gets a bye.
  - Rounds 2–4: within each group of equal wins, first plays last; odd groups are filled from below, also when all pairings in a group were already played.
  - Rounds 5–6: plain Swiss, direct neighbours (1–2, 3–4, …) as far as not already played.
  - Ranking: wins, Buchholz (sum of opponents' wins), Feinbuchholz (sum of opponents' Buchholz), set difference, sets won.
  - Byes count as a win, at most one per player, given from the middle downwards, then upwards.
  - A player who gives up a match or retires stops playing, keeps their wins and loses every remaining round by walkover; walkovers do not count for TTR.
  - 5–8 players: round robin instead. Checks before the draw: 5–16 players, ≥ 2 clubs (HTTV), < 50 % of players from one club (TTVN).
- **Group ranking** (handbook 2011): match ratio, set ratio, direct comparison, balls. This puts set ratio before direct comparison, unlike the WO. See [ADR 0005](0005-group-ranking-rules.md).

## Consequences

- The inventory is the backlog for feature work; the roadmap links to it.
- Sample click-TT XML files (participants and a result export) are needed before import/export can be built and tested.
