import { commands } from "@/bindings";
import { Match, MatchDetails, Tournament } from "@/types/db";
import { generateMatchSheet, printfile } from "./print";

export async function getAllMatchesNotDone(): Promise<MatchDetails[]> {
  return commands.getAllMatchesNotDone();
}

export async function getMatchesByDivisionIdNotDone(id: number | undefined): Promise<MatchDetails[]> {
  return id === undefined ? commands.getAllMatchesNotDone() : commands.getMatchesByDivisionIdNotDone(id);
}

export async function getMatchesByDivisionIdDone(id: number | undefined): Promise<MatchDetails[]> {
  return id === undefined ? commands.getAllMatchesDone() : commands.getMatchesByDivisionIdDone(id);
}

export async function addMatchToTable(match: Match, table: number, tournament: Tournament | undefined): Promise<void> {
  await commands.assignTable(match.id, String(table));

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
  await commands.assignTable(match.id, null);
}

export async function getKoMatchesByDivisionId(divisionId: number): Promise<MatchDetails[]> {
  return commands.getKoMatchesByDivisionId(divisionId);
}
