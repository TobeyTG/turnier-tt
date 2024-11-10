import { Division, Group, Match, Player, MatchSet, Tournament } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { advancePlayerInKo } from "@/utils/ko";
import { generateMatchSheet, printfile } from "./print";
import { QueryClient } from "@tanstack/react-query";

export async function createMatch(match: Match): Promise<Match> {
  return await invokeWithErrorHandling<Match>("create_match", {
    match: match,
  });
}

export async function getMatchesByGroupID(
  groupid: number,
): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>(
    "get_matches_by_group_id",
    {
      groupId: groupid,
    },
  );
}

export async function getAllMatches(): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>("get_all_matches");
}

export async function getAllMatchesNotDone(): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>(
    "get_all_matches_not_done",
  );
}

export async function getAllMatchesDone(): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>("get_all_matches_done");
}

export async function getMatchesByDivisionId(
  id: number | undefined,
): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  if (id === undefined) {
    return await getAllMatches();
  }
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>(
    "get_matches_by_division_id",
    {
      divisionId: id,
    },
  );
}

export async function getMatchesByDivisionIdNotDone(
  id: number | undefined,
): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  if (id === undefined) {
    return await getAllMatchesNotDone();
  }
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>(
    "get_matches_by_division_id_not_done",
    {
      divisionId: id,
    },
  );
}

export async function getMatchesByDivisionIdDone(
  id: number | undefined,
): Promise<[Match, Player, Player, Group, Division, MatchSet[]][]> {
  if (id === undefined) {
    return await getAllMatchesDone();
  }
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]][]>(
    "get_matches_by_division_id_done",
    {
      divisionId: id,
    },
  );
}

export async function deleteMatchesByPlayerIdAndDivisionId(playerId: number, divisionId: number): Promise<void> {
  await invokeWithErrorHandling<void>("delete_matches_by_player_id_and_division_id", { playerId, divisionId });
}

export async function deleteMatchesByDivisionId(divisionId: number): Promise<void> {
  await invokeWithErrorHandling<void>("delete_matches_by_division_id", { divisionId });
}

export async function deleteMatchesByGroupId(groupId: number): Promise<void> {
  await invokeWithErrorHandling<void>("delete_matches_by_group_id", { groupId });
}

export async function addMatchToTable(
  match: Match,
  table: number,
  tournament: Tournament | undefined,
  queryClient: QueryClient,
): Promise<void> {
  const matchDate = new Date(Date.now());

  const new_match = { ...match, table_name: String(table), match_date: matchDate };
  await invokeWithErrorHandling<Match>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });
  await queryClient.invalidateQueries({ queryKey: ["matches-not-done"] });

  if (new_match.id !== undefined && tournament && tournament.print_on_shout) {
    const path = await generateMatchSheet(new_match.id);
    console.log(tournament.printer);
    await printfile({
      id: tournament.printer || "",
      name: "Match Sheet",
      path: path,
      remove_temp: true,
      print_setting: {
        paper: "A5",
        color_type: "monochrome",
        orientation: "portrait",
        method: "simplex",
        range: {
          from: 1,
          to: 1,
        },
      },
    });
  }
}

export async function removeMatchFromTable(match: Match): Promise<void> {
  const new_match = { ...match, table_name: null, match_date: null };
  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });
}

export async function setMatchDone(match: Match, winner: "player1" | "player2"): Promise<void> {
  const new_match = {
    ...match,
    done: true,
    winner: winner === "player1" ? match.player1 : match.player2,
  };
  if (match.match_type === "ko") {
    await advancePlayerInKo(new_match);
  }

  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });

  const group_matches = await countAllGroupMatchesByDivsionIdNotDone(match.division_id);
  if (group_matches === 0) {
    await invokeWithErrorHandling<void>("set_phase", { divisionId: match.division_id, phase: "ko" });
  }
}

export async function updateMatchById(match: Match): Promise<void> {
  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: match,
  });
}

export async function getKoMatchesByDivisionId(
  division_id: number,
): Promise<[Match, Player | undefined, Player | undefined, Group, Division, MatchSet[]][]> {
  return await invokeWithErrorHandling<[Match, Player | undefined, Player | undefined, Group, Division, MatchSet[]][]>(
    "get_ko_matches_by_division_id",
    {
      divisionId: division_id,
    },
  );
}

export async function deleteKoMatchesByDivisionId(division_id: number): Promise<void> {
  await invokeWithErrorHandling<void>("delete_ko_matches_by_division_id", { divisionId: division_id });
}

export async function removeAllPlayersFromKoByDivisionID(divisionId: number): Promise<void> {
  await invokeWithErrorHandling<void>("remove_all_players_from_ko_by_division_id", { divisionId });
}
export async function getMatchById(id: number): Promise<[Match, Player, Player, Group, Division, MatchSet[]]> {
  return await invokeWithErrorHandling<[Match, Player, Player, Group, Division, MatchSet[]]>("get_match_by_id", {
    id: id,
  });
}

export async function countAllGroupMatchesByDivsionIdNotDone(divisionId: number): Promise<number> {
  return await invokeWithErrorHandling<number>("count_all_group_matches_by_division_id_not_done", { divisionId });
}
