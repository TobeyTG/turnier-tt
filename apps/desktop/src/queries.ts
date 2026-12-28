import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { commands, type SheetSize } from "@/bindings";

export const tournamentQuery = queryOptions({
  queryKey: ["tournament"],
  queryFn: () => commands.getTournament(),
});

export const divisionsQuery = queryOptions({
  queryKey: ["divisions"],
  queryFn: () => commands.getDivisions(),
});

export const divisionQuery = (id: number) =>
  queryOptions({
    queryKey: ["divisions", id],
    queryFn: async () => {
      const division = await commands.getDivisionById(id);
      if (!division) throw notFound();
      return division;
    },
  });

export const participantsQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "participants"],
    queryFn: () => commands.getParticipants(divisionId),
  });

/** Everyone with an entry, teams of team classes included (they pay their entry fee). */
export const playersQuery = queryOptions({
  queryKey: ["players"],
  queryFn: () => commands.getPlayers(),
});

export const individualPlayersQuery = queryOptions({
  ...playersQuery,
  select: (players: Awaited<ReturnType<typeof commands.getPlayers>>) => players.filter((p) => !p.team),
});

export const teamsQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "teams"],
    queryFn: () => commands.getTeams(divisionId),
  });

export const teamBalancesQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "balances"],
    queryFn: () => commands.getTeamBalances(divisionId),
  });

export const teamMatchQuery = (matchId: number) =>
  queryOptions({
    queryKey: ["team-match", matchId],
    queryFn: () => commands.getTeamMatch(matchId),
  });

export const groupsQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "groups"],
    queryFn: () => commands.getGroupsByDivisionId(divisionId),
  });

export const standingsQuery = (groupId: number) =>
  queryOptions({
    queryKey: ["groups", groupId, "standings"],
    queryFn: () => commands.getGroupStandings(groupId),
  });

export const playersWithoutGroupQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "without-group"],
    queryFn: () => commands.getPlayersWithoutGroup(divisionId),
  });

export const koEntrantsQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "ko-entrants"],
    queryFn: () => commands.getKoEntrants(divisionId),
  });

export const koMatchesQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "ko-matches"],
    queryFn: () => commands.getKoMatchesByDivisionId(divisionId),
  });

/** Whether the bracket is being set by hand, and which of its first matches can still change. */
export const koEditingQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "ko-editing"],
    queryFn: () => commands.getKoEditing(divisionId),
  });

export const divisionMatchesQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "all-matches"],
    queryFn: async () => [
      ...(await commands.getMatchesByDivisionIdDone(divisionId)),
      ...(await commands.getMatchesByDivisionIdNotDone(divisionId)),
    ],
  });

export const cupQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "cup"],
    queryFn: () => commands.getCupState(divisionId),
  });

/** Locked or placed tables only; every other one is free and stands in order. */
export const hallTablesQuery = queryOptions({
  queryKey: ["hall-tables"],
  queryFn: () => commands.getHallTables(),
});

/** Rows of the Zeitplan that stay without a match. */
export const planRowsQuery = queryOptions({
  queryKey: ["plan-rows"],
  queryFn: () => commands.getPlanRows(),
});

export const openMatchesQuery = queryOptions({
  queryKey: ["matches", "open"],
  queryFn: () => commands.getAllMatchesNotDone(),
});

export const finishedMatchesQuery = queryOptions({
  queryKey: ["matches", "finished"],
  queryFn: () => commands.getAllMatchesDone(),
});

export const matchQuery = (id: number) =>
  queryOptions({
    queryKey: ["matches", id],
    queryFn: () => commands.getMatch(id),
  });

export const resultPreviewQuery = (matchId: number, input: string) =>
  queryOptions({
    queryKey: ["matches", matchId, "preview", input],
    queryFn: () => commands.previewResult(matchId, input),
  });

/** The sheets by match id. */
export const scoreSheetsQuery = (size: SheetSize, matchIds: number[]) =>
  queryOptions({
    queryKey: ["score-sheets", size, matchIds],
    queryFn: async () => {
      const sheets = await commands.getScoreSheets(matchIds, size);
      return Object.fromEntries(matchIds.map((id, index) => [id, sheets[index]]));
    },
  });

export const sheetTemplatesQuery = (size: SheetSize) =>
  queryOptions({
    queryKey: ["sheet-templates", size],
    queryFn: () => commands.getSheetTemplates(size),
  });

export const printersQuery = queryOptions({
  queryKey: ["printers"],
  queryFn: () => commands.getPrinters(),
});

/** Screens come and go while the app runs, so this one asks again. */
export const monitorsQuery = queryOptions({
  queryKey: ["monitors"],
  queryFn: () => commands.getMonitors(),
  refetchInterval: 3000,
});

export const openDisplaysQuery = queryOptions({
  queryKey: ["open-displays"],
  queryFn: () => commands.getOpenDisplays(),
  refetchInterval: 1000,
});

/** Where players report results; without `/melden` the public page of the tournament. */
export const reportUrlQuery = queryOptions({
  queryKey: ["report-url"],
  queryFn: () => commands.reportUrl(),
});

export const liveUrlQuery = queryOptions({
  ...reportUrlQuery,
  select: (url: string | null) => url?.replace(/\/melden$/, ""),
});

/** Null as long as changes reach Turnier-TT Live. */
export const liveProblemQuery = queryOptions({
  queryKey: ["live-problem"],
  queryFn: () => commands.getLiveProblem(),
});

/** The optional voice for announcements, on this computer. */
export const downloadedVoiceQuery = queryOptions({
  queryKey: ["downloaded-voice"],
  queryFn: () => commands.getDownloadedVoice(),
});

export const networkQuery = queryOptions({
  queryKey: ["network"],
  queryFn: () => commands.getNetwork(),
});

/** Looks again and again, so that a host shows up soon after it opens. */
export const hostsQuery = queryOptions({
  queryKey: ["hosts"],
  queryFn: () => commands.findHosts(),
  // Who was there on the last visit may be gone.
  gcTime: 0,
  refetchInterval: 4000,
});

/** Asks GitHub, so "static": not again with every change to the tournament. */
export const updateQuery = queryOptions({
  queryKey: ["update"],
  queryFn: () => commands.checkUpdate(),
  staleTime: "static",
});

export const updateDownloadQuery = queryOptions({
  queryKey: ["update-download"],
  queryFn: () => commands.getUpdateDownload(),
});

export const rosterSizeQuery = queryOptions({
  queryKey: ["roster"],
  queryFn: () => commands.rosterSize(),
});
