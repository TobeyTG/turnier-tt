import type { MatchDetails } from "@/types/db";

export type Placement = {
  place: number;
  player: NonNullable<MatchDetails["player1"]>;
  partner: MatchDetails["partner1"];
};

const sides = (m: MatchDetails) => {
  const first = { player: m.player1!, partner: m.partner1 };
  const second = { player: m.player2!, partner: m.partner2 };
  return m.match.winner === m.player1?.id ? [first, second] : [second, first];
};

const placeOf = (m: MatchDetails) => m.match.place ?? (m.match.third_place ? 3 : 1);

/**
 * Places decided once the final is played: every bracket's final (main, 3rd place, 5–8 …) gives
 * its place and the next. Without a match for 3rd place, both semifinal losers share it.
 */
export function placements(ko: MatchDetails[]): Placement[] {
  const finals = ko.filter((m) => m.match.parent_match_id === null).toSorted((a, b) => placeOf(a) - placeOf(b));
  const [final] = finals;
  if (!final?.match.done || !final.player1 || !final.player2) return [];
  const result = finals.flatMap((m) =>
    m.match.done && m.player1 && m.player2
      ? sides(m).map((side, index) => ({ place: placeOf(m) + index, ...side }))
      : m.match.done && (m.player1 ?? m.player2)
        ? [{ place: placeOf(m), player: (m.player1 ?? m.player2)!, partner: m.player1 ? m.partner1 : m.partner2 }]
        : [],
  );
  if (finals.some((m) => placeOf(m) === 3)) return result;
  for (const semi of ko.filter((m) => m.match.parent_match_id === final.match.id)) {
    if (semi.match.done && semi.player1 && semi.player2) result.push({ place: 3, ...sides(semi)[1] });
  }
  return result;
}
