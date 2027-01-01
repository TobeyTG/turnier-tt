import { expect, test } from "bun:test";
import {
  calcuateWinLossRatioGame,
  calcuateWinLossRatioScore,
  calcuateWinLossRatioSet,
  type MatchEntry,
  roundLabel,
  setNotation,
  sortPlayers,
  teamPoints,
  unsetBrackets,
} from "../src/utils/matchUtils";

const player = (id: string, ttr = 1500) => ({ id, ttr }) as MatchEntry["player1"] & { id: string; ttr: number };
const set = (set_number: number, player1_score: number, player2_score: number) =>
  ({ set_number, player1_score, player2_score }) as MatchEntry["sets"][number];
const entry = (a: string, b: string, winner: string | null, sets: MatchEntry["sets"]) =>
  ({ match: { done: winner !== null, winner }, player1: player(a), player2: player(b), sets }) as MatchEntry;

const ko = (division_id: string, player2: string | null, more = {}) =>
  ({ division_id, match_type: "ko", round: 1, done: false, player1: "a", player2, ...more }) as MatchEntry["match"];

test("a bracket is hidden until every match of its first round has its players", () => {
  expect([...unsetBrackets([ko("x", "b"), ko("x", null), ko("y", "b")])]).toEqual(["x"]);
  // A bye, a later round and the match for third place wait for nobody to be set.
  const complete = [ko("x", null, { done: true }), ko("x", null, { round: 2 }), ko("x", null, { place: 3 })];
  expect(unsetBrackets(complete).size).toBe(0);
});

test("rounds have their names from the last sixteen on", () => {
  expect([1, 2, 3, 4, 5].map((round) => roundLabel(round, 5))).toEqual([
    "Runde 1",
    "Achtelfinale",
    "Viertelfinale",
    "Halbfinale",
    "Finale",
  ]);
});

test("a 2:0 in a best-of-three class counts as a win", () => {
  const matches = [entry("a", "b", "a", [set(1, 11, 8), set(2, 11, 9)])];
  expect(calcuateWinLossRatioGame(matches, "a")).toEqual([1, 0]);
  expect(calcuateWinLossRatioGame(matches, "b")).toEqual([0, 1]);
});

test("all sets count, also the 6th and 7th", () => {
  const sets = [
    set(1, 11, 5),
    set(2, 5, 11),
    set(3, 11, 5),
    set(4, 5, 11),
    set(5, 11, 5),
    set(6, 5, 11),
    set(7, 11, 9),
  ];
  const matches = [entry("a", "b", "a", sets)];
  expect(calcuateWinLossRatioSet(matches, "a")).toEqual([4, 3]);
  expect(calcuateWinLossRatioSet(matches, "b")).toEqual([3, 4]);
  expect(calcuateWinLossRatioScore(matches, "b")).toEqual([57, 59]);
});

test("open matches count for nobody", () => {
  expect(calcuateWinLossRatioGame([entry("a", "b", null, [])], "a")).toEqual([0, 0]);
});

test("set notation is from player 1's side", () => {
  expect(setNotation([set(2, 6, 11), set(1, 11, 8), set(3, 12, 10)])).toBe("8, -6, 10");
});

test("order: matches, then sets", () => {
  const matches = [
    entry("a", "b", "b", [set(1, 8, 11), set(2, 9, 11)]),
    entry("c", "a", "a", [set(1, 3, 11), set(2, 3, 11)]),
  ];
  const order = sortPlayers([player("a"), player("b"), player("c")] as never, matches).map((p) => p.id);
  expect(order).toEqual(["b", "a", "c"]);
});

// The cases of the app's own tests, in apps/desktop/src-tauri/domain/src/standings.rs.
const m = (a: number, b: number, ...shorthand: number[]) => {
  const sets = shorthand.map((n, i) => {
    const score: [number, number] = [Math.max(11, Math.abs(n) + 2), Math.abs(n)];
    return n < 0 || Object.is(n, -0) ? set(i, score[1], score[0]) : set(i, ...score);
  });
  const won = sets.filter((s) => s.player1_score > s.player2_score).length;
  return entry(String(a), String(b), String(won * 2 > sets.length ? a : b), sets);
};
const order = (ids: number[], matches: MatchEntry[]) =>
  sortPlayers(ids.map((id, i) => player(String(id), 2000 - i)) as never, matches).map((p) => Number(p.id));

test("two level players are decided by their own match, as in the app", () => {
  const matches = [
    m(2, 1, -1, 5, 5, 5),
    m(1, 3, 0, 0, 0),
    m(1, 4, 0, 0, 0),
    m(2, 3, 9, -9, 9, -9, 9),
    m(2, 4, -9, -9, -9),
    m(3, 4, 1, 1, 1),
  ];
  expect(order([1, 2, 3, 4], matches)).toEqual([2, 1, 3, 4]);
});

test("three in a circle are decided by the sets, then the balls between them, as in the app", () => {
  expect(order([3, 2, 1], [m(1, 2, 1, 1, 1), m(2, 3, 1, 1, -1, 1), m(3, 1, 1, -1, -1, 1, 1)])).toEqual([1, 3, 2]);
  expect(order([3, 2, 1], [m(1, 2, -1, 1, 1, 5), m(2, 3, -1, 1, 1, 1), m(3, 1, -5, 1, 1, 1)])).toEqual([2, 3, 1]);
});

test("a full tie keeps the order of the TTR, and open matches do not count", () => {
  const level = [1, -1, 1, -1, 1];
  expect(order([2, 3, 1], [m(1, 2, ...level), m(2, 3, ...level), m(3, 1, ...level)])).toEqual([2, 3, 1]);
  expect(order([5, 6], [entry("6", "5", null, [set(1, 11, 0)])])).toEqual([5, 6]);
});

test("a circle beside players without a match is ranked in every order of the TTR, as in the app", () => {
  const circle = [m(1, 2, 1, 1, 1), m(2, 3, 1, 1, -1, 1), m(3, 1, 1, -1, -1, 1, 1)];
  const orders = (ids: number[]): number[][] =>
    ids.length ? ids.flatMap((id) => orders(ids.filter((x) => x !== id)).map((rest) => [id, ...rest])) : [[]];
  for (const draw of orders([1, 2, 3, 4, 5])) {
    const waiting = draw.filter((id) => id > 3);
    expect(order(draw, circle)).toEqual([1, ...waiting, 3, 2]);
  }
});

test("with the same TTR the app's id decides, not what the database gives first", () => {
  const uuid = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  const players = [10, 9, 2].map((id) => player(`${id}${uuid}`));
  expect(sortPlayers(players as never, []).map((p) => parseInt(p.id.slice(0, -36)))).toEqual([2, 9, 10]);
});

test("a team match gives two points, a draw one each, as in the app", () => {
  const draw = entry("a", "b", null, [set(1, 3, 0), set(2, 0, 3)]);
  const matches = [
    { ...draw, match: { ...draw.match, done: true } },
    entry("c", "a", "a", []),
    entry("a", "d", null, []),
  ];
  expect(teamPoints(matches, "a")).toEqual([3, 1]);
  expect(teamPoints(matches, "b")).toEqual([1, 1]);
});
