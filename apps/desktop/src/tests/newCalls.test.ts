import { followCalls, type Seen } from "@/features/hall/lib/newCalls";
import type { MatchDetails } from "@/types/db";
import { expect, it } from "vitest";

const clock = Date.parse("2026-12-27T12:00:00Z");
const at = (id: number, table: string | null, calledAt = "2026-12-27T11:59:59Z") =>
  ({ match: { id, table_name: table, match_date: table && calledAt } }) as unknown as MatchDetails;
const longAgo = "2026-12-27T09:00:00Z";

/** The ids and tables read out after each answer; `source` other than "own" is a main computer. */
function run(start: Seen, ...answers: { source: string; updatedAt: number; open: MatchDetails[] }[]) {
  let last = start;
  return answers.map((answer) => {
    const { seen, calls } = followCalls(last, { ...answer, ownData: answer.source === "own" }, clock);
    last = seen;
    return calls.map(({ match }) => `${match.id}@${match.table_name}`);
  });
}

it("finds calls and moves in the order of the tables, each once", () => {
  const start = { source: "own", updatedAt: 1, open: [at(1, null), at(2, null), at(3, "3", longAgo)] };
  const called = [at(1, "10"), at(2, "2"), at(3, "3", longAgo)];
  const moved = [at(1, "10"), at(2, null), at(3, "5", longAgo)];
  expect(
    run(
      start,
      { source: "own", updatedAt: 2, open: called },
      { source: "own", updatedAt: 2, open: called },
      { source: "own", updatedAt: 3, open: moved },
      { source: "own", updatedAt: 4, open: [at(1, "10"), at(2, "2"), at(3, "5", longAgo)] },
    ),
  ).toEqual([["2@2", "1@10"], [], ["3@5"], ["2@2"]]);
});

it("does not call what already runs after connecting or an interruption", () => {
  const waiting = [at(1, null), at(2, null)];
  const running = [at(1, "1"), at(2, null)];
  expect(
    run(
      { source: "own", updatedAt: 1, open: waiting },
      // Still the own data when the connection starts.
      { source: "host", updatedAt: 1, open: waiting },
      { source: "host", updatedAt: 2, open: running },
      { source: "host", updatedAt: 3, open: [at(1, "1"), at(2, "2")] },
      { source: "host lost", updatedAt: 3, open: [at(1, "1"), at(2, "2")] },
      { source: "host", updatedAt: 3, open: [at(1, "1"), at(2, "2")] },
      { source: "host", updatedAt: 4, open: [at(1, "1"), at(2, "7")] },
    ),
  ).toEqual([[], [], ["2@2"], [], [], []]);
});

it("does not call the matches of a backup restored on this computer", () => {
  const start = { source: "own", updatedAt: 1, open: [at(1, null), at(2, "5")] };
  const restored = [at(1, "1", longAgo), at(2, "3", longAgo), at(9, "2")];
  expect(run(start, { source: "own", updatedAt: 2, open: restored })).toEqual([[]]);
});

it("trusts the main computer's clock no more than its own", () => {
  const start = { source: "host", updatedAt: 1, open: [at(1, null)] };
  expect(run(start, { source: "host", updatedAt: 2, open: [at(1, "1", longAgo)] })).toEqual([["1@1"]]);
});
