# 0005: Group ranking by the official tie-break rules

Status: accepted, implemented in `domain::standings` (2026-12-20). MKTT's handbook (2011) orders match ratio, set ratio, direct comparison, balls; we follow the rules below instead and list the difference in the [MKTT inventory](../mktt-features.md).

## Context

`sortPlayers` ranks by match difference, then overall set difference, then overall ball difference, then TTR. The rules (ITTF regulations and the DTTB WO, which follows them for group play) work differently: when players are level on points, only the matches between the tied players count.

With three players on equal points this produces a different group winner than the rules do.

## Decision

Implement ranking in `domain` as follows:

1. Order by match difference (won minus lost) over all group matches. In a finished group this is the same as match points; while matches are still open it gives a sensible live table.
2. For every set of players still tied, look only at the matches between those players and order by, in turn:
   1. match points,
   2. set ratio (won / lost),
   3. ball ratio (won / lost).
3. As soon as one criterion separates some of the tied players, apply the procedure again, from step 2, to each subgroup that is still tied, using only matches within that subgroup.
4. Players still tied after all criteria keep the draw order (TTR, highest first). A lot drawn by the tournament director is not modelled yet; a random order would reshuffle the live table on every refresh.

Ratios, not differences, are used, and a ratio with zero lost counts as infinitely good.

## Consequences

- Tests cover: no tie, two-way tie (direct match decides), three-way circular tie decided by sets, a three-way tie where one player separates on balls and the remaining two go back to their direct match, and a full tie.
- In a three-way circular tie, set ratios can never leave exactly two players level (checked exhaustively for best of five), so the recursive step only matters on balls or with more players.
- The TTR tie-break is removed; it is not part of the rules.
