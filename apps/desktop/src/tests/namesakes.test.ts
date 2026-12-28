import { firstNameInitials } from "@/features/hall/lib/namesakes";
import type { Player } from "@/types/db";
import { expect, it } from "vitest";

const initials = (...names: [string, string, boolean?][]) => {
  const players = names.map(([last_name, first_name, team = false], id) => ({ id, last_name, first_name, team }));
  const found = firstNameInitials(players as Player[]);
  return players.map(({ id }) => found.get(id));
};

it("adds nothing to a last name that occurs once", () => {
  expect(initials(["Müller", "Tobias"], ["Schmidt", "Tim"])).toEqual([undefined, undefined]);
  expect(initials(["Müller", "", true], ["Müller", "Tim"])).toEqual([undefined, undefined]);
});

it("takes as many letters as it needs", () => {
  expect(initials(["Müller", "Tobias"], ["müller ", "Anna"])).toEqual(["T.", "A."]);
  expect(initials(["Müller", "Tobias"], ["Müller", "Timo"], ["Müller", "Anna"])).toEqual(["To.", "Ti.", "A."]);
});

it("writes a first name that begins another one in full", () => {
  expect(initials(["Müller", "Jo"], ["Müller", "Johannes"])).toEqual(["Jo", "Joh."]);
  expect(initials(["Müller", "Jan"], ["Müller", "Jan-Erik"])).toEqual(["Jan", "Jan-E."]);
});

it("also counts a player without a first name", () => {
  expect(initials(["Müller", ""], ["Müller", "Tim"])).toEqual([undefined, "T."]);
});

it("does not try to tell the same name apart", () => {
  expect(initials(["Müller", "Timo"], ["Müller", "timo"])).toEqual(["T.", "t."]);
});
