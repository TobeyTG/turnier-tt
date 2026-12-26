import { expect, test } from "bun:test";
import {
  calcuateWinLossRatioGame,
  calcuateWinLossRatioScore,
  calcuateWinLossRatioSet,
  type MatchEntry,
  roundLabel,
  setNotation,
  sortPlayers,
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
