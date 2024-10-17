import { Player, Group, Division, MatchSet, Match } from "@/types/db";
import { calcuateWinLossRatioGame, calcuateWinLossRatioScore, calcuateWinLossRatioSet } from "@/utils/matchUtils";
import { describe, expect, it } from "vitest";

describe("Test Match Utility Functions", () => {
  describe("calcuateWinLossRatioGame", () => {
    it("should calculate win loss ratio for games correctly 0:0", () => {
      const matches = [
        [
          [],
          [
            {
              id: 1,
            },
          ],
          [
            {
              id: 2,
            },
          ],
          [],
          [],
          [
            [
              { player1_scores: Array(5).fill(0), player2_scores: Array(5).fill(0), won: false, winner: null },
              { player1_scores: Array(5).fill(0), player2_scores: Array(5).fill(0), won: false, winner: null },
              { player1_scores: Array(5).fill(0), player2_scores: Array(5).fill(0), won: false, winner: null },
            ],
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioGame(matches, playerId);
      expect(result).toEqual([0, 0]);
    });

    it("should calculate win loss ratio for games correctly 1:0", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioGame(matches, playerId);
      expect(result).toEqual([1, 0]);
    });

    it("should calculate win loss ratio for games correctly 0:1", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 2;
      const result = calcuateWinLossRatioGame(matches, playerId);
      expect(result).toEqual([0, 1]);
    });

    it("should calculate win loss ratio for games correctly 1:1", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 2, player2_score: 11 },
            { player1_score: 2, player2_score: 11 },
            { player1_score: 2, player2_score: 11 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 2;
      const result = calcuateWinLossRatioGame(matches, playerId);
      expect(result).toEqual([1, 1]);
    });
  });

  describe("calcuateWinLossRatioSet", () => {
    it("should calculate win loss ratio for sets correctly 3:0", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioSet(matches, playerId);
      expect(result).toEqual([3, 0]);
    });

    it("should calculate win loss ratio for sets correctly 0:3", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 2;
      const result = calcuateWinLossRatioSet(matches, playerId);
      expect(result).toEqual([0, 3]);
    });

    it("should calculate win loss ratio for sets correctly 3:2", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 2 },
            { player1_score: 2, player2_score: 11 },
            { player1_score: 2, player2_score: 11 },
            { player1_score: 11, player2_score: 2 },
            { player1_score: 11, player2_score: 2 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioSet(matches, playerId);
      expect(result).toEqual([3, 2]);
    });
  });

  describe("calcuateWinLossRatioScore", () => {
    it("should calculate win loss ratio for scores correctly 11:0", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 0 },
            { player1_score: 11, player2_score: 0 },
            { player1_score: 11, player2_score: 0 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioScore(matches, playerId);
      expect(result).toEqual([33, 0]);
    });

    it("should calculate win loss ratio for scores correctly 0:11", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 0, player2_score: 11 },
            { player1_score: 0, player2_score: 11 },
            { player1_score: 0, player2_score: 11 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioScore(matches, playerId);
      expect(result).toEqual([0, 33]);
    });

    it("should calculate win loss ratio for scores correctly 11:9", () => {
      const matches = [
        [
          {},

          {
            id: 1,
          },

          {
            id: 2,
          },

          {},
          {},
          [
            { player1_score: 11, player2_score: 9 },
            { player1_score: 11, player2_score: 9 },
            { player1_score: 11, player2_score: 9 },
          ],
        ],
      ] as unknown as [Match, Player, Player, Group, Division, MatchSet[]][];
      const playerId = 1;
      const result = calcuateWinLossRatioScore(matches, playerId);
      expect(result).toEqual([33, 27]);
    });
  });
});
