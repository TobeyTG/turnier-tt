import { commands, Match_Deserialize } from "@/bindings";
import { Match, MatchDetails, Tournament } from "@/types/db";
import { advancePlayerInKo } from "@/utils/ko";
import { QueryClient } from "@tanstack/react-query";
import { generateMatchSheet, printfile } from "./print";

export async function createMatch(match: Match_Deserialize): Promise<Match> {
  return commands.createMatch(match);
}

export async function getMatchesByGroupID(groupId: number): Promise<MatchDetails[]> {
  return commands.getMatchesByGroupId(groupId);
}

export async function getAllMatches(): Promise<MatchDetails[]> {
  return commands.getAllMatches();
}

export async function getAllMatchesNotDone(): Promise<MatchDetails[]> {
  return commands.getAllMatchesNotDone();
}

export async function getAllMatchesDone(): Promise<MatchDetails[]> {
  return commands.getAllMatchesDone();
}

export async function getMatchesByDivisionId(id: number | undefined): Promise<MatchDetails[]> {
  return id === undefined ? commands.getAllMatches() : commands.getMatchesByDivisionId(id);
}

export async function getMatchesByDivisionIdNotDone(id: number | undefined): Promise<MatchDetails[]> {
  return id === undefined ? commands.getAllMatchesNotDone() : commands.getMatchesByDivisionIdNotDone(id);
}

export async function getMatchesByDivisionIdDone(id: number | undefined): Promise<MatchDetails[]> {
  return id === undefined ? commands.getAllMatchesDone() : commands.getMatchesByDivisionIdDone(id);
}

export async function deleteMatchesByPlayerIdAndDivisionId(playerId: number, divisionId: number): Promise<void> {
  await commands.deleteMatchesByPlayerIdAndDivisionId(playerId, divisionId);
}

export async function deleteMatchesByDivisionId(divisionId: number): Promise<void> {
  await commands.deleteMatchesByDivisionId(divisionId);
}

export async function deleteMatchesByGroupId(groupId: number): Promise<void> {
  await commands.deleteMatchesByGroupId(groupId);
}

export async function addMatchToTable(
  match: Match,
  table: number,
  tournament: Tournament | undefined,
  queryClient: QueryClient,
): Promise<void> {
  await commands.updateMatchById(match.id, {
    ...match,
    table_name: String(table),
    match_date: new Date().toISOString(),
  });
  await queryClient.invalidateQueries({ queryKey: ["matches-not-done"] });

  if (tournament?.print_on_shout) {
    const path = await generateMatchSheet(match.id);
    await printfile({
      id: tournament.printer,
      name: "Match Sheet",
      path,
      remove_temp: true,
      print_setting: {
        paper: "A5",
        color_type: "monochrome",
        orientation: "portrait",
        method: "simplex",
        range: { from: 1, to: 1 },
      },
    });
  }
}

export async function removeMatchFromTable(match: Match): Promise<void> {
  await commands.updateMatchById(match.id, { ...match, table_name: null, match_date: null });
}

export async function setMatchDone(match: Match, winner: "player1" | "player2"): Promise<void> {
  const doneMatch = { ...match, done: true, winner: winner === "player1" ? match.player1 : match.player2 };
  if (match.match_type === "ko") {
    await advancePlayerInKo(doneMatch);
  }

  await commands.updateMatchById(match.id, doneMatch);

  if (match.division_id === null) return;
  const openGroupMatches = await commands.countAllGroupMatchesByDivisionIdNotDone(match.division_id);
  if (openGroupMatches === 0) {
    await commands.setPhase(match.division_id, "ko");
  }
}

export async function updateMatchById(match: Match): Promise<void> {
  await commands.updateMatchById(match.id, match);
}

export async function getKoMatchesByDivisionId(divisionId: number): Promise<MatchDetails[]> {
  return commands.getKoMatchesByDivisionId(divisionId);
}

export async function deleteKoMatchesByDivisionId(divisionId: number): Promise<void> {
  await commands.deleteKoMatchesByDivisionId(divisionId);
}

export async function removeAllPlayersFromKoByDivisionID(divisionId: number): Promise<void> {
  await commands.removeAllPlayersFromKoByDivisionId(divisionId);
}

export async function getMatchById(id: number): Promise<MatchDetails> {
  return commands.getMatchById(id);
}
