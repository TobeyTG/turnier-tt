import { expect, test } from "bun:test";
import { bracketColumns, linkOf } from "../src/utils/bracket";
import { groupLabel, startOf, clubs, fullName, lastName, totalTtr } from "../src/utils/format";

const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
const match = (id: number, round: number, parent?: number) => ({
  match: { id: `${id}${uuid}`, round, parent_match_id: parent ? String(parent) : null },
});
const ids = (columns: ReturnType<typeof match>[][]) =>
  columns.map((c) => c.map((m) => parseInt(m.match.id.slice(0, -36))));

test("the matches of a round stand in the order they meet", () => {
  // 10 and 9 lead to the first semi-final, although 7 and 8 come first by number.
  const columns = bracketColumns([
    match(7, 1, 6),
    match(8, 1, 6),
    match(9, 1, 5),
    match(10, 1, 5),
    match(6, 2, 1),
    match(5, 2, 1),
    match(1, 3),
  ]);
  expect(ids(columns)).toEqual([[9, 10, 7, 8], [5, 6], [1]]);
  expect(linkOf(columns[0], columns[1])).toBe("pairs");
  expect(linkOf(columns[2], undefined)).toBeUndefined();
});

test("lines only where they would be true", () => {
  expect(linkOf([match(2, 1, 4), match(3, 1, 5)], [match(4, 2), match(5, 2)])).toBe("straight");
  expect(linkOf([match(2, 1, 4), match(3, 1, 9)], [match(4, 2)])).toBeUndefined();
  expect(linkOf([match(2, 1), match(3, 1)], [match(4, 2)])).toBeUndefined();
});

test("dates and groups read as in the app", () => {
  expect(startOf({ date: "2027-01-09T00:00:00.000Z", time: "10:00" })).toBe("Sa., 9. Januar, 10:00\u00a0Uhr");
  expect(startOf({ date: null, time: "" })).toBe("");
  expect(groupLabel("A")).toBe("Gruppe A");
  expect(groupLabel("Gruppe B")).toBe("Gruppe B");
});

test("a pair has both names, both clubs and the sum of the TTR", () => {
  const anna = { first_name: "Anna", last_name: "Alt", club: "TSV Nord", ttr: 1500 };
  const pair = { ...anna, partner: { first_name: "Ben", last_name: "Bär", club: "TTG Süd", ttr: 1400 } };
  expect([fullName(pair), lastName(pair), clubs(pair), totalTtr(pair)]).toEqual([
    "Anna Alt\u00a0/ Ben Bär",
    "Alt\u00a0/ Bär",
    "TSV Nord\u00a0/ TTG Süd",
    2900,
  ]);
  expect([fullName(anna), lastName(anna), clubs({ ...anna, partner: anna }), totalTtr(anna)]).toEqual([
    "Anna Alt",
    "Alt",
    "TSV Nord",
    1500,
  ]);
  expect(fullName({ first_name: "", last_name: "TSV Nord II" })).toBe("TSV Nord II");
});
