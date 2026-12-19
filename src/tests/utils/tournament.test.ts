import { describe, it, expect } from "vitest";
import { Group, Player } from "@/types/db";
import { calculateAverageTTR, calculateGroupSizes, shuffle, shufflePlayersToGroups } from "@/utils/tournament";
import { parseScoreInput } from "@/utils/matchUtils";

describe("Test Tournament Utility Functions", () => {
  describe("parseScoreInput", () => {
    it("should parse score input correctly 1", () => {
      const scoreInput = "3, 4, 5";
      const result = parseScoreInput(scoreInput);
      expect(result).toEqual({
        player1_scores: [11, 11, 11, 0, 0],
        player2_scores: [3, 4, 5, 0, 0],
        won: true,
        winner: "player1",
      });
    });

    it("should parse score input correctly 2", () => {
      const scoreInput = "11, -11, 10, -10, 12";
      const result = parseScoreInput(scoreInput);
      expect(result).toEqual({
        player1_scores: [13, 11, 12, 10, 14],
        player2_scores: [11, 13, 10, 12, 12],
        won: true,
        winner: "player1",
      });
    });

    it("should parse score input correctly 3", () => {
      const scoreInput = "11, -11, -10, -10, 12";
      const result = parseScoreInput(scoreInput);
      expect(result).toEqual({
        player1_scores: [13, 11, 10, 10, 0],
        player2_scores: [11, 13, 12, 12, 0],
        won: true,
        winner: "player2",
      });
    });

    it("should parse score input correctly 4", () => {
      const scoreInput = "-8, 11, 2, -11,";
      const result = parseScoreInput(scoreInput);
      expect(result).toEqual({
        player1_scores: [8, 13, 11, 11, 0],
        player2_scores: [11, 11, 2, 13, 0],
        won: false,
        winner: null,
      });
    });
  });
  describe("calculateGroupSizes", () => {
    it("should return correct group sizes for 10 players and 3 groups", () => {
      const result = calculateGroupSizes(10, 3);
      expect(result).toBe("2x 3er 1x 4er");
    });

    it("should return correct group sizes for 7 players and 2 groups", () => {
      const result = calculateGroupSizes(7, 2);
      expect(result).toBe("1x 3er 1x 4er");
    });

    it("should handle case with equal players and groups", () => {
      const result = calculateGroupSizes(6, 6);
      expect(result).toBe("6x 1er");
    });

    it("should handle edge case with zero players", () => {
      const result = calculateGroupSizes(0, 3);
      expect(result).toBe("0x 0er");
    });

    it("should handle edge case with zero players", () => {
      const result = calculateGroupSizes(3, 0);
      expect(result).toBe("0x 0er");
    });
  });

  describe("shufflePlayersToGroups", () => {
    it("should shuffle players into groups correctly", () => {
      const players: Player[] = [
        { id: 1, ttr: 1500, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
        { id: 2, ttr: 1600, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
        { id: 3, ttr: 1400, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
        { id: 4, ttr: 1550, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
        { id: 5, ttr: 1650, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
      ];

      const groups: Group[] = [
        {
          id: 1,
          name: "",
          division_id: 0,
        },
        {
          id: 2,
          name: "",
          division_id: 0,
        },
      ];

      const result = shufflePlayersToGroups(players, groups, []);

      expect(result.length).toBe(groups.length);
      expect(result[0].players.length).toBeGreaterThan(0);
      expect(result[1].players.length).toBeGreaterThan(0);
    });

    it("should handle edge case with more groups than players", () => {
      const players: Player[] = [
        { id: 1, ttr: 1500, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
        { id: 2, ttr: 1600, first_name: "", last_name: "", birth_year: 0, club: null, gender: "men" },
      ];

      const groups: Group[] = [
        {
          id: 1,
          name: "",
          division_id: 0,
        },
        {
          id: 2,
          name: "",
          division_id: 0,
        },
        {
          id: 3,
          name: "",
          division_id: 0,
        },
        {
          id: 4,
          name: "",
          division_id: 0,
        },
        {
          id: 5,
          name: "",
          division_id: 0,
        },
      ];

      const result = shufflePlayersToGroups(players, groups, []);

      expect(result.length).toBe(groups.length);
      expect(result.filter((group) => group.players.length > 0).length).toBeLessThanOrEqual(players.length);
      expect(result.filter((group) => group.players.length === 0).length).toBeGreaterThan(0);
    });
  });

  describe("shuffle", () => {
    it("returns a permutation without mutating the input (KO draw relies on this)", () => {
      const input = Array.from({ length: 16 }, (_, i) => i);
      const copy = [...input];
      const result = shuffle(input);
      expect(input).toEqual(copy);
      expect(result.toSorted((a, b) => a - b)).toEqual(copy);
    });
  });

  describe("calculateAverageTTR", () => {
    it("should calculate average TTR correctly", () => {
      const players: Player[] = [
        {
          id: 1,
          ttr: 1500,
          first_name: "",
          last_name: "",
          birth_year: 0,
          club: null,
          gender: "men",
        },
        {
          id: 2,
          ttr: 1600,
          first_name: "",
          last_name: "",
          birth_year: 0,
          club: null,
          gender: "men",
        },
        {
          id: 3,
          ttr: 1400,
          first_name: "",
          last_name: "",
          birth_year: 0,
          club: null,
          gender: "men",
        },
      ];
      const averageTTR = calculateAverageTTR(players);
      expect(averageTTR).toBe(1500);
    });

    it("should return NaN for empty player array", () => {
      const players: Player[] = [];
      const averageTTR = calculateAverageTTR(players);
      expect(averageTTR).toBeNaN();
    });
  });
});
