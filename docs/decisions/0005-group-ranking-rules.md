# 0005: Group ranking by the official tie-break rules

Status: accepted, 2026-12-20. Open question: MKTT's handbook (2011) ranks match ratio, set ratio, direct comparison, balls, which differs from the rule below ([ADR 0006](0006-mktt-compatibility.md)). Verify the current DTTB Wettspielordnung and decide before implementing.

## Context

`sortPlayers` ranks by match difference, then overall set difference, then overall ball difference, then TTR. The rules (ITTF regulations and the DTTB WO, which follows them for group play) work differently: when players are level on points, only the matches between the tied players count.

With three players on equal points this produces a different group winner than the rules do.

## Decision

Implement ranking in `domain` as follows:

1. Order by match points over all group matches.
2. For every set of players still tied, look only at the matches between those players and order by, in turn:
   1. match points,
   2. set ratio (won / lost),
   3. ball ratio (won / lost).
3. As soon as one criterion separates some of the tied players, apply the procedure again, from step 2, to each subgroup that is still tied, using only matches within that subgroup.
4. Players still tied after all criteria are decided by lot. The function takes the random source as a parameter so tests stay deterministic.

Ratios, not differences, are used, and a ratio with zero lost counts as infinitely good.

## Consequences

- Tests cover: no tie, two-way tie (direct match decides), three-way circular tie decided by sets, three-way tie where one player separates and the remaining two go back to their direct match, and a full tie decided by lot.
- The TTR tie-break is removed; it is not part of the rules.
