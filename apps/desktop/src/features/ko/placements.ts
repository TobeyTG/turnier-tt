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

/** Places 1–4 once the final is played: 3rd from its own match, else both semifinal losers share it. */
export function placements(ko: MatchDetails[]): Placement[] {
  const final = ko.find((m) => m.match.parent_match_id === null && !m.match.third_place);
  if (!final?.match.done || !final.player1 || !final.player2) return [];
  const [winner, runnerUp] = sides(final);
  const result: Placement[] = [
    { place: 1, ...winner },
    { place: 2, ...runnerUp },
  ];
  const third = ko.find((m) => m.match.third_place);
  if (third) {
    if (third.match.done) sides(third).forEach((side, index) => result.push({ place: 3 + index, ...side }));
    return result;
  }
  for (const semi of ko.filter((m) => m.match.parent_match_id === final.match.id)) {
    if (semi.match.done && semi.player1 && semi.player2) result.push({ place: 3, ...sides(semi)[1] });
  }
  return result;
}
