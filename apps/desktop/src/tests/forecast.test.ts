import { describe, expect, it } from "vitest";
import { forecast } from "@/features/schedule/lib/forecast";
import type { Division, MatchDetails } from "@/types/db";

const NOW = new Date("2026-12-21T10:00").getTime();
const at = (time: number) => new Date(time).toTimeString().slice(0, 5);

const division = (id: number, extra: Partial<Division> = {}) =>
  ({
    id,
    date: "2026-12-21T00:00:00.000Z",
    time: "10:00",
    win_sets: 3,
    match_minutes: null,
    system: "groups_ko",
    qualifying_places: 2,
    ...extra,
  }) as Division;

const match = (
  id: number,
  players: [number, number] | [],
  extra: Partial<MatchDetails["match"]> = {},
  group: number | null = 1,
) =>
  ({
    match: {
      id,
      division_id: 1,
      round: 1,
      match_type: group ? "group" : "ko",
      parent_match_id: null,
      loser_match_id: null,
      bracket: null,
      table_name: null,
      match_date: null,
      ...extra,
    },
    player1: players.length ? { id: players[0] } : null,
    player2: players.length ? { id: players[1] } : null,
    partner1: null,
    partner2: null,
    group: group ? { id: group } : null,
  }) as unknown as MatchDetails;

const times = (result: ReturnType<typeof forecast>) => [...result.matches].map(([id, p]) => [id, at(p.start), p.table]);

describe("forecast", () => {
  it("fills the tables in queue order and lets no player play twice at once", () => {
    const open = [match(1, [1, 2]), match(2, [3, 4]), match(3, [1, 3], { round: 2 }), match(4, [2, 4], { round: 2 })];
    expect(times(forecast(open, [], [division(1)], 3, NOW))).toEqual([
      [1, "10:00", 1],
      [2, "10:00", 2],
      [3, "10:20", 1],
      [4, "10:20", 2],
    ]);
  });

  it("plans nothing on a locked table, and nothing at all when every table is locked", () => {
    const open = [match(1, [1, 2]), match(2, [3, 4])];
    expect(times(forecast(open, [], [division(1, { system: "groups" })], 2, NOW, new Set([1])))).toEqual([
      [1, "10:00", 2],
      [2, "10:20", 2],
    ]);
    expect(times(forecast(open, [], [division(1, { system: "groups" })], 2, NOW, new Set([1, 2])))).toEqual([]);
  });

  it("keeps a running match on its table and waits for a class to begin", () => {
    const running = match(1, [1, 2], { table_name: "1", match_date: new Date(NOW - 5 * 60_000).toISOString() });
    const later = { ...match(2, [3, 4]), match: { ...match(2, [3, 4]).match, division_id: 2 } } as MatchDetails;
    const result = forecast(
      [running, later],
      [],
      [division(1, { system: "groups" }), division(2, { system: "groups", time: "11:00" })],
      1,
      NOW,
    );
    expect(times(result)).toEqual([
      [1, "09:55", 1],
      [2, "11:00", 1],
    ]);
    expect(at(result.ends.get(2)!)).toBe("11:20");
  });

  it("starts a KO match once the matches feeding it are over", () => {
    const final = match(3, [], { round: 2, match_type: "ko" }, null);
    const semis = [
      match(1, [1, 2], { match_type: "ko", parent_match_id: 3 }, null),
      match(2, [3, 4], { match_type: "ko", parent_match_id: 3, round: 1 }, null),
    ];
    const result = forecast([...semis, final], [], [division(1, { system: "ko", win_sets: 4 })], 4, NOW);
    expect(times(result)).toEqual([
      [1, "10:00", 1],
      [2, "10:00", 2],
      [3, "10:30", 1],
    ]);
  });

  it("estimates the KO of a class still in its groups", () => {
    // Two groups of three, two qualify each: semifinals and final after the last group match.
    const groups = [
      match(1, [1, 2]),
      match(2, [4, 5], {}, 2),
      match(3, [1, 3], { round: 2 }),
      match(4, [4, 6], { round: 2 }, 2),
    ];
    const result = forecast(groups, [], [division(1, { match_minutes: 10 })], 2, NOW);
    expect(result.estimatedKo.has(1)).toBe(true);
    expect(at(result.ends.get(1)!)).toBe("10:40");
    expect(result.matches.size).toBe(4);
  });

  it("keeps planned matches at their table and time and fills the gaps around them", () => {
    const planned = match(1, [1, 2], { planned_at: "2026-12-21T10:30", planned_table: 1 });
    const open = [planned, match(2, [3, 4]), match(3, [5, 6])];
    expect(times(forecast(open, [], [division(1, { system: "groups" })], 1, NOW))).toEqual([
      [1, "10:30", 1],
      [2, "10:00", 1],
      [3, "10:50", 1],
    ]);
  });
});
