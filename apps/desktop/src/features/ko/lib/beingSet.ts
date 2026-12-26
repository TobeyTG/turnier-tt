import type { MatchDetails } from "@/types/db";

/** Players are still being put into the bracket; the same rule as `awaits_players` in ko_edit.rs. */
export const isBeingSet = (ko: MatchDetails[]) =>
  ko.some(
    ({ match, player1, player2 }) =>
      match.round === 1 &&
      !match.bracket &&
      !match.third_place &&
      (match.place ?? 1) === 1 &&
      !match.done &&
      !(player1 && player2),
  );
