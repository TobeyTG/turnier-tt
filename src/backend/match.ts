import { Division, Group, Match, Player, MatchSet } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";

export async function createMatch(match: Match): Promise<void> {
  await invokeWithErrorHandling<void>("create_match", {
    match: {
      ...match,
      done: false,
    },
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

export async function addMatchToTable(match: Match, table: number): Promise<void> {
  const matchDate = new Date(Date.now());

  const new_match = { ...match, table_name: String(table), match_date: matchDate };

  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });
}

export async function removeMatchFromTable(match: Match): Promise<void> {
  const new_match = { ...match, table_name: null, match_date: null };
  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });
}

export async function setMatchDone(match: Match): Promise<void> {
  const new_match = { ...match, done: true, match_date: null };

  await invokeWithErrorHandling<void>("update_match_by_id", {
    id: match.id,
    match: new_match,
  });
}
